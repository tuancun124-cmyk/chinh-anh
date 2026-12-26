import { describe, expect, it } from 'vitest'
import { cleanBeauty, hasBeauty, NO_BEAUTY, type BeautyAmounts } from './amounts'
import { analyse, apply } from './core'
import { faceFrame, toFace } from './frame'
import { faceShape, shapeSource } from './shape'
import { DARK_SKIN, drawFace, LIGHT_SKIN } from './synthetic-face'

const s = drawFace({ flaws: false })
const frame = faceFrame(s.points)!
const shape = faceShape(frame)
const full = (a: Partial<BeautyAmounts>) => ({ ...NO_BEAUTY, ...a })
const from = (u: number, v: number, a: Partial<BeautyAmounts>) => shapeSource(u, v, shape, full(a))

describe('A4 nét mặt', () => {
  it('mắt to: lấy từ gần tâm mắt hơn, tâm mắt đứng yên', () => {
    expect(from(0.5, 0, { eyes: 100 })).toEqual([0.5, 0])
    expect(from(0.65, 0, { eyes: 100 })[0]).toBeLessThan(0.63)
    expect(from(0.5, 0.45, { eyes: 100 })).toEqual([0.5, 0.45])
  })
  it('mũi thon: cánh mũi lấy từ xa hơn, mắt và miệng đứng yên', () => {
    const v = shape.nose[1]
    expect(from(shape.nose[0] + 0.2, v, { nose: 100 })[0]).toBeGreaterThan(shape.nose[0] + 0.23)
    expect(from(0.5, 0, { nose: 100 })).toEqual([0.5, 0])
    expect(from(shape.mouth[0] + 0.2, shape.mouth[1], { nose: 100 })[0]).toBeCloseTo(shape.mouth[0] + 0.2, 2)
  })
  it('cằm dài ra hoặc ngắn lại, miệng to hoặc nhỏ', () => {
    const v = 1.7 * shape.m
    expect(from(0, v, { chin: 100 })[1]).toBeLessThan(v - 0.05)
    expect(from(0, v, { chin: -100 })[1]).toBeGreaterThan(v + 0.05)
    const u = shape.mouth[0] + shape.mouthW * 0.45
    expect(from(u, shape.mouth[1], { mouth: 100 })[0]).toBeLessThan(u - 0.02)
    expect(from(u, shape.mouth[1], { mouth: -100 })[0]).toBeGreaterThan(u + 0.02)
  })
  it('không gập ảnh và tắt hẳn ở mép mảng', () => {
    const all = { slim: 100, eyes: 100, nose: 100, chin: 100, mouth: 100 }
    for (const sign of [1, -1]) {
      const a = { ...all, chin: 100 * sign, mouth: 100 * sign }
      for (let v = -1.3 * shape.m; v < 2.2 * shape.m; v += 0.02)
        for (let u = -2.15; u < 2.15; u += 0.02) {
          expect(from(u + 0.02, v, a)[0]).toBeGreaterThan(from(u, v, a)[0])
          expect(from(u, v + 0.02, a)[1]).toBeGreaterThan(from(u, v, a)[1])
        }
      for (let v = -1.35; v < 2.25; v += 0.05) expect(from(2.19, v * shape.m, a)[0]).toBeCloseTo(2.19, 3)
      for (let u = -2; u < 2; u += 0.1) expect(from(u, 2.24 * shape.m, a)[1]).toBeCloseTo(2.24 * shape.m, 3)
    }
  })
})

