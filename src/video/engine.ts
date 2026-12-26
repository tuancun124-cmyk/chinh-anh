import { drawDecor } from '../decor/draw'
import { paintEffect, type Ctx } from '../decor/effects'
import { hasEffect, hasItems } from '../decor/types'
import { bakeColour, FramePainter, releaseColour } from './colour'
import { locate, totalTime, transitionAt, type Clip, type Spot, type VideoProject } from './types'

/**
 * Phát và ghi video. Mỗi đoạn có một thẻ video riêng, đã tua sẵn tới điểm bắt
 * đầu; mỗi nhịp màn hình lấy khung hiện tại, chỉnh màu rồi vẽ lên một canvas.
 * Xem thử và xuất file cùng đi qua một đường vẽ, nên file ra giống màn hình.
 */

const wait = (el: HTMLMediaElement, event: string, ms = 8000) =>
  new Promise<void>((resolve, reject) => {
    const done = (f: () => void) => () => { clearTimeout(timer); el.removeEventListener(event, ok); el.removeEventListener('error', bad); f() }
    const ok = done(resolve)
    const bad = done(() => reject(new Error('không đọc được video này')))
    const timer = setTimeout(done(() => reject(new Error('video không phản hồi'))), ms)
    el.addEventListener(event, ok)
    el.addEventListener('error', bad)
  })

const nextFrame = () => new Promise<void>((r) => requestAnimationFrame(() => r()))

export async function readClip(file: File): Promise<Clip> {
  const url = URL.createObjectURL(file)
  const v = document.createElement('video')
  v.preload = 'metadata'
  v.muted = true
  v.playsInline = true
  v.src = url
  try {
    await wait(v, 'loadedmetadata')
    // Video quay bằng trình duyệt có khi không ghi thời lượng: tua tới cuối để nó tự đếm.
    if (!Number.isFinite(v.duration)) {
      v.currentTime = 1e7
      await wait(v, 'durationchange')
    }
    if (!v.videoWidth || !Number.isFinite(v.duration)) throw new Error('file không có hình')
    return {
      id: crypto.randomUUID(), name: file.name, url, duration: v.duration, width: v.videoWidth, height: v.videoHeight,
      from: 0, to: v.duration, speed: 1, volume: 1, turn: 0, flip: false, enter: 'cut',
    }
  } catch (err) {
    URL.revokeObjectURL(url)
    throw err
  } finally {
    v.removeAttribute('src')
    v.load()
  }
}

interface Deck { video: HTMLVideoElement; gain: GainNode | null; url: string }

export class VideoEngine {
  project: VideoProject
  time = 0
  playing = false
  onTime: (t: number) => void = () => {}
  onStop: () => void = () => {}
  onError: (message: string) => void = () => {}

  private canvas: HTMLCanvasElement
  private ctx: CanvasRenderingContext2D
  private painter = new FramePainter()
  private decks = new Map<string, Deck>()
  private audio: AudioContext | null = null
  private speakers: GainNode | null = null
  private tape: MediaStreamAudioDestinationNode | null = null
  private music: { el: HTMLAudioElement; gain: GainNode; url: string } | null = null
  private raf = 0
  private colourKey = ''
  private colourJob = 0
  private layer: { key: string; canvas: HTMLCanvasElement } | null = null
  private run = 0
  private dead = false
  private repairing = false

  constructor(canvas: HTMLCanvasElement, project: VideoProject) {
    this.canvas = canvas
    this.ctx = canvas.getContext('2d', { alpha: false })!
    this.project = project
  }

  private deck(clip: Clip): Deck {
    let d = this.decks.get(clip.id)
    if (d) return d
    const video = document.createElement('video')
    video.playsInline = true
    video.preload = 'auto'
    video.src = clip.url
    d = { video, gain: null, url: clip.url }
    this.decks.set(clip.id, d)
    return d
  }

  /** Chỉ gọi trong một lần chạm: iOS không cho mở âm thanh lúc khác. */
  private openAudio() {
    if (!this.audio) {
      this.audio = new AudioContext()
      this.speakers = this.audio.createGain()
      this.speakers.connect(this.audio.destination)
      this.tape = this.audio.createMediaStreamDestination()
    }
    void this.audio.resume()
    for (const clip of this.project.clips) {
      const d = this.deck(clip)
      if (d.gain) continue
      d.gain = this.audio.createGain()
      this.audio.createMediaElementSource(d.video).connect(d.gain)
      d.gain.connect(this.speakers!)
      d.gain.connect(this.tape!)
    }
    this.loadMusic()
  }

