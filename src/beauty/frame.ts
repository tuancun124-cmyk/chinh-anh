import type { Point } from './faces'

/**
 * Hệ tọa độ của khuôn mặt: gốc ở giữa hai mắt, đơn vị là khoảng cách hai mắt.
 * u chạy ngang theo đường mắt, v chạy xuống cằm. Mọi vùng trên mặt được tả
 * trong hệ này, nên mặt nghiêng hay ảnh nằm ngang đều dùng chung một cách.
 */
export interface FaceFrame {
  cx: number
  cy: number
  /** Khoảng cách hai mắt, pixel. */
  d: number
  /** Trục ngang và trục dọc, dài 1. */
  ex: Point
  ey: Point
  /** Độ sâu của miệng theo v: mặt dài thì lớn. Dùng để đặt cằm và trán. */
  m: number
  nose: Point
  mouth: [Point, Point]
}

/** Vùng mảng ảnh quanh mặt, theo (u, v/m). Mọi tác dụng phải tắt hẳn trước mép này. */
const REACH_U = 2.2
const REACH_TOP = -1.35
const REACH_BOTTOM = 2.25

export function faceFrame(points: Point[]): FaceFrame | null {
  const [a, b, nose, ma, mb] = points
  const d = Math.hypot(b[0] - a[0], b[1] - a[1])
  if (!(d > 0)) return null
  const ex: Point = [(b[0] - a[0]) / d, (b[1] - a[1]) / d]
  const cx = (a[0] + b[0]) / 2
  const cy = (a[1] + b[1]) / 2
  const mx = (ma[0] + mb[0]) / 2 - cx
  const my = (ma[1] + mb[1]) / 2 - cy
  // Trục dọc vuông góc đường mắt, chọn chiều đi về phía miệng (ảnh có thể bị lật).
  let ey: Point = [-ex[1], ex[0]]
  if (mx * ey[0] + my * ey[1] < 0) ey = [ex[1], -ex[0]]
  const m = (mx * ey[0] + my * ey[1]) / d
  // Quay nghiêng nhiều: hai mắt gần chập nhau, các vùng suy ra sẽ sai chỗ.
  if (!Number.isFinite(m) || m < 0.6 || m > 2.2) return null
  return { cx, cy, d, ex, ey, m, nose, mouth: [ma, mb] }
}

export function toFace(f: FaceFrame, x: number, y: number): Point {
  const dx = x - f.cx
  const dy = y - f.cy
  return [(dx * f.ex[0] + dy * f.ex[1]) / f.d, (dx * f.ey[0] + dy * f.ey[1]) / f.d]
}

export function toPixel(f: FaceFrame, u: number, v: number): Point {
  return [f.cx + (u * f.ex[0] + v * f.ey[0]) * f.d, f.cy + (u * f.ex[1] + v * f.ey[1]) * f.d]
}

export function faceRect(f: FaceFrame) {
  const corners = [-REACH_U, REACH_U].flatMap((u) =>
    [REACH_TOP * f.m, REACH_BOTTOM * f.m].map((v) => toPixel(f, u, v)),
  )
  const xs = corners.map((p) => p[0])
  const ys = corners.map((p) => p[1])
  return { x0: Math.min(...xs), y0: Math.min(...ys), x1: Math.max(...xs), y1: Math.max(...ys) }
}

export function scaleFrame(f: FaceFrame, s: number, ox = 0, oy = 0): FaceFrame {
  const p = ([x, y]: Point): Point => [(x - ox) * s, (y - oy) * s]
  const [cx, cy] = p([f.cx, f.cy])
  return { ...f, cx, cy, d: f.d * s, nose: p(f.nose), mouth: [p(f.mouth[0]), p(f.mouth[1])] }
}

export function smoothstep(a: number, b: number, x: number): number {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)))
  return t * t * (3 - 2 * t)
}

/** 1 ở giữa hình bầu dục, tắt dần về 0 ở `outer` lần bán kính. */
export function ellipse(u: number, v: number, cu: number, cv: number, ru: number, rv: number, inner = 0.7, outer = 1.15) {
  return 1 - smoothstep(inner, outer, Math.hypot((u - cu) / ru, (v - cv) / rv))
}

/* ── thon mặt ── */

const SLIM_MAX = 0.145

/**
 * Điểm (u, v) của ảnh ra lấy màu từ u' xa trục hơn một chút, nên hai bên hàm
 * thu vào. Mắt, mũi, miệng ở giữa và nền ở xa đều đứng yên.
 */
export function slimSource(u: number, v: number, m: number, amount: number): number {
  const down = smoothstep(0.25 * m, 0.95 * m, v) * (1 - smoothstep(1.55 * m, 2.15 * m, v))
  if (down === 0) return u
  const a = Math.abs(u)
  const across = smoothstep(0.35, 0.95, a) * (1 - smoothstep(1.25, 2.1, a))
  return u * (1 + SLIM_MAX * amount * down * across)
}
