import { describe, expect, it } from 'vitest'
import { NO_BEAUTY, type BeautyAmounts } from './amounts'
import { analyse, apply } from './core'
import { faceFrame, smoothstep } from './frame'
import { drawFace } from './synthetic-face'

/**
 * Mặt vẽ đeo kính gọng đen, đứng cạnh hoàng hôn: cả ảnh tối và ngả cam, nửa mặt
 * bên phải tối và đỏ hơn hẳn. Ảnh selfie thật kiểu này từng làm son lem ra má,
 * xóa mụn loang đen quanh gọng và sáng da ngả xám.
 */
const face = drawFace({ smile: false })
const { w, h, d, rgba, at } = face
const uv = (x: number, y: number) => [(x - at(0, 0)[0]) / d, (y - at(0, 0)[1]) / d]
const inFrame = (u: number, v: number) => {
  const a = Math.abs(u)
  return (a > 0.12 && a < 0.9 && v > -0.2 && v < -0.16) || (a > 0.86 && a < 0.98 && v > -0.2 && v < -0.08)
}
for (let y = 0; y < h; y++)
  for (let x = 0; x < w; x++) {
    const [u, v] = uv(x, y)
    const p = (y * w + x) * 4
    const shade = smoothstep(-0.5, 0.9, u)
    const light = [0.8 - 0.2 * shade, 0.66 - 0.26 * shade, 0.56 - 0.25 * shade]
    for (let c = 0; c < 3; c++) rgba[p + c] = inFrame(u, v) ? 16 : rgba[p + c] * light[c]
  }
const analysis = analyse(rgba, w, h, faceFrame(face.points)!)!
const run = (a: Partial<BeautyAmounts>) => apply(rgba, w, h, analysis, { ...NO_BEAUTY, ...a })

/** Trung bình ba màu trước và sau trong một vùng. */
function mean(out: Uint8ClampedArray, where: (u: number, v: number) => boolean) {
  const sum = [0, 0, 0, 0, 0, 0]
  let n = 0, worst = 0
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      const [u, v] = uv(x, y)
      if (!where(u, v)) continue
      n++
      const p = (y * w + x) * 4
      for (let c = 0; c < 3; c++) {
        sum[c] += rgba[p + c]; sum[c + 3] += out[p + c]
        worst = Math.max(worst, Math.abs(out[p + c] - rgba[p + c]))
      }
    }
  expect(n).toBeGreaterThan(50)
  return { before: sum.slice(0, 3).map((s) => s / n), after: sum.slice(3).map((s) => s / n), worst }
}
const lipZone = (u: number, v: number, k: number) => Math.hypot(u / 0.46, (v - 1.08) / 0.12) < k
const off = (m: ReturnType<typeof mean>) => Math.max(...m.after.map((v, c) => Math.abs(v - m.before[c])))

describe('ảnh thật: nắng chiều, nửa mặt tối, đeo kính', () => {
  it('son phủ cả hai nửa môi, không lem ra da bên tối', () => {
    const out = run({ lips: 100 })
    expect(off(mean(out, (u, v) => u < -0.1 && lipZone(u, v, 0.75)))).toBeGreaterThan(12)
    expect(off(mean(out, (u, v) => u > 0.1 && lipZone(u, v, 0.75)))).toBeGreaterThan(12)
    expect(off(mean(out, (u, v) => !lipZone(u, v, 1.35) && Math.hypot(u / 0.9, (v - 1.08) / 0.5) < 1))).toBeLessThan(1)
  })

  it('xóa mụn không loang màu gọng kính ra da', () => {
    const near = mean(run({ blemish: 100 }), (u, v) => Math.abs(u) > 0.85 && Math.abs(u) < 1.1 && v > -0.36 && v < 0.02 && !inFrame(u, v))
    expect(near.worst).toBeLessThan(20)
  })

  it('sáng da giữ sắc ấm của da, gọng kính vẫn đen', () => {
    const out = run({ bright: 100 })
    const { before, after } = mean(out, (u, v) => Math.abs(u) > 0.4 && Math.abs(u) < 0.7 && v > 0.55 && v < 0.85)
    expect(after[1] - before[1]).toBeGreaterThan(12)
    const warmth = (c: number[]) => (c[0] - c[2]) / c[1]
    expect(warmth(after) / warmth(before)).toBeGreaterThan(0.75)
    expect(off(mean(out, inFrame))).toBeLessThan(3)
  })
})
