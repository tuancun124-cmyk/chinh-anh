/** Làm mờ hộp ba lượt (gần giống Gauss), chi phí không phụ thuộc bán kính. */
export function boxBlur(src: Float32Array, w: number, h: number, radius: number): Float32Array {
  const r = Math.max(1, Math.round(radius / 1.7))
  const a = Float32Array.from(src)
  const b = new Float32Array(src.length)
  for (let pass = 0; pass < 3; pass++) {
    across(a, b, w, h, r)
    down(b, a, w, h, r)
  }
  return a
}

function across(src: Float32Array, dst: Float32Array, w: number, h: number, r: number) {
  const k = 1 / (2 * r + 1)
  for (let y = 0; y < h; y++) {
    const base = y * w
    const last = base + w - 1
    let sum = src[base] * (r + 1)
    for (let i = 1; i <= r; i++) sum += src[Math.min(last, base + i)]
    for (let x = 0; x < w; x++) {
      const p = base + x
      dst[p] = sum * k
      sum += src[p + r + 1 > last ? last : p + r + 1] - src[p - r < base ? base : p - r]
    }
  }
}

/** Dọc, nhưng đi theo hàng: nhanh hơn nhiều lần so với nhảy từng cột trong bộ nhớ. */
function down(src: Float32Array, dst: Float32Array, w: number, h: number, r: number) {
  const k = 1 / (2 * r + 1)
  const sum = new Float32Array(w)
  for (let x = 0; x < w; x++) sum[x] = src[x] * (r + 1)
  for (let i = 1; i <= r; i++) {
    const row = Math.min(h - 1, i) * w
    for (let x = 0; x < w; x++) sum[x] += src[row + x]
  }
  for (let y = 0; y < h; y++) {
    const at = y * w
    const add = Math.min(h - 1, y + r + 1) * w
    const sub = Math.max(0, y - r) * w
    for (let x = 0; x < w; x++) {
      dst[at + x] = sum[x] * k
      sum[x] += src[add + x] - src[sub + x]
    }
  }
}

/** Làm mờ chỉ bằng các điểm có trọng số: mắt, tóc, nền không lem vào da. */
export function maskedBlur(planes: Float32Array[], weight: Float32Array, w: number, h: number, radius: number): Float32Array[] {
  const total = boxBlur(weight, w, h, radius)
  return planes.map((plane) => {
    const lit = new Float32Array(plane.length)
    for (let i = 0; i < lit.length; i++) lit[i] = plane[i] * weight[i]
    const sum = boxBlur(lit, w, h, radius)
    for (let i = 0; i < sum.length; i++) sum[i] = total[i] > 0.02 ? sum[i] / total[i] : plane[i]
    return sum
  })
}

/** Lớn nhất (hoặc nhỏ nhất) trong ô vuông bán kính r. */
export function extreme(src: Float32Array, w: number, h: number, r: number, max: boolean): Float32Array {
  // Nhỏ nhất của x là trừ lớn nhất của trừ x: một vòng lặp cho cả hai.
  const sign = max ? 1 : -1
  const mid = new Float32Array(src.length)
  const out = new Float32Array(src.length).fill(-Infinity)
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      const row = y * w
      let v = -Infinity
      const end = x + r < w ? x + r : w - 1
      for (let k = x > r ? x - r : 0; k <= end; k++) {
        const q = sign * src[row + k]
        if (q > v) v = q
      }
      mid[row + x] = v
    }
  for (let y = 0; y < h; y++) {
    const end = y + r < h ? y + r : h - 1
    for (let k = y > r ? y - r : 0; k <= end; k++)
      for (let x = 0; x < w; x++) if (mid[k * w + x] > out[y * w + x]) out[y * w + x] = mid[k * w + x]
  }
  if (!max) for (let i = 0; i < out.length; i++) out[i] = -out[i]
  return out
}