  private unlocked = new WeakSet<HTMLMediaElement>()
  /**
   * iOS chỉ cho một thẻ phát có tiếng sau khi thẻ đó được gọi phát ngay trong
   * một lần chạm. Đoạn thứ hai trở đi tự chạy khi không ai chạm, nên mở khóa
   * hết từ lúc bấm nút.
   */
  private unlock() {
    const all: HTMLMediaElement[] = this.project.clips.map((c) => this.deck(c).video)
    if (this.music) all.push(this.music.el)
    for (const el of all) {
      if (this.unlocked.has(el)) continue
      this.unlocked.add(el)
      void el.play().catch(() => {})
      el.pause()
    }
  }

  private loadMusic() {
    const m = this.project.music
    if (this.music && this.music.url !== m?.url) {
      this.music.el.pause()
      this.music.gain.disconnect()
      this.music = null
    }
    if (!m || !this.audio || this.music) return
    const el = new Audio(m.url)
    el.loop = true
    const gain = this.audio.createGain()
    this.audio.createMediaElementSource(el).connect(gain)
    gain.connect(this.speakers!)
    gain.connect(this.tape!)
    this.music = { el, gain, url: m.url }
  }

  /** Nhận bản chỉnh mới. Màu được tính lại ở nền, hình cũ đứng yên tới khi xong. */
  async set(project: VideoProject) {
    this.project = project
    for (const [id, d] of this.decks) {
      if (project.clips.some((c) => c.id === id)) continue
      d.video.pause()
      d.gain?.disconnect()
      d.video.removeAttribute('src')
      d.video.load()
      this.decks.delete(id)
    }
    if (this.audio) { this.openAudio(); this.levels() }
    this.time = Math.min(this.time, totalTime(project.clips))
    await this.colour()
    if (!this.playing) await this.show(this.time)
  }

  private async colour() {
    const key = JSON.stringify(this.project.colour)
    if (key === this.colourKey) return
    const job = ++this.colourJob
    const table = await bakeColour(this.project.colour)
    if (job !== this.colourJob || this.dead) return
    this.painter.setColour(table)
    this.colourKey = key
  }

  private levels() {
    for (const c of this.project.clips) {
      const d = this.decks.get(c.id)
      if (d?.gain) d.gain.gain.value = c.volume
    }
    if (this.music && this.project.music) {
      // Nhạc nhỏ dần ở nửa giây cuối để không bị cụt.
      const left = totalTime(this.project.clips) - this.time
      this.music.gain.gain.value = this.project.music.volume * (this.playing ? Math.min(1, Math.max(0, left / 0.6)) : 1)
    }
  }

  private async seek(d: Deck, at: number) {
    if (d.video.readyState < 1) await wait(d.video, 'loadedmetadata')
    // Tua đúng về cuối file thì có trình duyệt không trả khung nào.
    const to = Math.min(at, Math.max(0, d.video.duration - 0.04))
    if (Math.abs(d.video.currentTime - to) > 0.004 || d.video.seeking) {
      d.video.currentTime = to
      await wait(d.video, 'seeked')
    }
    if (d.video.readyState < 2) await wait(d.video, 'canplay')
  }

  private showing: Promise<void> | null = null
  private wanted = 0
  /** Dừng ở thời điểm t. Kéo nhanh thì chỉ thời điểm cuối được tua tới. */
  async show(t: number) {
    this.wanted = t
    this.time = t
    if (this.showing) return this.showing
    this.showing = (async () => {
      // Nhường một nhịp: chạy xong ngay tại chỗ thì phép gán bên trên sẽ đè lên việc dọn ở cuối.
      await Promise.resolve()
      try {
        for (;;) {
          const target = this.wanted
          const spot = locate(this.project.clips, target)
          if (!spot) { this.ctx.fillStyle = '#000'; this.ctx.fillRect(0, 0, this.canvas.width, this.canvas.height); return }
          await this.seek(this.deck(spot.clip), spot.at)
          if (this.playing || this.dead) return
          if (this.wanted !== target) continue
          this.paint(spot, target)
          return
        }
      } catch (err) {
        this.onError(err instanceof Error ? err.message : 'không đọc được video')
      } finally {
        this.showing = null
      }
    })()
    return this.showing
  }

