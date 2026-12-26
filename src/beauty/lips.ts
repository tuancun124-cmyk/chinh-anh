import { boxBlur, extreme } from './blur'
import { ellipse, smoothstep } from './frame'

const luma = (r: number, g: number, b: number) => 0.299 * r + 0.587 * g + 0.114 * b
const median = (list: number[]) => list.sort((a, b) => a - b)[list.length >> 1]

/**
 * Tìm môi bằng cách so với da ngay quanh miệng.
 *
 * Một màu da chung cho cả mặt là không đủ: đứng cạnh hoàng hôn thì nửa mặt tối
 * đỏ hơn nửa mặt sáng, và phần da tối đó bị nhận nhầm là môi. Nên sắc da được
 * tính như một mặt phẳng nghiêng, thay đổi theo vị trí.
 */
export function findLips(
  img: Float32Array[], w: number, h: number, d: number, us: Float32Array, vs: Float32Array,
  mask: Float32Array, mouth: [number, number], mouthW: number, skinY: number, noseV: number,
): Float32Array {
  const n = w * h
  const none = new Float32Array(n)
  // Sắc màu, không phụ thuộc sáng tối.
  const warm = (i: number) => Math.log((img[0][i] + 4) / (img[1][i] + 4))
  const cool = (i: number) => Math.log((img[2][i] + 4) / (img[1][i] + 4))
  const zone = (i: number, ru: number, rv: number) => Math.hypot((us[i] - mouth[0]) / (mouthW * ru), (vs[i] - mouth[1] - 0.03) / (mouthW * rv))

  const ring: number[] = []
  const core: number[] = []
  for (let i = 0; i < n; i++) {
    if (zone(i, 0.95, 0.72) < 1 && zone(i, 0.68, 0.44) > 1 && mask[i] > 0.5) ring.push(i)
    else if (zone(i, 0.38, 0.26) < 1) core.push(i)
  }
  if (ring.length < 40 || core.length < 20) return none
  const plane = (value: (i: number) => number) => fitPlane(ring, (i) => us[i] - mouth[0], (i) => vs[i] - mouth[1], value)
  const skinWarm = plane(warm)
  const skinCool = plane(cool)
  const dWarm = (i: number) => warm(i) - skinWarm(us[i] - mouth[0], vs[i] - mouth[1])
  const dCool = (i: number) => cool(i) - skinCool(us[i] - mouth[0], vs[i] - mouth[1])

  // Nửa đỏ nhất ở giữa miệng là môi; nửa kia có thể là răng hoặc khe miệng.
  const lit = core.filter((i) => luma(img[0][i], img[1][i], img[2][i]) > 0.25 * skinY)
  if (lit.length < 20) return none
  const cut = median(lit.map(dWarm))
  const reds = lit.filter((i) => dWarm(i) >= cut)
  const lw = median(reds.map(dWarm))
  const lc = median(reds.map(dCool))
  if (lw < 0.05) return none

  // Chiếu lên đường nối "da" (0) với "môi" (1).
  const size = lw * lw + lc * lc
  let lips = new Float32Array(n)
  /** Hơi giống môi: chỗ bị đèn chiếu bóng nên bạc màu. */
  const faint = new Float32Array(n)
  for (let i = 0; i < n; i++) {
    let at = ellipse(us[i], vs[i], mouth[0], mouth[1] + 0.03, mouthW * 0.64, mouthW * 0.4, 0.8, 1.05)
    if (at === 0) continue
    // Bóng dưới mũi cũng đỏ sẫm, nhưng môi không bao giờ lên tới đó.
    at *= smoothstep(0.35, 0.55, (vs[i] - noseV) / Math.max(0.1, mouth[1] - noseV))
    const like = (dWarm(i) * lw + dCool(i) * lc) / size
    faint[i] = at * smoothstep(0.06, 0.24, like)
    lips[i] = at * smoothstep(0.38, 0.68, like) * smoothstep(0.1 * skinY, 0.2 * skinY, luma(img[0][i], img[1][i], img[2][i]))
  }
  // Bỏ các chấm rời, rồi lấp đốm bóng trên môi.
  const one = Math.max(1, Math.round(0.012 * d))
  const three = Math.max(1, Math.round(0.035 * d))
  lips = extreme(extreme(lips, w, h, one, false), w, h, one, true) as Float32Array<ArrayBuffer>
  lips = keepLarge(lips, w, h)
  lips = extreme(extreme(lips, w, h, three, true), w, h, three, false) as Float32Array<ArrayBuffer>
  // Một bên môi bị bóng đèn làm bạc: nhìn sang bên kia, đối xứng qua giữa miệng.
  const [ax, ay] = axis(us, w)
  const whole = Float32Array.from(lips)
  // Tâm lấy từ chính môi: mốc khóe miệng của model có thể lệch vài phần trăm.
  let sum = 0, middle = 0
  for (let i = 0; i < n; i++) { sum += lips[i]; middle += lips[i] * us[i] }
  middle = sum > 0 ? middle / sum : mouth[0]
  for (let i = 0; i < n; i++) {
    // Chỉ bù chỗ thật sự bóng; khóe miệng tối là da, không phải môi.
    const shine = smoothstep(0.85 * skinY, 1.05 * skinY, luma(img[0][i], img[1][i], img[2][i]))
    if (faint[i] === 0 || shine === 0 || lips[i] > 0.9) continue
    const back = -2 * (us[i] - middle)
    const x = Math.round((i % w) + back * ax)
    const y = Math.round(Math.floor(i / w) + back * ay)
    if (x >= 0 && x < w && y >= 0 && y < h) whole[i] = Math.max(lips[i], shine * faint[i] * lips[y * w + x])
  }
  return boxBlur(whole, w, h, one)
}

