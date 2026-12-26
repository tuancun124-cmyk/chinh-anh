import { expect, it } from 'vitest'
import { mosaic, mosaicBlock } from './mosaic'

it('A3: ô chạm cọ một màu trung bình, ô ngoài cọ giữ nguyên', () => {
  const w = 40, h = 40
  const px = new Uint8ClampedArray(w * h * 4).map((_, i) => (i % 4 === 3 ? 255 : (i * 37) % 251))
  const out = mosaic(px, w, h, { points: [15, 15], radius: 4, feather: 0 }, 10, 0, 0)
  const at = (d: Uint8ClampedArray, x: number, y: number) => [...d.subarray((y * w + x) * 4, (y * w + x) * 4 + 3)]
  for (let y = 10; y < 20; y++) for (let x = 10; x < 20; x++) expect(at(out, x, y)).toEqual(at(out, 10, 10))
  let sum = 0
  for (let y = 10; y < 20; y++) for (let x = 10; x < 20; x++) sum += at(px, x, y)[0]
  expect(at(out, 12, 12)[0]).toBe(Math.round(sum / 100))
  expect(at(out, 30, 30)).toEqual(at(px, 30, 30))
  expect(at(out, 9, 15)).toEqual(at(px, 9, 15))
})
it('A3: cỡ ô theo tỉ lệ ảnh', () => {
  expect(mosaicBlock(100, 1000, 1000)).toBe(60)
  expect(mosaicBlock(0, 1000, 1000)).toBe(10)
})
