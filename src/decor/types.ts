/**
 * Trang trí đặt trên ảnh đã chỉnh xong: chữ, nhãn dán, nét vẽ, hiệu ứng sáng,
 * nền mờ. Vị trí tính theo ảnh sau khi cắt (0..1), cỡ tính theo cạnh ngắn, nên
 * màn hình và ảnh xuất ra ở cỡ nào cũng giống nhau.
 */

interface Placed {
  id: string
  x: number
  y: number
  /** Chiều cao chữ hoặc bề rộng nhãn, theo cạnh ngắn của ảnh. */
  size: number
  /** Độ, theo chiều kim đồng hồ. */
  angle: number
  /** 0..100 */
  opacity: number
  /** Chỉ dùng cho video: hiện từ giây nào tới giây nào. */
  from?: number
  to?: number
}

export type TextStyle = 'plain' | 'outline' | 'shadow' | 'box' | 'neon'

export interface TextItem extends Placed {
  kind: 'text'
  text: string
  font: string
  color: string
  /** Màu viền, màu khung hoặc màu bóng. */
  color2: string
  style: TextStyle
  bold: boolean
  italic: boolean
  align: 'left' | 'center' | 'right'
}

export interface StickerItem extends Placed {
  kind: 'sticker'
  /** Mã hình vẽ sẵn, hoặc chính ký tự biểu tượng cảm xúc. */
  sticker: string
  color: string
}

export type PenStyle = 'pen' | 'marker' | 'neon' | 'dash'

export interface DrawItem {
  kind: 'draw'
  id: string
  points: number[]
  size: number
  color: string
  style: PenStyle
  opacity: number
}

export type DecorItem = TextItem | StickerItem | DrawItem

export type ItemPatch = Partial<Omit<TextItem, 'kind'> & Omit<StickerItem, 'kind'>>

export interface DecorState {
  items: DecorItem[]
  effect: string | null
  /** 0..100 */
  effectStrength: number
  /** Số lần xoay 90°. */
  effectTurn: number
  /** Đổi số này thì các đốm sáng xếp lại chỗ khác. */
  effectSeed: number
  /** Viền quanh ảnh là chính ảnh làm mờ thay cho một màu. */
  blurMat: boolean
  /** Bo góc ảnh, 0..100. */
  round: number
}

export const NO_DECOR: DecorState = {
  items: [], effect: null, effectStrength: 70, effectTurn: 0, effectSeed: 1, blurMat: false, round: 0,
}

export const hasItems = (d: DecorState | undefined) => Boolean(d && d.items.length)
export const hasEffect = (d: DecorState | undefined) => Boolean(d && d.effect && d.effectStrength > 0)
export const hasMatStyle = (d: DecorState | undefined) => Boolean(d && (d.blurMat || d.round > 0))
export const hasDecor = (d: DecorState | undefined) => hasItems(d) || hasEffect(d) || hasMatStyle(d)

const MAX_ITEMS = 300

/** Một món đọc từ file: chưa biết thật giả, mục nào cũng có thể thiếu. */
type Loose = { [K in 'id' | 'kind' | 'opacity' | 'size' | 'color' | 'color2' | 'style' | 'x' | 'y' | 'angle' | 'from' | 'to' | 'text' | 'font' | 'bold' | 'italic' | 'align' | 'sticker']?: unknown } & { points?: number[] }

export function cleanDecor(from: Partial<DecorState> | undefined): DecorState {
  const n = (v: unknown, lo: number, hi: number, or: number) => (v !== null && v !== '' && Number.isFinite(Number(v)) ? Math.min(hi, Math.max(lo, Number(v))) : or)
  const colour = (v: unknown, or: string) => (typeof v === 'string' && /^#[0-9a-f]{6}$/i.test(v) ? v : or)
  const items: DecorItem[] = []
  for (const raw of (Array.isArray(from?.items) ? from.items : []).slice(0, MAX_ITEMS) as unknown as Loose[]) {
    const id = typeof raw?.id === 'string' ? raw.id : crypto.randomUUID()
    const opacity = n(raw?.opacity, 0, 100, 100)
    const kind = raw?.kind
    if (kind === 'draw') {
      if (!Array.isArray(raw.points) || raw.points.length < 2 || !raw.points.every(Number.isFinite)) continue
      const style = (['pen', 'marker', 'neon', 'dash'] as const).find((s) => s === (raw.style as string)) ?? 'pen'
      items.push({ kind, id, opacity, points: raw.points, size: n(raw.size, 0.001, 0.3, 0.01), color: colour(raw.color, '#ffffff'), style })
      continue
    }
    const placed = {
      id, opacity, x: n(raw?.x, -1, 2, 0.5), y: n(raw?.y, -1, 2, 0.5), size: n(raw?.size, 0.01, 3, 0.1), angle: n(raw?.angle, -360, 360, 0),
      ...(raw?.from !== undefined ? { from: n(raw.from, 0, 1e5, 0) } : {}), ...(raw?.to !== undefined ? { to: n(raw.to, 0, 1e5, 1e5) } : {}),
    }
    if (kind === 'text' && typeof raw.text === 'string')
      items.push({
        kind, ...placed, text: raw.text.slice(0, 500), font: typeof raw.font === 'string' ? raw.font : 'times',
        color: colour(raw.color, '#ffffff'), color2: colour(raw.color2, '#000000'),
        style: (['plain', 'outline', 'shadow', 'box', 'neon'] as const).find((s) => s === (raw.style as string)) ?? 'plain',
        bold: Boolean(raw.bold), italic: Boolean(raw.italic), align: (['left', 'right'] as const).find((s) => s === raw.align) ?? 'center',
      })
    else if (kind === 'sticker' && typeof raw.sticker === 'string')
      items.push({ kind, ...placed, sticker: raw.sticker.slice(0, 40), color: colour(raw.color, '#ffffff') })
  }
  return {
    items,
    effect: typeof from?.effect === 'string' ? from.effect : null,
    effectStrength: n(from?.effectStrength, 0, 100, 70),
    effectTurn: Math.round(n(from?.effectTurn, 0, 3, 0)),
    effectSeed: Math.round(n(from?.effectSeed, 0, 1e9, 1)),
    blurMat: Boolean(from?.blurMat),
    round: n(from?.round, 0, 100, 0),
  }
}
