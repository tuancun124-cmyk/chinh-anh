import { storedToUpright, uprightToStored } from '../editor/gpu/transform'
import { swapsAxes, type Orientation } from '../io/exif'

/**
 * Nắn dáng: cọ đẩy/thu/phóng và kéo chân.
 *
 * Kết quả là một bản đồ "điểm này lấy màu từ đâu", cỡ cố định dù ảnh to hay
 * nhỏ. Bộ vẽ tra bản đồ khi lấy màu, nên ảnh gốc không bị đụng tới, xem thử
 * và ảnh xuất ra là một, và kéo cọ thấy ngay.
 */

export type WarpMode = 'push' | 'pinch' | 'bloat' | 'restore'

export interface WarpStroke {
  mode: WarpMode
  /** x, y nối nhau, 0..1 theo ảnh đứng thẳng chưa cắt. */
  points: number[]
  /** Bán kính, theo cạnh ngắn của ảnh. */
  size: number
  /** 0..100 */
  strength: number
}

export interface Stretch {
  /** Trục dọc của người, theo ảnh đứng thẳng chưa cắt. */
  axis: 'x' | 'y'
  /** Đường trên (hông) và đường dưới (gót), 0..1. */
  head: number
  feet: number
  /** 0..100 */
  amount: number
}

export interface ReshapeState {
  strokes: WarpStroke[]
  stretch: Stretch | null
}

export const NO_RESHAPE: ReshapeState = { strokes: [], stretch: null }

export const hasReshape = (r: ReshapeState | undefined | null): boolean =>
  Boolean(r && (r.strokes.length > 0 || (r.stretch && r.stretch.amount > 0)))

export interface WarpMap {
  /** Độ lệch (du, dv) theo ảnh như đang lưu, xen kẽ. */
  data: Float32Array
  width: number
  height: number
}

const EDGE = 384
/** Dài thêm tối đa so với đoạn được chọn. */
export const STRETCH_MAX = 0.3
/** Không điểm nào lấy màu xa quá mức này. */
const REACH = 0.3

interface Grid {
  du: Float32Array
  dv: Float32Array
  w: number
  h: number
}

/** Ảnh ra ở vị trí s lấy từ đâu, theo đoạn hông (0) tới gót (1). Gót đứng yên, phần trên dời lên. */
export function stretchSource(s: number, k: number): number {
  if (s >= 1) return s
  if (s >= 1 - k) return 1 - (1 - s) / k
  return s + k - 1
}

function sample(a: Float32Array, w: number, h: number, x: number, y: number): number {
  const cx = Math.min(w - 1, Math.max(0, x))
  const cy = Math.min(h - 1, Math.max(0, y))
  const x0 = Math.floor(cx)
  const y0 = Math.floor(cy)
  const x1 = Math.min(w - 1, x0 + 1)
  const y1 = Math.min(h - 1, y0 + 1)
  const tx = cx - x0
  const ty = cy - y0
  return (a[y0 * w + x0] * (1 - tx) + a[y0 * w + x1] * tx) * (1 - ty) + (a[y1 * w + x0] * (1 - tx) + a[y1 * w + x1] * tx) * ty
}

const falloff = (r: number) => (r >= 1 ? 0 : (1 - r * r) ** 2)