describe.each([['da sáng', LIGHT_SKIN], ['da tối', DARK_SKIN]] as const)('A5 trang điểm, %s', (_, skin) => {
  const face = drawFace({ flaws: false, skin: [...skin] })
  const f = faceFrame(face.points)!
  const a = analyse(face.rgba, face.w, face.h, f)!
  const run = (b: Partial<BeautyAmounts>) => apply(face.rgba, face.w, face.h, a, full(b))
  const mean = (px: Uint8ClampedArray, u: number, v: number, r = 0.04) => {
    const [cx, cy] = face.at(u, v)
    const sum = [0, 0, 0]
    let n = 0
    for (let y = Math.ceil(cy - r * face.d); y <= cy + r * face.d; y++)
      for (let x = Math.ceil(cx - r * face.d); x <= cx + r * face.d; x++, n++) for (let c = 0; c < 3; c++) sum[c] += px[(y * face.w + x) * 4 + c]
    return sum.map((v) => v / n)
  }
  const moved = (px: Uint8ClampedArray, u: number, v: number) => Math.max(...mean(px, u, v).map((c, i) => Math.abs(c - mean(face.rgba, u, v)[i])))
  const [mu, mv] = [faceShape(f).mouth[0], faceShape(f).mouth[1]]
  /** Môi dưới của mặt vẽ: tìm dòng đỏ nhất dưới miệng. */
  let lipV = mv
  let best = -1
  for (let v = mv; v < mv + 0.4; v += 0.01) {
    const c = mean(face.rgba, mu, v, 0.01)
    const red = (c[0] - c[1]) / (c[0] + c[1])
    if (red > best && c[0] > 60) { best = red; lipV = v }
  }

  it('son đổi màu môi theo màu đã chọn, không lem ra má và tóc', () => {
    const wine = run({ lips: 100, lipColor: 6 })
    const coral = run({ lips: 100, lipColor: 4 })
    expect(moved(wine, mu, lipV)).toBeGreaterThan(8)
    expect(mean(coral, mu, lipV)[0]).toBeGreaterThan(mean(wine, mu, lipV)[0] + 20)
    expect(moved(wine, 0.7, 0.7)).toBeLessThan(2)
    expect(moved(wine, 0, -1.3)).toBeLessThan(1)
  })
  it('má hồng nằm trên má, không lên mắt và nền', () => {
    const out = run({ blush: 100 })
    expect(moved(out, 0.72, 0.62 * f.m)).toBeGreaterThan(8)
    expect(moved(out, 0.5, 0)).toBeLessThan(2)
    expect(moved(out, 2, 0)).toBeLessThan(1)
  })
  it('tạo khối: sống mũi sáng lên, bên má tối đi', () => {
    const out = run({ contour: 100 })
    const luma = (c: number[]) => 0.299 * c[0] + 0.587 * c[1] + 0.114 * c[2]
    expect(luma(mean(out, 0, 0.25 * f.m))).toBeGreaterThan(luma(mean(face.rgba, 0, 0.25 * f.m)) + 3)
    expect(luma(mean(out, 0.95, 0.75 * f.m))).toBeLessThan(luma(mean(face.rgba, 0.95, 0.75 * f.m)) - 3)
  })
  it('sáng da: da sáng lên, tóc và nền giữ nguyên', () => {
    const out = run({ bright: 100 })
    expect(mean(out, 0.6, 0.7)[1]).toBeGreaterThan(mean(face.rgba, 0.6, 0.7)[1] + 12)
    expect(moved(out, 0, -1.4)).toBeLessThan(2)
    expect(moved(out, 2, 0.5)).toBeLessThan(2)
  })
  it('sáng mắt chỉ đổi trong mắt', () => {
    const out = run({ sparkle: 100 })
    expect(moved(out, 0.68, 0)).toBeGreaterThan(2)
    expect(moved(out, 0.5, 0.35)).toBeLessThan(1)
  })
})

it('lọc số hỏng, màu son một mình không tính là đã chỉnh', () => {
  expect(cleanBeauty({ chin: -400, eyes: -5, lipColor: 99.4, smooth: NaN })).toEqual(full({ chin: -100, lipColor: 7 }))
  expect(hasBeauty(full({ lipColor: 3 }))).toBe(false)
  expect(toFace(frame, ...s.points[1])[0]).toBeCloseTo(0.5)
})
