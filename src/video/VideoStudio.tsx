import { useEffect, useMemo, useRef, useState } from 'react'
import { fileStamp } from '../app/file-stamp'
import { useStudio } from '../app/studio-state'
import { useIsPhone } from '../app/phone/useLayoutMode'
import { formatPlain, Slider } from '../app/ui/Slider'
import { DecorControls } from '../decor/DecorControls'
import { DecorOverlay } from '../decor/DecorOverlay'
import { EFFECTS } from '../decor/effects'
import type { DecorItem } from '../decor/types'
import { useEditor } from '../editor/edit-stack/store'
import type { EditState } from '../editor/edit-stack/types'
import { useLooksCatalogue } from '../editor/presets/catalogue'
import { onPickerCancel, saveBlob } from '../io/file-system'
import { readClip, VideoEngine } from './engine'
import { clipTime, locate, newProject, outputSize, splitAt, totalTime, TRANSITIONS, type Clip, type VideoProject } from './types'

type Tab = 'clip' | 'canvas' | 'colour' | 'decor' | 'effect' | 'music'
const TABS: [Tab, string][] = [['clip', 'Đoạn'], ['canvas', 'Khung'], ['colour', 'Màu'], ['decor', 'Chữ'], ['effect', 'Hiệu ứng'], ['music', 'Nhạc']]
const RATIOS: [string, number | null][] = [['Gốc', null], ['9:16', 9 / 16], ['4:5', 4 / 5], ['1:1', 1], ['16:9', 16 / 9]]
const FILLS = [['blur', 'Nền mờ'], ['cover', 'Lấp đầy'], ['black', 'Nền đen']] as const
const SPEEDS = [0.25, 0.5, 1, 1.5, 2, 4]
const COLOURS: { key: 'exposure' | 'contrast' | 'highlights' | 'shadows' | 'temperature' | 'tint' | 'vibrance' | 'saturation'; label: string; min: number; max: number; step?: number; rest: number }[] = [
  { key: 'exposure', label: 'Độ sáng', min: -2, max: 2, step: 0.05, rest: 0 },
  { key: 'contrast', label: 'Tương phản', min: -100, max: 100, rest: 0 },
  { key: 'highlights', label: 'Vùng sáng', min: -100, max: 100, rest: 0 },
  { key: 'shadows', label: 'Vùng tối', min: -100, max: 100, rest: 0 },
  { key: 'temperature', label: 'Ấm lạnh', min: 3000, max: 10000, step: 50, rest: 0 },
  { key: 'tint', label: 'Xanh hồng', min: -100, max: 100, rest: 0 },
  { key: 'vibrance', label: 'Độ tươi', min: -100, max: 100, rest: 0 },
  { key: 'saturation', label: 'Đậm màu', min: -100, max: 100, rest: 0 },
]
const REST = newProject().colour
const clock = (t: number) => `${Math.floor(t / 60)}:${String(Math.floor(t % 60)).padStart(2, '0')}.${Math.floor((t % 1) * 10)}`
const seconds = (v: number) => `${v.toFixed(1)}s`

function pick(accept: string, multiple: boolean): Promise<File[]> {
  return new Promise((resolve) => {
    const input = document.createElement('input')
    input.type = 'file'
    input.accept = accept
    input.multiple = multiple
    input.addEventListener('change', () => resolve([...(input.files ?? [])]))
    onPickerCancel(input, () => resolve([]))
    input.click()
  })
}

