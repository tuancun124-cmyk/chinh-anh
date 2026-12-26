import { describe, expect, it } from 'vitest'
import { analyse, apply, hasBeauty, NO_BEAUTY, type Analysis, type BeautyAmounts } from './core'
import { boxBlur } from './blur'
import { faceFrame, slimSource } from './frame'
import { DARK_SKIN, drawFace, LIGHT_SKIN, type Synthetic } from './synthetic-face'

const analysed = new WeakMap<Synthetic, Analysis>()
const run = (s: Synthetic, amounts: Partial<BeautyAmounts>) => {
  if (!analysed.has(s)) analysed.set(s, analyse(s.rgba, s.w, s.h, faceFrame(s.points)!)!)
  return apply(s.rgba, s.w, s.h, analysed.get(s)!, { ...NO_BEAUTY, ...amounts })
}

function disc(s: Synthetic, px: ArrayLike<number>, x: number, y: number, r: number) {
  const sum = [0, 0, 0]
  let n = 0
  for (let j = Math.ceil(y - r); j <= y + r; j++)
    for (let i = Math.ceil(x - r); i <= x + r; i++) {
      if (Math.hypot(i - x, j - y) > r) continue
      for (let c = 0; c < 3; c++) sum[c] += px[(j * s.w + i) * 4 + c]
      n++
    }
  return sum.map((v) => v / n)
}
const Y = (c: number[]) => 0.299 * c[0] + 0.587 * c[1] + 0.114 * c[2]
const uv = (s: Synthetic, px: ArrayLike<number>, u: number, v: number, r: number) => disc(s, px, ...s.at(u, v), r * s.d)

/** Đổi trung bình tuyệt đối mỗi kênh trong hình bầu dục. */
function change(s: Synthetic, out: ArrayLike<number>, u: number, v: number, ru: number, rv: number) {
  let sum = 0
  let n = 0
  for (let y = 0; y < s.h; y++)
    for (let x = 0; x < s.w; x++) {
      const [ox, oy] = s.at(u, v)
      if (Math.hypot((x - ox) / (ru * s.d), (y - oy) / (rv * s.d)) > 1) continue
      for (let c = 0; c < 3; c++) sum += Math.abs(out[(y * s.w + x) * 4 + c] - s.rgba[(y * s.w + x) * 4 + c])
      n += 3
    }
  return sum / n
}

/** Độ lệch chuẩn trên má của phần loang lổ (cỡ vừa) và phần hạt mịn. */
function bands(s: Synthetic, px: ArrayLike<number>) {
  const g = Float32Array.from({ length: s.w * s.h }, (_, i) => px[i * 4 + 1])
  const fineBase = boxBlur(g, s.w, s.h, 0.02 * s.d)
  const wide = boxBlur(g, s.w, s.h, 0.12 * s.d)
  const dev = (f: (i: number) => number) => {
    const vals: number[] = []
    const [cx, cy] = s.at(0.6, 0.62)
    for (let y = Math.round(cy - 0.16 * s.d); y < cy + 0.1 * s.d; y++)
      for (let x = Math.round(cx - 0.16 * s.d); x < cx + 0.16 * s.d; x++) vals.push(f(y * s.w + x))
    const mean = vals.reduce((a, b) => a + b, 0) / vals.length
    return Math.sqrt(vals.reduce((a, b) => a + (b - mean) ** 2, 0) / vals.length)
  }
  return { blotch: dev((i) => fineBase[i] - wide[i]), fine: dev((i) => g[i] - fineBase[i]) }
}

const light = drawFace()
const dark = drawFace({ skin: [...DARK_SKIN] })

describe('T4: mọi thanh bằng 0', () => {
  it('không đổi byte nào', () => {
    expect(hasBeauty(NO_BEAUTY)).toBe(false)
    expect(Buffer.compare(Buffer.from(run(light, {}).buffer), Buffer.from(light.rgba.buffer))).toBe(0)
  })
})

describe.each([['da sáng', LIGHT_SKIN], ['da tối', DARK_SKIN]] as const)('T5, T6, T12: mịn da trên %s', (_, skin) => {
  const s = drawFace({ skin: [...skin], flaws: false })
  const out = run(s, { smooth: 100 })
  it('bớt ít nhất nửa loang lổ, giữ ít nhất nửa hạt mịn', () => {
    const a = bands(s, s.rgba)
    const b = bands(s, out)
    expect(b.blotch / a.blotch).toBeLessThan(0.5)
    expect(b.fine / a.fine).toBeGreaterThan(0.5)
  })
  it('không đụng mắt, lông mày, tóc, nền', () => {
    expect(change(s, out, 0.5, 0, 0.23, 0.1)).toBeLessThan(2)
    expect(change(s, out, -0.53, -0.36, 0.28, 0.05)).toBeLessThan(2)
    expect(change(s, out, 0, -1.4, 0.5, 0.12)).toBeLessThan(2)
    expect(change(s, out, -1.9, 0.3, 0.3, 1)).toBe(0)
  })
})

describe('T7: mụn', () => {
  it.each([['da sáng', LIGHT_SKIN], ['da tối', DARK_SKIN]] as const)('mờ ít nhất 60%% trên %s', (_, skin) => {
    const s = skin === DARK_SKIN ? dark : light
    const out = run(s, { blemish: 100 })
    const contrast = (px: ArrayLike<number>, p: (typeof s.spots)[number]) => {
      const inner = disc(s, px, p.x, p.y, p.r * 0.7)
      const ring = [0, 1, 2, 3, 4, 5].map((k) => disc(s, px, p.x + Math.cos(k) * p.r * 2.6, p.y + Math.sin(k) * p.r * 2.6, p.r * 0.6))
      return Math.max(...[0, 1, 2].map((c) => Math.abs(inner[c] - ring.reduce((a, r) => a + r[c], 0) / 6)))
    }
    for (const p of s.spots) expect(contrast(out, p) / contrast(s.rgba, p)).toBeLessThan(0.4)
  })
})

