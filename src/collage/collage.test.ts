import { describe, expect, it } from 'vitest'
import { cellRect, collageSize, sourceRect } from './draw'
import { layoutsFor, stripLayout } from './layouts'

describe('C1 khung ghép', () => {
  it.each([2, 3, 4, 5, 6, 7, 8, 9])('%i ảnh: nhiều khung, đủ ô, phủ kín, không chồng', (n) => {
    const all = layoutsFor(n)
    expect(all.length).toBeGreaterThanOrEqual(5)
    expect(new Set(all.map((l) => l.id)).size).toBe(all.length)
    for (const { cells } of all) {
      expect(cells).toHaveLength(n)
      expect(cells.reduce((a, c) => a + c.w * c.h, 0)).toBeCloseTo(1, 9)
      for (const a of cells)
        for (const b of cells) {
          if (a === b) continue
          const over = Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x) > 1e-9 && Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y) > 1e-9
          expect(over).toBe(false)
        }
    }
  })
  it('dải dọc giữ nguyên hình từng ảnh', () => {
    const { cells, ratio } = stripLayout([{ w: 100, h: 200 }, { w: 300, h: 150 }], 'down')
    const H = 1000 / ratio
    expect(1000 / (cells[0].h * H)).toBeCloseTo(0.5)
    expect(1000 / (cells[1].h * H)).toBeCloseTo(2)
  })
})
describe('C2 khoảng cách và phần ảnh', () => {
  it('khe giữa hai ô đúng bằng khoảng cách, viền ngoài riêng', () => {
    const s = { gap: 0.02, border: 0.05, round: 0, color: '#fff' }
    const [a, b] = layoutsFor(2)[0].cells.map((c) => cellRect(c, 1000, 1000, s))
    expect(b.x - (a.x + a.w)).toBeCloseTo(20)
    expect(a.x).toBeCloseTo(50)
    expect(b.x + b.w).toBeCloseTo(950)
  })
  it('luôn phủ kín ô và không lấy ra ngoài ảnh', () => {
    for (const fit of [{ zoom: 1, px: 0, py: 0 }, { zoom: 3, px: 5, py: -5 }, { zoom: 9, px: 1, py: 1 }]) {
      const r = sourceRect(400, 300, 200, 200, fit)
      expect(r.x).toBeGreaterThanOrEqual(0)
      expect(r.y).toBeGreaterThanOrEqual(0)
      expect(r.x + r.w).toBeLessThanOrEqual(400.001)
      expect(r.y + r.h).toBeLessThanOrEqual(300.001)
      expect(r.w / r.h).toBeCloseTo(1)
    }
  })
  it('cỡ ảnh ra vừa sức điện thoại', () => {
    for (const ratio of [1, 0.5625, 1.78, 0.1, 12]) {
      const { w, h } = collageSize(ratio)
      expect(w * h).toBeLessThanOrEqual(15.1e6)
      expect(Math.abs(w / h / ratio - 1)).toBeLessThan(0.01)
    }
  })
})