/** Một lần chạm của cọ. Ghép vào bản đồ đã có: điểm mới trỏ tới chỗ cũ của nó. */
function dab(g: Grid, mode: WarpMode, x: number, y: number, mx: number, my: number, radius: number, k: number) {
  const x0 = Math.max(0, Math.floor(x - radius))
  const x1 = Math.min(g.w - 1, Math.ceil(x + radius))
  const y0 = Math.max(0, Math.floor(y - radius))
  const y1 = Math.min(g.h - 1, Math.ceil(y + radius))
  if (x1 < x0 || y1 < y0) return
  const bw = x1 - x0 + 1
  const nu = new Float32Array(bw * (y1 - y0 + 1))
  const nv = new Float32Array(nu.length)
  for (let j = y0; j <= y1; j++)
    for (let i = x0; i <= x1; i++) {
      const w = falloff(Math.hypot(i - x, j - y) / radius)
      const o = (j - y0) * bw + i - x0
      const at = j * g.w + i
      if (w === 0 || mode === 'restore') {
        nu[o] = g.du[at] * (1 - w * k)
        nv[o] = g.dv[at] * (1 - w * k)
        continue
      }
      let sx = 0
      let sy = 0
      if (mode === 'push') { sx = -mx * w * k; sy = -my * w * k }
      else {
        const s = (mode === 'pinch' ? 1 : -1) * 0.12 * w * k
        sx = (i - x) * s; sy = (j - y) * s
      }
      nu[o] = sample(g.du, g.w, g.h, i + sx, j + sy) + sx / g.w
      nv[o] = sample(g.dv, g.w, g.h, i + sx, j + sy) + sy / g.h
    }
  for (let j = y0; j <= y1; j++) {
    g.du.set(nu.subarray((j - y0) * bw, (j - y0 + 1) * bw), j * g.w + x0)
    g.dv.set(nv.subarray((j - y0) * bw, (j - y0 + 1) * bw), j * g.w + x0)
  }
}

function layStroke(g: Grid, stroke: WarpStroke) {
  const radius = Math.max(2, stroke.size * Math.min(g.w, g.h))
  const k = Math.min(100, Math.max(0, stroke.strength)) / 100
  const p = stroke.points
  // Tâm của ô (i, j) nằm ở (i + 0,5), nên điểm trên ảnh trừ nửa ô.
  let x = p[0] * g.w - 0.5
  let y = p[1] * g.h - 0.5
  if (stroke.mode !== 'push') dab(g, stroke.mode, x, y, 0, 0, radius, k)
  for (let i = 2; i + 1 < p.length; i += 2) {
    const tx = p[i] * g.w - 0.5
    const ty = p[i + 1] * g.h - 0.5
    const steps = Math.max(1, Math.ceil(Math.hypot(tx - x, ty - y) / (radius * 0.25)))
    const mx = (tx - x) / steps
    const my = (ty - y) / steps
    for (let s = 0; s < steps; s++) {
      x += mx
      y += my
      dab(g, stroke.mode, x, y, mx, my, radius, k)
    }
  }
}

/** Các nét trước nét cuối, để đang vẽ chỉ phải tính lại một nét. */
let settled: { w: number; h: number; strokes: WarpStroke[]; grid: Grid } | null = null

function strokeGrid(strokes: WarpStroke[], w: number, h: number): Grid {
  const head = strokes.slice(0, -1)
  const same = (n: number) =>
    settled && settled.w === w && settled.h === h && settled.strokes.length === n && settled.strokes.every((s, i) => s === strokes[i])
  let base: Grid
  if (same(head.length)) base = settled!.grid
  else {
    // Vừa thêm một nét: phần đã có của lần trước cộng thêm nét áp chót là đủ.
    const reuse = head.length > 0 && same(head.length - 1)
    base = reuse
      ? { ...settled!.grid, du: settled!.grid.du.slice(), dv: settled!.grid.dv.slice() }
      : { du: new Float32Array(w * h), dv: new Float32Array(w * h), w, h }
    for (const s of reuse ? head.slice(-1) : head) layStroke(base, s)
    settled = { w, h, strokes: head, grid: base }
  }
  const out = { ...base, du: base.du.slice(), dv: base.dv.slice() }
  if (strokes.length) layStroke(out, strokes[strokes.length - 1])
  return out
}

const edgeFade = (t: number) => Math.min(1, Math.max(0, Math.min(t, 1 - t) / 0.02))

