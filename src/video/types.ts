import { defaultEdits } from '../editor/edit-stack/defaults'
import type { EditState } from '../editor/edit-stack/types'
import { NO_DECOR, type DecorState } from '../decor/types'

export interface Clip {
  id: string
  name: string
  /** Địa chỉ của file gốc; hai nửa của một lần tách dùng chung. */
  url: string
  duration: number
  width: number
  height: number
  /** Giây trong file gốc. */
  from: number
  to: number
  speed: number
  /** 0..2 */
  volume: number
  /** Số lần xoay 90°. */
  turn: number
  flip: boolean
  /** Cách đi vào đoạn này từ đoạn trước. */
  enter: Transition
}

export type Transition = 'cut' | 'black' | 'white' | 'zoom' | 'slide' | 'blur'
export const TRANSITIONS: [Transition, string][] = [
  ['cut', 'Cắt thẳng'], ['black', 'Mờ tối'], ['white', 'Chớp trắng'], ['zoom', 'Phóng'], ['slide', 'Trượt'], ['blur', 'Nhòe'],
]
export const TRANSITION_TIME = 0.5

export interface Music { url: string; name: string; volume: number; duration: number; from: number }

export interface VideoProject {
  clips: Clip[]
  /** Ngang chia cao; null là theo đoạn đầu. */
  ratio: number | null
  /** Không lấp đầy khung thì phần thừa là video làm mờ hay màu đen. */
  fill: 'cover' | 'blur' | 'black'
  /** Chỉ các mục màu được dùng. */
  colour: EditState
  /** 0..100: mịn da theo màu da, và độ nét. */
  smooth: number
  sharp: number
  decor: DecorState
  music: Music | null
}

export const newProject = (): VideoProject => ({
  clips: [], ratio: null, fill: 'blur', colour: defaultEdits(), smooth: 0, sharp: 0, decor: { ...NO_DECOR, items: [] }, music: null,
})

export const clipTime = (c: Clip) => Math.max(0.05, (c.to - c.from) / c.speed)
export const totalTime = (clips: Clip[]) => clips.reduce((a, c) => a + clipTime(c), 0)
export const clipSize = (c: Clip) => (c.turn % 2 ? { w: c.height, h: c.width } : { w: c.width, h: c.height })

export interface Spot { index: number; clip: Clip; /** giây trong file gốc */ at: number; /** giây tính từ đầu đoạn, trên dải thời gian */ local: number; start: number }

/** Thời điểm t trên dải thời gian rơi vào đoạn nào, giây nào của file gốc. */
export function locate(clips: Clip[], t: number): Spot | null {
  let start = 0
  for (const [index, clip] of clips.entries()) {
    const len = clipTime(clip)
    if (t < start + len || index === clips.length - 1) {
      const local = Math.min(len, Math.max(0, t - start))
      return { index, clip, at: Math.min(clip.to, clip.from + local * clip.speed), local, start }
    }
    start += len
  }
  return null
}

/** Mức chuyển cảnh ở thời điểm này: 0 là không có gì, 1 là đúng chỗ nối. `side` âm khi đang rời đoạn. */
export function transitionAt(clips: Clip[], spot: Spot): { kind: Transition; k: number; side: -1 | 1 } | null {
  const half = (len: number) => Math.min(TRANSITION_TIME / 2, len / 2)
  const len = clipTime(spot.clip)
  if (spot.index > 0 && spot.clip.enter !== 'cut' && spot.local < half(len)) return { kind: spot.clip.enter, k: 1 - spot.local / half(len), side: 1 }
  const next = clips[spot.index + 1]
  if (next && next.enter !== 'cut' && len - spot.local < half(len)) return { kind: next.enter, k: 1 - (len - spot.local) / half(len), side: -1 }
  return null
}

/** Tách đoạn tại t. Sát mép quá thì không tách. */
export function splitAt(clips: Clip[], t: number): Clip[] | null {
  const s = locate(clips, t)
  if (!s || s.at - s.clip.from < 0.1 || s.clip.to - s.at < 0.1) return null
  return clips.flatMap((c, i) => (i === s.index ? [{ ...c, to: s.at }, { ...c, id: crypto.randomUUID(), from: s.at, enter: 'cut' as const }] : [c]))
}

/** Cỡ file ra: cạnh ngắn theo độ phân giải chọn, số chẵn vì bộ nén video đòi thế. */
export function outputSize(p: VideoProject, short: number): { w: number; h: number } {
  const first = p.clips[0] ? clipSize(p.clips[0]) : { w: 9, h: 16 }
  const ratio = p.ratio ?? first.w / first.h
  const even = (v: number) => Math.max(2, Math.round(v / 2) * 2)
  return ratio >= 1 ? { w: even(short * ratio), h: even(short) } : { w: even(short), h: even(short / ratio) }
}