it('T6: xóa mụn không ăn vào lông mày', () => {
  const out = run(light, { blemish: 100 })
  expect(change(light, out, -0.53, -0.36, 0.32, 0.07)).toBeLessThan(2)
  expect(change(light, out, 0.53, -0.36, 0.32, 0.07)).toBeLessThan(2)
})

describe('T8: quầng thâm', () => {
  it.each([['da sáng', LIGHT_SKIN], ['da tối', DARK_SKIN]] as const)('bớt 40–90%% trên %s, không sáng hơn má', (_, skin) => {
    const s = skin === DARK_SKIN ? dark : light
    const out = run(s, { circles: 100 })
    for (const side of [-1, 1]) {
      const gap = (px: ArrayLike<number>) => Y(uv(s, px, side * 0.52, 0.7, 0.1)) - Y(uv(s, px, side * 0.5, 0.31, 0.06))
      const left = gap(out) / gap(s.rgba)
      expect(left).toBeGreaterThan(0.1)
      expect(left).toBeLessThan(0.6)
      expect(change(s, out, side * 0.5, 0, 0.23, 0.1)).toBeLessThan(2)
    }
  })
})

describe('T9: trắng răng', () => {
  const yellow = (c: number[]) => (c[0] + c[1]) / 2 - c[2]
  it.each([['da sáng', LIGHT_SKIN], ['da tối', DARK_SKIN]] as const)('răng bớt vàng, môi giữ nguyên trên %s', (_, skin) => {
    const s = skin === DARK_SKIN ? dark : light
    const out = run(s, { teeth: 100 })
    expect(yellow(uv(s, out, 0, 1.06, 0.05)) / yellow(uv(s, s.rgba, 0, 1.06, 0.05))).toBeLessThan(0.6)
    expect(change(s, out, 0, 1.235, 0.2, 0.025)).toBeLessThan(3)
  })
  it('miệng ngậm thì môi không đổi', () => {
    const s = drawFace({ smile: false })
    expect(change(s, run(s, { teeth: 100 }), 0, 1.08, 0.44, 0.11)).toBeLessThan(3)
  })
})

describe('T10: thon mặt', () => {
  const s = drawFace({ flaws: false })
  const out = run(s, { slim: 100 })
  /** Bề ngang mặt ở độ cao v: chỗ da gặp nền, tính từ ngoài vào. */
  const width = (px: ArrayLike<number>, v: number) => {
    const y = Math.round(s.at(0, v)[1])
    const isSkin = (x: number) => px[(y * s.w + x) * 4] > 150
    let a = 0
    let b = s.w - 1
    while (!isSkin(a)) a++
    while (!isSkin(b)) b--
    return b - a
  }
  it('hàm hẹp lại 5–12%', () => {
    const cut = 1 - width(out, 1.3) / width(s.rgba, 1.3)
    expect(cut).toBeGreaterThan(0.05)
    expect(cut).toBeLessThan(0.12)
  })
  it('mắt đứng yên, mép mảng không đổi', () => {
    expect(change(s, out, 0.5, 0, 0.25, 0.12)).toBe(0)
    const m = faceFrame(s.points)!.m
    for (const v of [-1.3 * m, 0, 2.2 * m]) expect(slimSource(0.9, v, m, 1)).toBeCloseTo(0.9, 6)
    for (let v = 0; v < 2.2; v += 0.1) expect(slimSource(2.15, v * m, m, 1)).toBe(2.15)
  })
  it('không gập ảnh: điểm nguồn luôn tiến khi điểm đích tiến', () => {
    for (let v = 0; v < 3; v += 0.05)
      for (let u = -2.2; u < 2.2; u += 0.01) expect(slimSource(u + 0.01, v, 1.1, 1) - slimSource(u, v, 1.1, 1)).toBeGreaterThan(0.004)
  })
})

describe('T11: tăng dần', () => {
  it.each(['smooth', 'blemish', 'circles', 'teeth', 'slim'] as const)('%s', (key) => {
    const total = (px: Uint8ClampedArray) => {
      let sum = 0
      for (let i = 0; i < px.length; i++) sum += Math.abs(px[i] - light.rgba[i])
      return sum
    }
    const steps = [0, 25, 50, 75, 100].map((v) => total(run(light, { [key]: v })))
    expect(steps[0]).toBe(0)
    for (let i = 1; i < steps.length; i++) expect(steps[i]).toBeGreaterThan(steps[i - 1])
  })
})

it('mặt nằm ngang (ảnh có cờ xoay) cho cùng kết quả', () => {
  const s = light
  const turn = (px: ArrayLike<number>) => {
    const out = new Uint8ClampedArray(px.length)
    for (let y = 0; y < s.h; y++)
      for (let x = 0; x < s.w; x++) for (let c = 0; c < 4; c++) out[(x * s.h + (s.h - 1 - y)) * 4 + c] = px[(y * s.w + x) * 4 + c]
    return out
  }
  const points = s.points.map(([x, y]) => [s.h - 1 - y, x] as [number, number])
  const all = { ...NO_BEAUTY, smooth: 80, blemish: 80, circles: 80, teeth: 80, slim: 80 }
  const turned = turn(s.rgba)
  const a = apply(turned, s.h, s.w, analyse(turned, s.h, s.w, faceFrame(points)!)!, all)
  const b = turn(run(s, all))
  let sum = 0
  for (let i = 0; i < a.length; i++) sum += Math.abs(a[i] - b[i])
  expect(sum / a.length).toBeLessThan(0.3)
})