  async play() {
    if (this.playing || !this.project.clips.length) return
    this.openAudio()
    this.unlock()
    if (this.time >= totalTime(this.project.clips) - 0.05) this.time = 0
    await this.roll(this.time, () => {})
  }

  pause() {
    this.run++
    this.playing = false
    cancelAnimationFrame(this.raf)
    for (const d of this.decks.values()) d.video.pause()
    this.music?.el.pause()
    this.onStop()
  }

  private startMusic(t: number) {
    const m = this.project.music
    if (!this.music || !m) return
    const span = Math.max(0.5, m.duration - m.from)
    this.music.el.currentTime = m.from + (t % span)
    void this.music.el.play().catch(() => {})
  }

  /** Chạy từ t tới hết. `gap` báo lúc chờ sang đoạn, để bản ghi tạm dừng theo. */
  private async roll(t: number, gap: (waiting: boolean) => void) {
    const run = ++this.run
    const live = () => run === this.run && !this.dead
    this.playing = true
    try {
      let spot = locate(this.project.clips, t)
      if (!spot) return
      const begin = async (s: Spot) => {
        const d = this.deck(s.clip)
        await this.seek(d, s.at)
        d.video.playbackRate = s.clip.speed
        this.levels()
        await d.video.play()
        const next = this.project.clips[s.index + 1]
        if (next) void this.seek(this.deck(next), next.from).catch(() => {})
      }
      await this.colour()
      await begin(spot)
      if (!live()) return
      this.startMusic(t)
      gap(false)
      for (;;) {
        await nextFrame()
        if (!live()) return
        const clips = this.project.clips
        const index = clips.findIndex((c) => c.id === spot!.clip.id)
        if (index < 0) { this.pause(); return }
        const clip: Clip = clips[index]
        const start: number = clips.slice(0, index).reduce((a, c) => a + (c.to - c.from) / c.speed, 0)
        const v = this.deck(clip).video
        if (v.playbackRate !== clip.speed) v.playbackRate = clip.speed
        const at = Math.min(clip.to, v.currentTime)
        const local = Math.max(0, (at - clip.from) / clip.speed)
        spot = { index, clip, at, local, start }
        this.time = start + local
        this.levels()
        this.paint(spot, this.time)
        this.onTime(this.time)
        if (at < clip.to - 0.02 && !v.ended) continue
        v.pause()
        if (index === clips.length - 1) {
          this.time = totalTime(clips)
          this.onTime(this.time)
          break
        }
        gap(true)
        this.music?.el.pause()
        spot = { index: index + 1, clip: clips[index + 1], at: clips[index + 1].from, local: 0, start: start + (clip.to - clip.from) / clip.speed }
        await begin(spot)
        if (!live()) return
        if (this.music && this.project.music) void this.music.el.play().catch(() => {})
        gap(false)
      }
      this.pause()
    } catch (err) {
      if (live()) {
        this.pause()
        throw err
      }
    }
  }

  /* ── vẽ ── */

