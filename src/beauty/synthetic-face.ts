import { smoothstep } from './frame'
import type { Point } from './faces'

/**
 * Mặt người vẽ bằng công thức, chỉ dùng để kiểm thử: biết chính xác chỗ nào là
 * mụn, quầng thâm, răng, nền, nên đo được từng tác dụng mà không cần ảnh ai cả.
 */
export interface Synthetic {
  rgba: Uint8ClampedArray
  w: number
  h: number
  points: Point[]
  d: number
  /** Tâm các nốt mụn và bán kính, pixel. */
  spots: { x: number; y: number; r: number }[]
  at: (u: number, v: number) => Point
}

type Rgb = [number, number, number]
export const LIGHT_SKIN: Rgb = [226, 184, 160]
export const DARK_SKIN: Rgb = [112, 74, 54]

const mix = (a: Rgb, b: Rgb, t: number): Rgb => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t]
const scale = (a: Rgb, k: number): Rgb => [a[0] * k, a[1] * k, a[2] * k]

/** Nhiễu mượt lặp lại được: nội suy giữa các giá trị băm trên lưới. */
function noise(x: number, y: number, seed: number): number {
  const hash = (i: number, j: number) => {
    let n = Math.imul(i, 374761393) ^ Math.imul(j, 668265263) ^ Math.imul(seed, 1274126177)
    n = Math.imul(n ^ (n >>> 13), 1274126177)
    return ((n ^ (n >>> 16)) >>> 0) / 4294967295
  }
  const i = Math.floor(x), j = Math.floor(y)
  const s = smoothstep(0, 1, x - i), t = smoothstep(0, 1, y - j)
  return (hash(i, j) * (1 - s) + hash(i + 1, j) * s) * (1 - t) + (hash(i, j + 1) * (1 - s) + hash(i + 1, j + 1) * s) * t - 0.5
}

export function drawFace(opts: { w?: number; h?: number; d?: number; skin?: Rgb; smile?: boolean; blotch?: number; flaws?: boolean } = {}): Synthetic {
  const { w = 700, h = 800, d = 150, skin = LIGHT_SKIN, smile = true, blotch = 14, flaws = true } = opts
  const cx = w / 2
  const cy = h * 0.42
  const at = (u: number, v: number): Point => [cx + u * d, cy + v * d]
  const rgba = new Uint8ClampedArray(w * h * 4)
  const lip = mix(scale(skin, 0.8), [170, 40, 50], 0.55)
  const spotsUv = flaws ? [[-0.72, 0.62, 0.035], [0.62, 0.78, 0.04], [0.12, -0.55, 0.035], [-0.35, 1.45, 0.03]] : []
  const inside = (u: number, v: number, cu: number, cv: number, ru: number, rv: number, e = 0.06) =>
    1 - smoothstep(1 - e, 1 + e, Math.hypot((u - cu) / ru, (v - cv) / rv))

  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      const u = (x - cx) / d
      const v = (y - cy) / d
      const a = Math.abs(u)
      let c: Rgb = mix([92, 122, 138], [120, 150, 160], y / h)
      c = mix(c, [38, 27, 22], inside(u, v, 0, -0.1, 1.42, 1.5))
      c = mix(c, scale(skin, 0.78), inside(u, v, 0, 1.9, 0.62, 0.7) * (v > 1 ? 1 : 0))
      // Khuôn mặt thu hẹp dần về cằm.
      const half = 1.2 - 0.42 * smoothstep(0.5, 1.75, v)
      const face = 1 - smoothstep(0.97, 1.03, Math.hypot(u / half, (v - 0.35) / 1.42))
      if (face > 0) {
        let s = scale(skin, 1.03 - 0.16 * (u / 1.2) ** 2 - 0.05 * v)
        s = scale(s, 1 + (blotch / 100) * noise(u * 9, v * 9, 1))
        s = scale(s, 1 + 0.09 * noise(x / 2.2, y / 2.2, 2))
        s = scale(s, 1 - 0.1 * inside(u, v, 0.13, 0.35, 0.06, 0.4, 0.8))
        if (flaws) s = mix(s, scale(mix(skin, [90, 80, 110], 0.25), 0.8), 0.75 * inside(a, v, 0.5, 0.3, 0.32, 0.11, 0.5))
        for (const [su, sv, r] of spotsUv) s = mix(s, mix(scale(skin, 0.72), [190, 50, 45], 0.35), inside(u, v, su, sv, r, r, 0.35))
        s = mix(s, scale(skin, 0.4), inside(a, v, 0.13, 0.67, 0.055, 0.035, 0.3))
        // Lông mày, mắt.
        s = mix(s, [48, 34, 28], inside(a, v + 0.12 * (a - 0.5), 0.53, -0.36, 0.31, 0.055, 0.3))
        const eye = inside(a, v, 0.5, 0, 0.23, 0.1)
        s = mix(s, [40, 28, 24], inside(a, v, 0.5, -0.012, 0.26, 0.125))
        s = mix(s, [236, 232, 228], eye)
        s = mix(s, [70, 44, 28], eye * inside(a, v, 0.5, 0, 0.1, 0.1))
        s = mix(s, [12, 10, 10], eye * inside(a, v, 0.5, 0, 0.045, 0.045))
        s = mix(s, lip, inside(u, v, 0, 1.08, 0.46, smile ? 0.19 : 0.12))
        if (smile) {
          const open = inside(u, v, 0, 1.08, 0.37, 0.1)
          s = mix(s, [60, 20, 22], open)
          s = mix(s, scale([232, 212, 158], 1 - 0.12 * (Math.abs(((u * 9) % 1 + 1) % 1 - 0.5) > 0.46 ? 1 : 0)), open * inside(u, v, 0, 1.06, 0.35, 0.09))
        } else s = mix(s, scale(lip, 0.5), inside(u, v, 0, 1.08, 0.42, 0.012, 0.5))
        c = mix(c, s, face)
      }
      const p = (y * w + x) * 4
      rgba[p] = c[0]; rgba[p + 1] = c[1]; rgba[p + 2] = c[2]; rgba[p + 3] = 255
    }
  return {
    rgba, w, h, d, at,
    points: [at(-0.5, 0), at(0.5, 0), at(0, 0.55), at(-0.42, 1.08), at(0.42, 1.08)],
    spots: spotsUv.map(([u, v, r]) => ({ x: at(u, v)[0], y: at(u, v)[1], r: r * d })),
  }
}