export function VideoStudio() {
  const close = useStudio((s) => s.show)
  const toast = useEditor((s) => s.toast)
  const phone = useIsPhone()
  const looks = useLooksCatalogue()
  const [project, setProject] = useState<VideoProject>(newProject)
  const past = useRef<{ list: VideoProject[]; key: string }>({ list: [], key: '' })
  const [tab, setTab] = useState<Tab>('clip')
  const [chosen, setChosen] = useState<string | null>(null)
  const [time, setTime] = useState(0)
  const [playing, setPlaying] = useState(false)
  const [busy, setBusy] = useState('')
  const [short, setShort] = useState(1080)
  const [exporting, setExporting] = useState<{ t: number; stop: AbortController } | null>(null)
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const stageRef = useRef<HTMLDivElement>(null)
  const engine = useRef<VideoEngine | null>(null)
  const [stage, setStage] = useState({ w: 0, h: 0 })
  const latest = useRef(project)
  latest.current = project
  const urls = useRef(new Set<string>())

  const { clips } = project
  const total = totalTime(clips)
  const clip = clips.find((c) => c.id === chosen) ?? clips[0]
  const size = useMemo(() => outputSize(project, short), [project, short])

  /** Kéo một thanh là một bước hoàn tác, không phải trăm bước. */
  const change = (patch: Partial<VideoProject>, key: string) => {
    if (past.current.key !== key || !past.current.list.length) past.current.list = [...past.current.list.slice(-40), latest.current]
    past.current.key = key
    latest.current = { ...latest.current, ...patch }
    setProject(latest.current)
  }
  const undo = () => {
    const back = past.current.list.pop()
    past.current.key = ''
    if (back) { latest.current = back; setProject(back) }
  }
  const editClip = (patch: Partial<Clip>, key: string) => clip && change({ clips: latest.current.clips.map((c) => (c.id === clip.id ? { ...c, ...patch } : c)) }, `${key}-${clip.id}`)
  const editColour = (patch: Partial<EditState>, key: string) => change({ colour: { ...latest.current.colour, ...patch } }, key)

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return
    let made: VideoEngine
    try {
      made = new VideoEngine(canvas, latest.current)
    } catch (err) {
      toast(err instanceof Error ? err.message : 'Không mở được phần video', 'error')
      return
    }
    made.onTime = setTime
    made.onStop = () => setPlaying(false)
    made.onError = (m) => toast(`Video: ${m}`, 'error')
    engine.current = made
    const held = urls.current
    return () => { made.dispose(); engine.current = null; held.forEach((u) => URL.revokeObjectURL(u)) }
  }, [toast])

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return
    if (canvas.width !== size.w || canvas.height !== size.h) { canvas.width = size.w; canvas.height = size.h }
    void engine.current?.set(project).catch((err: unknown) => toast(err instanceof Error ? err.message : 'Không chỉnh được màu', 'error'))
    setTime((t) => Math.min(t, totalTime(project.clips)))
  }, [project, size.w, size.h, toast])

  useEffect(() => {
    const el = stageRef.current
    if (!el) return
    const watch = new ResizeObserver(() => setStage({ w: el.clientWidth, h: el.clientHeight }))
    watch.observe(el)
    return () => watch.disconnect()
  }, [])

  const addClips = async () => {
    const files = await pick('video/*', true)
    const got: Clip[] = []
    for (const [i, file] of files.entries()) {
      setBusy(`Đang mở ${i + 1}/${files.length}…`)
      try {
        const c = await readClip(file)
        urls.current.add(c.url)
        got.push(c)
      } catch (err) {
        toast(`Không mở được ${file.name}: ${err instanceof Error ? err.message : 'lỗi lạ'}`, 'error')
      }
    }
    setBusy('')
    if (!got.length) return
    change({ clips: [...latest.current.clips, ...got] }, `add-${Date.now()}`)
    setChosen(got[0].id)
  }
  const addMusic = async () => {
    const [file] = await pick('audio/*,.mp3,.m4a,.wav,.aac,.ogg', false)
    if (!file) return
    const url = URL.createObjectURL(file)
    const el = new Audio(url)
    el.addEventListener('loadedmetadata', () => { urls.current.add(url); change({ music: { url, name: file.name, volume: 0.6, duration: el.duration, from: 0 } }, `music-${Date.now()}`) }, { once: true })
    el.addEventListener('error', () => { URL.revokeObjectURL(url); toast(`Không đọc được ${file.name}`, 'error') }, { once: true })
  }
  const toggle = () => {
    const e = engine.current
    if (!e || !total) return
    if (playing) { e.pause(); return }
    setPlaying(true)
    void e.play().catch((err: unknown) => { setPlaying(false); toast(err instanceof Error ? `Không phát được: ${err.message}` : 'Không phát được', 'error') })
  }
  const scrub = (t: number) => {
    if (playing) engine.current?.pause()
    setTime(t)
    void engine.current?.show(t)
  }
  const jump = (c: Clip) => {
    setChosen(c.id)
    let at = 0
    for (const x of clips) { if (x.id === c.id) break; at += clipTime(x) }
    scrub(at + 0.001)
  }
  const reorder = (dir: -1 | 1) => {
    if (!clip) return
    const i = clips.findIndex((c) => c.id === clip.id)
    const j = i + dir
    if (j < 0 || j >= clips.length) return
    const next = [...clips]
    ;[next[i], next[j]] = [next[j], next[i]]
    change({ clips: next }, `order-${Date.now()}`)
  }
  const save = async () => {
    const e = engine.current
    if (!e) return
    const stop = new AbortController()
    setExporting({ t: 0, stop })
    try {
      const { blob, ext } = await e.record((t) => setExporting({ t, stop }), stop.signal)
      setExporting(null)
      const done = await saveBlob(blob, `video-${fileStamp()}.${ext}`, blob.type, ext, { preferShare: phone })
      if (done !== 'cancelled') toast('Đã lưu video')
    } catch (err) {
      setExporting(null)
      if (!(err instanceof DOMException && err.name === 'AbortError')) toast(err instanceof Error ? `Không xuất được: ${err.message}` : 'Không xuất được', 'error')
    }
  }

  const items = project.decor.items
  const setItems = (next: DecorItem[], key: string) => change({ decor: { ...latest.current.decor, items: next } }, key)
  const width = Math.floor(Math.min(stage.w, (stage.h * size.w) / size.h))
  const height = Math.floor((width * size.h) / size.w)
  const off = (i: DecorItem) => i.kind !== 'draw' && ((i.from !== undefined && time < i.from) || (i.to !== undefined && time > i.to))
  const spot = locate(clips, time)

  return (
    <div className="studio studio--video" role="dialog" aria-modal="true" aria-label="Chỉnh video">
      <header className="studio__bar">
        <button className="button" onClick={() => close(null)} disabled={Boolean(exporting)}>Đóng</button>
        <button className="button" onClick={undo} disabled={!past.current.list.length || Boolean(exporting)}>Hoàn tác</button>
        <h2 className="studio__title">Chỉnh video</h2>
        <button className="button button--accent" onClick={() => void save()} disabled={!clips.length || Boolean(exporting) || Boolean(busy)}>Xuất</button>
      </header>
      <div className="studio__main">
        <div className="studio__left">
          <div className="studio__stage" ref={stageRef}>
            <div className="video__frame" style={{ width: width || 1, height: height || 1, visibility: clips.length ? 'visible' : 'hidden' }}>
              <canvas ref={canvasRef} className="video__canvas" />
              {tab === 'decor' && !playing && clips.length > 0 && width > 0 && (
                <DecorOverlay lay={{ width, height, x: 0, y: 0, w: width, h: height }} items={items} onItems={setItems} hidden={off} />
              )}
            </div>
            {!clips.length && (
              <div className="studio__empty studio__empty--over">
                <p>Chọn một hoặc nhiều video để cắt, nối, chỉnh màu, thêm chữ và nhạc. Video ở lại trên máy, không gửi đi đâu.</p>
                <button className="button button--accent button--lg" onClick={() => void addClips()}>Chọn video…</button>
              </div>
            )}
            {busy && <div className="studio__busy" role="status"><span className="spinner" /> {busy}</div>}
          </div>
          {clips.length > 0 && (
            <div className="video__transport">
              <button className="button video__play" onClick={toggle} aria-label={playing ? 'Dừng' : 'Phát'}>{playing ? 'Dừng' : 'Phát'}</button>
              <input
                type="range" className="video__scrub" aria-label="Vị trí trong video" min={0} max={total} step={0.01} value={Math.min(time, total)}
                onChange={(e) => scrub(Number(e.target.value))}
              />
              <span className="mono video__clock">{clock(time)} / {clock(total)}</span>
            </div>
          )}
          {clips.length > 0 && (
            <div className="video__strip" role="listbox" aria-label="Các đoạn">
              {clips.map((c, i) => (
                <button key={c.id} role="option" aria-selected={clip?.id === c.id} className="video__clip" data-playing={spot?.index === i || undefined} onClick={() => jump(c)}>
                  <span className="video__clip-name">{i + 1}. {c.name}</span>
                  <span className="mono">{seconds(clipTime(c))}{c.speed !== 1 ? ` · ×${c.speed}` : ''}</span>
                </button>
              ))}
              <button className="video__clip video__clip--add" onClick={() => void addClips()} disabled={Boolean(busy)}>+ Thêm đoạn</button>
            </div>
          )}
        </div>

        {clips.length > 0 && clip && (
          <div className="studio__side">
            <div className="segmented video__tabs">
              {TABS.map(([id, label]) => <button key={id} className="segmented__item" aria-pressed={tab === id} data-active={tab === id || undefined} onClick={() => setTab(id)}>{label}</button>)}
            </div>

            {tab === 'clip' && (
              <section className="studio__group">
                <h3>Đoạn {clips.indexOf(clip) + 1}</h3>
                <Slider label="Bắt đầu" format={seconds} value={clip.from} min={0} max={clip.duration} step={0.1} resetTo={0} onChange={(v) => editClip({ from: Math.min(v, clip.to - 0.2) }, 'from')} />
                <Slider label="Kết thúc" format={seconds} value={clip.to} min={0} max={clip.duration} step={0.1} resetTo={clip.duration} onChange={(v) => editClip({ to: Math.min(clip.duration, Math.max(v, clip.from + 0.2)) }, 'to')} />
                <span className="decor__label">Tốc độ</span>
                <div className="segmented">
                  {SPEEDS.map((v) => <button key={v} className="segmented__item" aria-pressed={clip.speed === v} data-active={clip.speed === v || undefined} onClick={() => editClip({ speed: v }, `speed-${v}`)}>×{v}</button>)}
                </div>
                <Slider label="Âm lượng" format={formatPlain} value={Math.round(clip.volume * 100)} min={0} max={200} resetTo={100} onChange={(v) => editClip({ volume: v / 100 }, 'volume')} />
                {clips.indexOf(clip) > 0 && (
                  <>
                    <span className="decor__label">Chuyển cảnh vào đoạn này</span>
                    <div className="segmented segmented--wrap">
                      {TRANSITIONS.map(([id, label]) => <button key={id} className="segmented__item" aria-pressed={clip.enter === id} data-active={clip.enter === id || undefined} onClick={() => editClip({ enter: id }, `enter-${id}`)}>{label}</button>)}
                    </div>
                  </>
                )}
                <div className="decor__buttons">
                  <button className="button" onClick={() => { const next = splitAt(clips, time); if (next) change({ clips: next }, `split-${Date.now()}`); else toast('Kéo vạch thời gian vào giữa một đoạn rồi tách', 'warn') }}>Tách tại đây</button>
                  <button className="button" onClick={() => editClip({ turn: (clip.turn + 1) % 4 }, `turn-${Date.now()}`)}>Xoay 90°</button>
                  <button className="button" onClick={() => editClip({ flip: !clip.flip }, `flip-${Date.now()}`)}>Lật ngang</button>
                  <button className="button" onClick={() => reorder(-1)} disabled={clips[0].id === clip.id}>Đưa lên trước</button>
                  <button className="button" onClick={() => reorder(1)} disabled={clips[clips.length - 1].id === clip.id}>Đưa ra sau</button>
                  <button className="button" onClick={() => change({ clips: clips.filter((c) => c.id !== clip.id) }, `drop-${clip.id}`)}>Xóa đoạn</button>
                </div>
              </section>
            )}

            {tab === 'canvas' && (
              <section className="studio__group">
                <h3>Tỉ lệ khung</h3>
                <div className="segmented">
                  {RATIOS.map(([label, v]) => <button key={label} className="segmented__item" aria-pressed={project.ratio === v} data-active={project.ratio === v || undefined} onClick={() => change({ ratio: v }, `ratio-${label}`)}>{label}</button>)}
                </div>
                <h3>Phần thừa</h3>
                <div className="segmented">
                  {FILLS.map(([id, label]) => <button key={id} className="segmented__item" aria-pressed={project.fill === id} data-active={project.fill === id || undefined} onClick={() => change({ fill: id }, `fill-${id}`)}>{label}</button>)}
                </div>
                <h3>Độ phân giải khi xuất</h3>
                <div className="segmented">
                  {[720, 1080, 1440].map((v) => <button key={v} className="segmented__item" aria-pressed={short === v} data-active={short === v || undefined} onClick={() => setShort(v)}>{v}p</button>)}
                </div>
                <p className="tool__hint">File ra {size.w} × {size.h}. Máy yếu thì chọn 720p để hình không giật.</p>
              </section>
            )}

            {tab === 'colour' && (
              <section className="studio__group">
                <label className="decor__field">
                  <span className="decor__label">Bộ màu</span>
                  <select className="video__select" value={project.colour.look.id ?? ''} onChange={(e) => editColour({ look: { id: e.target.value || null, strength: 85 } }, `look-${e.target.value}`)}>
                    <option value="">Không dùng</option>
                    {looks.map((l) => <option key={l.id} value={l.id}>{l.name}</option>)}
                  </select>
                </label>
                {project.colour.look.id && <Slider label="Độ mạnh" format={formatPlain} value={project.colour.look.strength} min={0} max={100} resetTo={85} onChange={(strength) => editColour({ look: { ...project.colour.look, strength } }, 'look-strength')} />}
                {COLOURS.map(({ key, label, min, max, step }) => (
                  <Slider
                    key={key} label={label} min={min} max={max} step={step} value={project.colour[key]} origin={REST[key]} resetTo={REST[key]}
                    format={key === 'temperature' ? (v) => `${Math.round(v)}K` : undefined} onChange={(v) => editColour({ [key]: v }, key)}
                  />
                ))}
                <Slider label="Mịn da" format={formatPlain} value={project.smooth} min={0} max={100} resetTo={0} onChange={(smooth) => change({ smooth }, 'smooth')} />
                <Slider label="Độ nét" format={formatPlain} value={project.sharp} min={0} max={100} resetTo={0} onChange={(sharp) => change({ sharp }, 'sharp')} />
              </section>
            )}

            {tab === 'decor' && (
              <DecorControls
                items={items} onItems={setItems} stamp={() => new Date().toLocaleDateString('vi-VN')}
                extra={(item, patch) => (
                  <>
                    <Slider label="Hiện từ" format={seconds} value={item.from ?? 0} min={0} max={Math.max(0.1, total)} step={0.1} resetTo={0} onChange={(v) => patch({ from: Math.min(v, (item.to ?? total) - 0.1) }, 'from')} />
                    <Slider label="Tới" format={seconds} value={Math.min(item.to ?? total, total)} min={0} max={Math.max(0.1, total)} step={0.1} resetTo={total} onChange={(v) => patch({ to: v >= total - 0.05 ? undefined : Math.max(v, (item.from ?? 0) + 0.1) }, 'to')} />
                  </>
                )}
              />
            )}

            {tab === 'effect' && (
              <section className="studio__group">
                <div className="segmented segmented--wrap">
                  {[{ id: null, name: 'Không' }, ...EFFECTS].map((e) => (
                    <button key={e.name} className="segmented__item" aria-pressed={project.decor.effect === e.id} data-active={project.decor.effect === e.id || undefined} onClick={() => change({ decor: { ...project.decor, effect: e.id } }, `effect-${e.id}`)}>{e.name}</button>
                  ))}
                </div>
                {project.decor.effect && <Slider label="Độ mạnh" format={formatPlain} value={project.decor.effectStrength} min={0} max={100} resetTo={70} onChange={(effectStrength) => change({ decor: { ...project.decor, effectStrength } }, 'effect-strength')} />}
              </section>
            )}

            {tab === 'music' && (
              <section className="studio__group">
                <button className="button" onClick={() => void addMusic()}>{project.music ? 'Đổi bài khác…' : 'Chọn nhạc từ máy…'}</button>
                {project.music ? (
                  <>
                    <p className="tool__hint">{project.music.name}. Nhạc ngắn hơn video thì tự lặp lại, và nhỏ dần ở cuối.</p>
                    <Slider label="Âm lượng nhạc" format={formatPlain} value={Math.round(project.music.volume * 100)} min={0} max={150} resetTo={60} onChange={(v) => change({ music: { ...project.music!, volume: v / 100 } }, 'music-volume')} />
                    <Slider label="Bắt đầu từ" format={seconds} value={project.music.from} min={0} max={Math.max(0.1, project.music.duration - 1)} step={0.1} resetTo={0} onChange={(from) => change({ music: { ...project.music!, from } }, 'music-from')} />
                    <button className="button" onClick={() => change({ clips: clips.map((c) => ({ ...c, volume: 0 })) }, `mute-${Date.now()}`)}>Tắt tiếng gốc của mọi đoạn</button>
                    <button className="button" onClick={() => change({ music: null }, `music-off-${Date.now()}`)}>Bỏ nhạc</button>
                  </>
                ) : <p className="tool__hint">Chọn file mp3, m4a hoặc wav có sẵn trên máy.</p>}
              </section>
            )}
          </div>
        )}
      </div>
      {exporting && (
        <div className="video__export" role="alertdialog" aria-label="Đang xuất video"><div className="video__export-box">
          <p>Đang xuất {clock(exporting.t)} / {clock(total)}</p>
          <progress max={total} value={exporting.t} aria-label="Tiến độ xuất" />
          <p className="tool__hint">Xuất mất đúng bằng thời lượng video. Giữ màn hình này mở, đừng khóa máy.</p>
          <button className="button" onClick={() => exporting.stop.abort()}>Dừng xuất</button>
        </div></div>
      )}
    </div>
  )
}