  private paint(spot: Spot, t: number) {
    const { clip } = spot
    const v = this.deck(clip).video
    if (v.readyState < 2 || !v.videoWidth) return
    const p = this.project
    const c = this.ctx
    const { width: W, height: H } = this.canvas
    if (this.painter.lost) {
      // Máy vừa thu hồi đồ họa: tạo bộ vẽ mới rồi nạp lại màu. Khung này bỏ qua.
      if (this.repairing) return
      this.repairing = true
      setTimeout(() => {
        this.repairing = false
        if (this.dead) return
        try {
          this.painter = new FramePainter()
          this.colourKey = ''
          void this.colour().then(() => { if (!this.playing && !this.dead) return this.show(this.time) }).catch(() => {})
        } catch {
          this.onError('máy đang thiếu bộ nhớ đồ họa. Hãy đóng bớt app khác rồi mở lại video')
        }
      }, 400)
      return
    }
    const frame = this.painter.draw(v, clip.turn, clip.flip, Math.max(W, H) * 1.5, p.smooth, p.sharp)
    const cover = Math.max(W / frame.width, H / frame.height)
    const inside = Math.min(W / frame.width, H / frame.height)
    const k = p.fill === 'cover' ? cover : inside
    c.globalAlpha = 1
    c.imageSmoothingEnabled = true
    c.fillStyle = '#000'
    c.fillRect(0, 0, W, H)
    if (p.fill === 'blur' && cover > inside * 1.01) this.backdrop(frame, cover, W, H)

    const move = transitionAt(p.clips, spot)
    const ease = move ? move.k * move.k : 0
    c.save()
    c.translate(W / 2, H / 2)
    if (move?.kind === 'zoom') c.scale(1 + 0.35 * ease, 1 + 0.35 * ease)
    if (move?.kind === 'slide') c.translate(move.side * ease * W, 0)
    const w = frame.width * k
    const h = frame.height * k
    if (move?.kind === 'blur') this.soft(frame, w, h, ease)
    else c.drawImage(frame, -w / 2, -h / 2, w, h)
    c.restore()
    if (move && (move.kind === 'black' || move.kind === 'white')) {
      c.fillStyle = move.kind === 'black' ? `rgba(0,0,0,${move.k})` : `rgba(255,255,255,${move.k})`
      c.fillRect(0, 0, W, H)
    }
    if (hasEffect(p.decor)) this.effect(t, W, H)
    if (hasItems(p.decor)) drawDecor(c, this.canvas, { width: W, height: H, x: 0, y: 0, w: W, h: H }, { ...p.decor, effect: null, blurMat: false, round: 0 }, { matColor: '#000000', time: t })
  }

  private tiny = document.createElement('canvas')
  private shrink(frame: HTMLCanvasElement, edge: number) {
    const k = edge / Math.max(frame.width, frame.height)
    this.tiny.width = Math.max(2, Math.round(frame.width * k))
    this.tiny.height = Math.max(2, Math.round(frame.height * k))
    const c = this.tiny.getContext('2d')!
    c.imageSmoothingQuality = 'high'
    c.drawImage(frame, 0, 0, this.tiny.width, this.tiny.height)
    return this.tiny
  }
  private backdrop(frame: HTMLCanvasElement, cover: number, W: number, H: number) {
    const c = this.ctx
    const small = this.shrink(frame, 18)
    const w = frame.width * cover * 1.15
    const h = frame.height * cover * 1.15
    c.imageSmoothingQuality = 'high'
    c.drawImage(small, (W - w) / 2, (H - h) / 2, w, h)
    c.fillStyle = 'rgba(0,0,0,0.28)'
    c.fillRect(0, 0, W, H)
  }
  private soft(frame: HTMLCanvasElement, w: number, h: number, k: number) {
    const c = this.ctx
    c.imageSmoothingQuality = 'high'
    const small = this.shrink(frame, Math.round(400 - 340 * Math.sqrt(k)))
    // Phóng thẳng ảnh nhỏ thì lộ ô vuông: chồng nhiều bản lệch nhau chưa tới hai điểm để tan ra.
    const px = w / small.width
    c.save()
    c.beginPath()
    c.rect(-w / 2, -h / 2, w, h)
    c.clip()
    let n = 0
    for (let y = -2; y <= 2; y++)
      for (let x = -2; x <= 2; x++) {
        c.globalAlpha = 1 / ++n
        c.drawImage(small, -w / 2 - 2 * px + x * px * 0.8, -h / 2 - 2 * px + y * px * 0.8, w + 4 * px, h + 4 * px)
      }
    c.restore()
  }

