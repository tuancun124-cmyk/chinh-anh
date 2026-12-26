import { brushCoverage, type Brush } from './heal'

/** Cạnh một ô, pixel. Từ 1% tới 6% cạnh ngắn của ảnh. */
export function mosaicBlock(strength: number, width: number, height: number): number {
  const share = 0.01 + (0.05 * Math.min(100, Math.max(0, strength))) / 100
  return Math.max(2, Math.round(Math.min(width, height) * share))
}

/**
 * Mỗi ô chạm vào cọ được tô bằng màu trung bình của cả ô. Tô trọn ô, không
 * cắt theo mép cọ: mép tròn sẽ để lộ một dải nội dung thật.
 */
export function mosaic(
  rgba: Uint8ClampedArray, width: number, height: number, brush: Brush, block: number, originX: number, originY: number,
): Uint8ClampedArray {
  const alpha = brushCoverage(brush, width, height)
  const out = new Uint8ClampedArray(rgba)
  const cuts = (origin: number, size: number) => {
    const list = [0]
    for (let at = block - (origin % block); at < size; at += block) list.push(at)
    list.push(size)
    return list
  }
  const xs = cuts(originX, width)
  const ys = cuts(originY, height)
  for (let j = 0; j + 1 < ys.length; j++)
    for (let i = 0; i + 1 < xs.length; i++) {
      let r = 0, g = 0, b = 0, hit = false
      for (let y = ys[j]; y < ys[j + 1]; y++)
        for (let x = xs[i]; x < xs[i + 1]; x++) {
          const o = y * width + x
          if (alpha[o] > 0) hit = true
          r += rgba[o * 4]; g += rgba[o * 4 + 1]; b += rgba[o * 4 + 2]
        }
      if (!hit) continue
      const n = (ys[j + 1] - ys[j]) * (xs[i + 1] - xs[i])
      for (let y = ys[j]; y < ys[j + 1]; y++)
        for (let x = xs[i]; x < xs[i + 1]; x++) {
          const o = (y * width + x) * 4
          out[o] = r / n; out[o + 1] = g / n; out[o + 2] = b / n
        }
    }
  return out
}