function buildMap(r: ReshapeState, orientation: Orientation, uprightW: number, uprightH: number): WarpMap {
  const long = Math.max(uprightW, uprightH)
  const w = Math.max(2, Math.round((EDGE * uprightW) / long))
  const h = Math.max(2, Math.round((EDGE * uprightH) / long))
  const g = strokeGrid(r.strokes, w, h)
  const s = r.stretch && r.stretch.amount > 0 && Math.abs(r.stretch.feet - r.stretch.head) > 0.01 ? r.stretch : null
  const k = s ? 1 + (STRETCH_MAX * Math.min(100, s.amount)) / 100 : 1

  const swap = swapsAxes(orientation)
  const out: WarpMap = { data: new Float32Array(w * h * 2), width: swap ? h : w, height: swap ? w : h }
  const cap = (v: number) => Math.min(REACH, Math.max(-REACH, v))
  for (let j = 0; j < out.height; j++)
    for (let i = 0; i < out.width; i++) {
      const su = (i + 0.5) / out.width
      const sv = (j + 0.5) / out.height
      const [u, v] = storedToUpright(su, sv, orientation)
      const at = Math.min(h - 1, Math.floor(v * h)) * w + Math.min(w - 1, Math.floor(u * w))
      // Mép ảnh đứng yên, để không lộ viền bị kéo lê.
      const fade = edgeFade(u) * edgeFade(v)
      let tu = u + cap(g.du[at] * fade)
      let tv = v + cap(g.dv[at] * fade)
      if (s) {
        const from = s.axis === 'y' ? tv : tu
        const span = s.feet - s.head
        const to = from + cap(s.head + span * stretchSource((from - s.head) / span, k) - from)
        if (s.axis === 'y') tv = to
        else tu = to
      }
      const [fu, fv] = uprightToStored(tu, tv, orientation)
      out.data[(j * out.width + i) * 2] = fu - su
      out.data[(j * out.width + i) * 2 + 1] = fv - sv
    }
  return out
}

let last: { key: ReshapeState; sig: string; map: WarpMap } | null = null

export function warpMap(r: ReshapeState, orientation: Orientation, uprightW: number, uprightH: number): WarpMap | null {
  if (!hasReshape(r)) return null
  const sig = `${orientation}|${uprightW}x${uprightH}`
  if (last && last.key === r && last.sig === sig) return last.map
  const map = buildMap(r, orientation, uprightW, uprightH)
  last = { key: r, sig, map }
  return map
}

/** Phải chừa thêm bao nhiêu quanh vùng cắt khi làm nét. Làm tròn lên để ít phải làm nét lại. */
export function reshapeReach(r: ReshapeState | undefined): number {
  if (!r || !hasReshape(r)) return 0
  let sum = 0
  for (const s of r.strokes) {
    if (s.mode === 'restore') continue
    if (s.mode !== 'push') { sum += s.size * 0.5; continue }
    for (let i = 2; i + 1 < s.points.length; i += 2)
      sum += Math.hypot(s.points[i] - s.points[i - 2], s.points[i + 1] - s.points[i - 1])
  }
  if (r.stretch) sum += (Math.abs(r.stretch.feet - r.stretch.head) * STRETCH_MAX * r.stretch.amount) / 100
  return Math.ceil(Math.min(REACH, sum) * 10) / 10
}

/** Dữ liệu từ bản lưu cũ hoặc file ngoài. */
export function cleanReshape(from: Partial<ReshapeState> | undefined): ReshapeState {
  const num = (v: unknown, lo: number, hi: number, or: number) => (Number.isFinite(Number(v)) ? Math.min(hi, Math.max(lo, Number(v))) : or)
  const strokes = (Array.isArray(from?.strokes) ? from.strokes : [])
    .filter((s) => ['push', 'pinch', 'bloat', 'restore'].includes(s?.mode) && Array.isArray(s.points) && s.points.length >= 2 && s.points.every(Number.isFinite))
    .map((s) => ({ mode: s.mode, points: s.points, size: num(s.size, 0.005, 0.6, 0.1), strength: num(s.strength, 0, 100, 50) }))
  const t = from?.stretch
  return {
    strokes,
    stretch: t ? { axis: t.axis === 'x' ? 'x' : 'y', head: num(t.head, 0, 1, 0.5), feet: num(t.feet, 0, 1, 0.95), amount: num(t.amount, 0, 100, 0) } : null,
  }
}
