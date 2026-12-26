import type { BeautyAmounts } from './amounts'
import { slimSource, smoothstep, toFace, type FaceFrame } from './frame'
import type { Point } from './faces'

/**
 * Nắn nét mặt: hàm, mắt, mũi, cằm, miệng. Mỗi mục trả lời "điểm (u, v) của ảnh
 * ra lấy màu từ đâu", và tắt hẳn trước mép mảng ảnh quanh mặt.
 */

const bump = (r: number) => (r >= 1 ? 0 : (1 - r * r) ** 2)

export interface FaceShape {
  m: number
  nose: Point
  mouth: Point
  mouthW: number
}

export function faceShape(f: FaceFrame): FaceShape {
  const [a, b] = f.mouth
  return {
    m: f.m,
    nose: toFace(f, f.nose[0], f.nose[1]),
    mouth: toFace(f, (a[0] + b[0]) / 2, (a[1] + b[1]) / 2),
    mouthW: Math.hypot(b[0] - a[0], b[1] - a[1]) / f.d,
  }
}

export const hasShape = (a: BeautyAmounts) => a.slim > 0 || a.eyes > 0 || a.nose > 0 || a.chin !== 0 || a.mouth !== 0

export function shapeSource(u: number, v: number, s: FaceShape, a: BeautyAmounts): Point {
  let x = u
  let y = v
  if (a.eyes > 0)
    for (const side of [-0.5, 0.5]) {
      const w = bump(Math.hypot((u - side) / 0.44, v / 0.4))
      const k = 0.24 * (a.eyes / 100) * w
      x -= (u - side) * k
      y -= v * k
    }
  if (a.nose > 0) {
    const du = u - s.nose[0]
    const w = bump(Math.abs(du) / 0.5) * smoothstep(0.1, 0.8 * s.nose[1], v) * (1 - smoothstep(s.nose[1] + 0.12, s.nose[1] + 0.34, v))
    x += du * 0.3 * (a.nose / 100) * w
  }
  if (a.mouth !== 0) {
    const du = u - s.mouth[0]
    const dv = v - s.mouth[1]
    const k = 0.24 * (a.mouth / 100) * bump(Math.hypot(du / (s.mouthW * 1.05), dv / (s.mouthW * 0.75)))
    x -= du * k
    y -= dv * k
  }
  if (a.chin !== 0) {
    // Cằm nằm quanh 1,7 m. Dưới miệng bắt đầu dời, qua cằm thì tắt dần trên cổ.
    const w = smoothstep(1.2 * s.m, 1.68 * s.m, v) * (1 - smoothstep(1.72 * s.m, 2.2 * s.m, v)) * (1 - smoothstep(0.45, 1.25, Math.abs(u)))
    y -= 0.1 * s.m * (a.chin / 100) * w
  }
  if (a.slim > 0) x += slimSource(u, v, s.m, a.slim / 100) - u
  return [x, y]
}
