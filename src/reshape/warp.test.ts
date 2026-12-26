import { describe, expect, it } from 'vitest'
import { cleanReshape, hasReshape, NO_RESHAPE, reshapeReach, stretchSource, warpMap, type ReshapeState } from './warp'

const at = (r: ReshapeState, u: number, v: number, o: 1 | 6 = 1, w = 300, h = 400) => {
  const m = warpMap(r, o, w, h)!
  const i = Math.floor(v * m.height) * m.width + Math.floor(u * m.width)
  return [m.data[i * 2], m.data[i * 2 + 1]]
}
const stroke = (mode: 'push' | 'pinch' | 'bloat' | 'restore', points: number[], strength = 100) => ({ mode, points, size: 0.15, strength })

describe('A1 cọ nắn dáng', () => {
  it('không có gì thì không tạo bản đồ', () => {
    expect(warpMap(NO_RESHAPE, 1, 300, 400)).toBeNull()
    expect(hasReshape({ strokes: [], stretch: { axis: 'y', head: 0.5, feet: 1, amount: 0 } })).toBe(false)
  })
  it('đẩy sang phải: chỗ dưới cọ lấy màu từ bên trái, ngoài cọ đứng yên', () => {
    const r = { strokes: [stroke('push', [0.5, 0.5, 0.56, 0.5])], stretch: null }
    const [du, dv] = at(r, 0.55, 0.5)
    expect(du).toBeLessThan(-0.03)
    expect(Math.abs(dv)).toBeLessThan(0.002)
    expect(at(r, 0.15, 0.5)).toEqual([0, 0])
    expect(at(r, 0.5, 0.85)).toEqual([0, 0])
  })
  it('thu nhỏ lấy từ xa tâm hơn, phóng to thì ngược lại', () => {
    expect(at({ strokes: [stroke('pinch', [0.5, 0.5])], stretch: null }, 0.56, 0.5)[0]).toBeGreaterThan(0.001)
    expect(at({ strokes: [stroke('bloat', [0.5, 0.5])], stretch: null }, 0.56, 0.5)[0]).toBeLessThan(-0.001)
  })
  it('trả lại nhiều lần thì về gốc', () => {
    const back = Array.from({ length: 6 }, () => stroke('restore', [0.45, 0.5, 0.65, 0.5]))
    const r = { strokes: [stroke('push', [0.5, 0.5, 0.56, 0.5]), ...back], stretch: null }
    expect(Math.abs(at(r, 0.55, 0.5)[0])).toBeLessThan(0.0005)
  })
  it('tính nối tiếp cho kết quả như tính một lượt', () => {
    const all = [stroke('push', [0.4, 0.4, 0.5, 0.45]), stroke('pinch', [0.5, 0.5]), stroke('push', [0.6, 0.6, 0.5, 0.5])]
    for (let n = 1; n <= 3; n++) warpMap({ strokes: all.slice(0, n), stretch: null }, 1, 300, 400)
    const step = warpMap({ strokes: all, stretch: null }, 1, 300, 400)!.data
    warpMap({ strokes: [stroke('bloat', [0.1, 0.1])], stretch: null }, 1, 200, 200)
    expect(warpMap({ strokes: all.slice(), stretch: null }, 1, 300, 400)!.data).toEqual(step)
  })
})

describe('A2 kéo chân', () => {
  const r: ReshapeState = { strokes: [], stretch: { axis: 'y', head: 0.5, feet: 0.9, amount: 100 } }
  it('gót đứng yên, chân dài thêm 30%, phần trên dời lên nguyên khối', () => {
    expect(stretchSource(1, 1.3)).toBe(1)
    expect(stretchSource(1 - 1.3, 1.3)).toBeCloseTo(0)
    expect(stretchSource(-0.5, 1.3)).toBeCloseTo(-0.2)
    expect(at(r, 0.5, 0.95)[1]).toBeCloseTo(0)
    expect(at(r, 0.5, 0.1)[1]).toBeCloseTo(0.12, 2)
    expect(at(r, 0.5, 0.25)[1]).toBeCloseTo(0.12, 2)
  })
  it('ảnh lưu nằm ngang: dịch theo trục của ảnh lưu', () => {
    const [du, dv] = at(r, 0.1, 0.5, 6)
    expect(Math.abs(du)).toBeCloseTo(0.12, 2)
    expect(dv).toBeCloseTo(0)
  })
})

it('chừa chỗ khi làm nét và lọc dữ liệu hỏng', () => {
  expect(reshapeReach(NO_RESHAPE)).toBe(0)
  expect(reshapeReach({ strokes: [], stretch: { axis: 'y', head: 0.5, feet: 0.9, amount: 100 } })).toBe(0.2)
  expect(cleanReshape(undefined)).toEqual(NO_RESHAPE)
  expect(cleanReshape({ strokes: [{ mode: 'x' }, { mode: 'push', points: [NaN, 1] }] as never }).strokes).toEqual([])
})
