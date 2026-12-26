import { describe, expect, it } from 'vitest'
import { clipTime, locate, newProject, outputSize, splitAt, totalTime, transitionAt, type Clip } from './types'

const clip = (id: string, over: Partial<Clip> = {}): Clip => ({
  id, name: id, url: id, duration: 10, width: 1920, height: 1080, from: 0, to: 10, speed: 1, volume: 1, turn: 0, flip: false, enter: 'cut', ...over,
})
const two = [clip('a', { from: 2, to: 6 }), clip('b', { speed: 2, enter: 'black' })]

describe('D1, D2 dải thời gian', () => {
  it('thời lượng tính theo phần giữ lại và tốc độ', () => {
    expect(two.map(clipTime)).toEqual([4, 5])
    expect(totalTime(two)).toBe(9)
  })
  it('tìm đúng đoạn và đúng giây của file gốc', () => {
    expect(locate(two, 1)).toMatchObject({ index: 0, at: 3 })
    expect(locate(two, 5)).toMatchObject({ index: 1, at: 2, local: 1, start: 4 })
    expect(locate(two, 99)).toMatchObject({ index: 1, at: 10 })
    expect(locate([], 0)).toBeNull()
  })
  it('tách đoạn không làm đổi tổng thời lượng, sát mép thì không tách', () => {
    const cut = splitAt(two, 5)!
    expect(cut).toHaveLength(3)
    expect(totalTime(cut)).toBeCloseTo(9)
    expect(cut[1].to).toBe(cut[2].from)
    expect(cut[2].enter).toBe('cut')
    expect(splitAt(two, 0.01)).toBeNull()
  })
  it('chuyển cảnh chỉ ở quanh chỗ nối', () => {
    expect(transitionAt(two, locate(two, 3.99)!)).toMatchObject({ kind: 'black', side: -1 })
    expect(transitionAt(two, locate(two, 4.01)!)!.k).toBeGreaterThan(0.9)
    expect(transitionAt(two, locate(two, 2)!)).toBeNull()
    expect(transitionAt(two, locate(two, 0)!)).toBeNull()
    expect(transitionAt(two, locate(two, 9)!)).toBeNull()
  })
  it('cỡ file ra luôn chẵn và đúng tỉ lệ', () => {
    const p = { ...newProject(), clips: [clip('a', { turn: 1 })] }
    expect(outputSize(p, 1080)).toEqual({ w: 1080, h: 1920 })
    expect(outputSize({ ...p, ratio: 4 / 5 }, 720)).toEqual({ w: 720, h: 900 })
    for (const ratio of [1.7777, 0.777]) for (const v of Object.values(outputSize({ ...p, ratio }, 719))) expect(v % 2).toBe(0)
  })
})
