import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { expectedSeconds, rememberSpeed, remainingSeconds } from './model-speed'

const stored = new Map<string, string>()
beforeEach(() => {
  Object.assign(globalThis, { localStorage: { getItem: (k: string) => stored.get(k) ?? null, setItem: (k: string, v: string) => void stored.set(k, v) } })
})
afterEach(() => {
  stored.clear()
  delete (globalThis as { localStorage?: unknown }).localStorage
})

describe('tốc độ đo trên máy', () => {
  it('chưa chạy lần nào thì không đoán', () => {
    expect(expectedSeconds('denoise', 12)).toBeNull()
  })

  it('tính theo cỡ ảnh, và tách riêng từng loại AI', () => {
    rememberSpeed('denoise', 30, 3)
    expect(expectedSeconds('denoise', 12)).toBe(120)
    expect(expectedSeconds('upscale-webgpu', 12)).toBeNull()
  })

  it('bỏ qua số đo vô nghĩa', () => {
    rememberSpeed('denoise', 5, 0)
    rememberSpeed('denoise', 0, 3)
    expect(expectedSeconds('denoise', 12)).toBeNull()
  })

  it('không có chỗ lưu thì vẫn chạy', () => {
    delete (globalThis as { localStorage?: unknown }).localStorage
    expect(() => rememberSpeed('denoise', 5, 1)).not.toThrow()
    expect(expectedSeconds('denoise', 1)).toBeNull()
  })

  it('thời gian còn lại: đi 20% hết 10 giây thì 60% còn lại hết 30 giây', () => {
    expect(remainingSeconds({ at: 0, fraction: 0.2 }, { at: 10_000, fraction: 0.4 })).toBeCloseTo(30)
    expect(remainingSeconds({ at: 0, fraction: 0.2 }, { at: 0, fraction: 0.2 })).toBeNull()
    expect(remainingSeconds({ at: 0, fraction: 0.2 }, { at: 9, fraction: 1 })).toBeNull()
  })
})