  /** Hiệu ứng vẽ một lần rồi dùng lại; tuyết rơi, tim bay thì trôi, mưa và bụi thì nhấp nháy. */
  private effect(t: number, W: number, H: number) {
    const d = this.project.decor
    const id = d.effect!
    const beat = { rain: 14, dust: 10, vhs: 8, sparkle: 3 }[id] ?? 0
    const drift = { snow: 0.09, hearts: -0.1, bokeh: -0.025 }[id] ?? 0
    const seed = d.effectSeed + (beat ? Math.floor(t * beat) % 24 : 0)
    const key = `${id}|${d.effectTurn}|${seed}|${W}x${H}`
    if (this.layer?.key !== key) {
      const canvas = this.layer?.canvas ?? document.createElement('canvas')
      canvas.width = W
      canvas.height = H
      paintEffect(canvas.getContext('2d') as Ctx, id, W, H, 100, d.effectTurn, seed)
      this.layer = { key, canvas }
    }
    const c = this.ctx
    c.save()
    c.globalAlpha = d.effectStrength / 100
    c.globalCompositeOperation = id === 'vhs' ? 'source-over' : 'screen'
    const y = drift ? ((((t * drift) % 1) + 1) % 1) * H : 0
    c.drawImage(this.layer.canvas, 0, y)
    if (y) c.drawImage(this.layer.canvas, 0, y - H)
    c.restore()
  }

  /* ── ghi file ── */

  /** Ghi theo thời gian thật: video dài bao lâu thì xuất mất chừng ấy. */
  async record(onProgress: (t: number) => void, signal: AbortSignal): Promise<{ blob: Blob; ext: string }> {
    const type = recordType()
    if (!type) throw new Error('trình duyệt này không ghi được video')
    this.pause()
    this.openAudio()
    this.unlock()
    await this.audio!.resume()
    this.speakers!.gain.value = 0
    const before = this.onTime
    const stream = this.canvas.captureStream(30)
    for (const track of this.tape!.stream.getAudioTracks()) stream.addTrack(track)
    const pixels = this.canvas.width * this.canvas.height
    const recorder = new MediaRecorder(stream, { mimeType: type, videoBitsPerSecond: Math.min(24e6, Math.max(4e6, pixels * 6)), audioBitsPerSecond: 192000 })
    const parts: Blob[] = []
    recorder.ondataavailable = (e) => { if (e.data.size) parts.push(e.data) }
    const stopped = new Promise<void>((resolve, reject) => {
      recorder.onstop = () => resolve()
      recorder.onerror = () => reject(new Error('trình duyệt ngừng ghi giữa chừng'))
    })
    const abort = () => this.pause()
    signal.addEventListener('abort', abort)
    const lock = await navigator.wakeLock?.request('screen').catch(() => null)
    this.onTime = (t) => { before(t); onProgress(t) }
    let hidden = false
    const onHide = () => { if (document.hidden) { hidden = true; this.pause() } }
    document.addEventListener('visibilitychange', onHide)
    try {
      await this.show(0)
      await this.roll(0, (waiting) => {
        if (waiting) { if (recorder.state === 'recording') recorder.pause() }
        else if (recorder.state === 'inactive') recorder.start(1000)
        else if (recorder.state === 'paused') recorder.resume()
      })
      if (signal.aborted) throw new DOMException('Đã dừng', 'AbortError')
      if (hidden) throw new Error('phải để màn hình này mở trong lúc xuất. Hãy xuất lại')
      // Giữ khung cuối thêm một nhịp để bộ nén kịp nhận.
      await new Promise((r) => setTimeout(r, 60))
    } finally {
      if (recorder.state !== 'inactive') { recorder.stop(); await stopped.catch(() => {}) }
      this.onTime = before
      this.speakers!.gain.value = 1
      signal.removeEventListener('abort', abort)
      document.removeEventListener('visibilitychange', onHide)
      stream.getVideoTracks().forEach((t) => t.stop())
      void lock?.release()
    }
    const blob = new Blob(parts, { type: type.split(';')[0] })
    if (!blob.size) throw new Error('không ghi được khung hình nào')
    return { blob, ext: type.includes('mp4') ? 'mp4' : 'webm' }
  }

  dispose() {
    this.pause()
    this.dead = true
    for (const d of this.decks.values()) { d.video.removeAttribute('src'); d.video.load() }
    this.decks.clear()
    void this.audio?.close()
    this.painter.dispose()
    releaseColour()
  }
}

export function recordType(): string | null {
  if (typeof MediaRecorder === 'undefined') return null
  return ['video/mp4;codecs=avc1.640028,mp4a.40.2', 'video/mp4;codecs=avc1.4d002a,mp4a.40.2', 'video/mp4', 'video/webm;codecs=vp9,opus', 'video/webm']
    .find((t) => MediaRecorder.isTypeSupported(t)) ?? null
}