/** Giữ mảng lớn nhất và mảng cỡ tương đương (môi trên, môi dưới khi há miệng). */
function keepLarge(src: Float32Array, w: number, h: number): Float32Array<ArrayBuffer> {
  const label = new Int32Array(src.length)
  const sizes = [0]
  const stack: number[] = []
  for (let start = 0; start < src.length; start++) {
    if (src[start] < 0.3 || label[start]) continue
    const id = sizes.push(0) - 1
    label[start] = id
    stack.push(start)
    while (stack.length) {
      const p = stack.pop()!
      sizes[id]++
      const x = p % w
      for (const [q, ok] of [[p - 1, x > 0], [p + 1, x < w - 1], [p - w, p >= w], [p + w, p + w < w * h]] as const)
        if (ok && src[q] >= 0.3 && !label[q]) { label[q] = id; stack.push(q) }
    }
  }
  const least = 0.25 * sizes.reduce((a, b) => Math.max(a, b), 0)
  return new Float32Array(src.map((v, i) => (label[i] && sizes[label[i]] >= least ? v : 0)))
}

/** Đi một đơn vị theo chiều ngang của mặt là bao nhiêu pixel. */
function axis(us: Float32Array, w: number): [number, number] {
  const gx = us[1] - us[0]
  const gy = us[w] - us[0]
  const size = gx * gx + gy * gy
  return [gx / size, gy / size]
}

/** Mặt phẳng a + b·x + c·y khớp nhất với các điểm mẫu. */
function fitPlane(at: number[], x: (i: number) => number, y: (i: number) => number, z: (i: number) => number) {
  let mx = 0, my = 0, mz = 0
  for (const i of at) { mx += x(i); my += y(i); mz += z(i) }
  mx /= at.length; my /= at.length; mz /= at.length
  let xx = 1e-6, yy = 1e-6, xy = 0, xz = 0, yz = 0
  for (const i of at) {
    const a = x(i) - mx, b = y(i) - my, c = z(i) - mz
    xx += a * a; yy += b * b; xy += a * b; xz += a * c; yz += b * c
  }
  const det = xx * yy - xy * xy
  const kx = (xz * yy - yz * xy) / det
  const ky = (yz * xx - xz * xy) / det
  return (u: number, v: number) => mz + kx * (u - mx) + ky * (v - my)
}
