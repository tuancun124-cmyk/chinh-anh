import { BLUSH_COLORS, LIP_COLORS, type BeautyAmounts } from './amounts'
import { boxBlur, extreme } from './blur'
import { ellipse, smoothstep } from './frame'

/** Vùng trang điểm ở cỡ phân tích. Màu chọn sau, nên đổi màu son không phải phân tích lại. */
export interface MakeupMaps {
  img: Float32Array[]
  lips: Float32Array
  /** Độ sáng giữa của môi, để màu son giữ được khối của môi. */
  lipY: number
  blush: Float32Array
  /** Dương là chỗ bắt sáng, âm là chỗ đánh tối. */
  contour: Float32Array
  bright: Float32Array
  eyes: Float32Array
}

const luma = (r: number, g: number, b: number) => 0.299 * r + 0.587 * g + 0.114 * b

export function makeupMaps(
  img: Float32Array[], w: number, h: number, d: number, m: number, us: Float32Array, vs: Float32Array,
  mask: Float32Array, mouth: [number, number], mouthW: number, skin: [number, number, number],
): MakeupMaps {
  const n = w * h
  const skinY = luma(...skin)
  const skinRed = (skin[0] - skin[1]) / Math.max(1, skinY)
  let lips = new Float32Array(n)
  const blush = new Float32Array(n)
  const contour = new Float32Array(n)
  let bright = new Float32Array(n)
  const eyes = new Float32Array(n)
  for (let i = 0; i < n; i++) {
    const u = us[i]
    const v = vs[i]
    const a = Math.abs(u)
    const r = img[0][i], g = img[1][i], b = img[2][i]
    const y = luma(r, g, b)
    const at = ellipse(u, v, mouth[0], mouth[1] + 0.03, mouthW * 0.68, mouthW * 0.4, 0.8, 1.05)
    if (at > 0) {
      // Môi đỏ hơn da của chính người đó. Răng thì không đỏ, khe miệng thì tối.
      const red = (r - g) / Math.max(1, y) - skinRed
      lips[i] = at * smoothstep(0.05, 0.16, red) * smoothstep(0.22 * skinY, 0.36 * skinY, y)
    }
    const on = Math.min(1, mask[i] * 1.2)
    if (on > 0) {
      blush[i] = on * ellipse(a, v, 0.72, 0.62 * m, 0.46, 0.34, 0.1, 1.15)
      const side = ellipse(a, v, 1.12, 0.8 * m, 0.4, 0.62 * m, 0.1, 1.1)
      const temple = ellipse(a, v, 1.0, -0.62 * m, 0.42, 0.3 * m, 0.1, 1.1)
      const bridge = ellipse(a, v, 0, 0.28 * m, 0.13, 0.34 * m, 0.2, 1.2)
      const brow = ellipse(a, v, 0, -0.55 * m, 0.4, 0.22 * m, 0.1, 1.15)
      const cheek = ellipse(a, v, 0.6, 0.4 * m, 0.3, 0.13 * m, 0.1, 1.2)
      contour[i] = on * (Math.max(bridge, 0.7 * brow, 0.8 * cheek) - Math.max(side, 0.7 * temple))
    }
    // Sáng da ăn cả xuống cổ một đoạn, để mặt và cổ không thành hai màu.
    const likeSkin = 1 - smoothstep(14, 34, Math.hypot(0.713 * (r - y) - 0.713 * (skin[0] - skinY), 0.564 * (b - y) - 0.564 * (skin[2] - skinY)))
    bright[i] = likeSkin * smoothstep(0.35 * skinY, 0.6 * skinY, y) * ellipse(u, v, 0, 0.45 * m, 1.5, 1.6 * m, 0.62, 1.05)
    const eye = ellipse(a, v, 0.5, 0, 0.3, 0.15, 0.75, 1.05)
    if (eye > 0) eyes[i] = eye
  }
  const one = Math.max(1, Math.round(0.012 * d))
  lips = boxBlur(extreme(extreme(lips, w, h, one, true), w, h, one, false), w, h, one) as Float32Array<ArrayBuffer>
  bright = boxBlur(bright, w, h, Math.max(1, Math.round(0.02 * d))) as Float32Array<ArrayBuffer>
  const shades: number[] = []
  for (let i = 0; i < n; i++) if (lips[i] > 0.6) shades.push(luma(img[0][i], img[1][i], img[2][i]))
  shades.sort((p, q) => p - q)
  // Quá ít điểm đỏ thì đó không phải môi (che khẩu trang, chụp nghiêng).
  if (shades.length < 0.02 * (mouthW * d) ** 2) lips.fill(0)
  return { img, lips, lipY: shades[shades.length >> 1] ?? skinY, blush, contour, bright, eyes }
}

export const hasMakeup = (a: BeautyAmounts) => a.bright > 0 || a.sparkle > 0 || a.lips > 0 || a.blush > 0 || a.contour > 0

/** Cộng phần trang điểm vào bản đồ cộng thêm. */
export function addMakeup(add: Float32Array[], k: MakeupMaps, a: BeautyAmounts) {
  const lip = (LIP_COLORS[a.lipColor] ?? LIP_COLORS[0]).rgb
  const cheek = (BLUSH_COLORS[a.blushColor] ?? BLUSH_COLORS[0]).rgb
  const [ks, kl, kb, kc, kw] = [a.sparkle, a.lips, a.blush, a.contour, a.bright].map((v) => v / 100)
  for (let i = 0; i < k.lips.length; i++) {
    const p = [k.img[0][i] + add[0][i], k.img[1][i] + add[1][i], k.img[2][i] + add[2][i]]
    if (kw > 0 && k.bright[i] > 0) for (let c = 0; c < 3; c++) p[c] += kw * k.bright[i] * (255 - p[c]) * (c === 2 ? 0.34 : 0.3)
    if (kc > 0 && k.contour[i] !== 0) {
      const t = kc * k.contour[i]
      for (let c = 0; c < 3; c++) p[c] += t > 0 ? t * (255 - p[c]) * 0.28 : t * p[c] * (0.2 + 0.05 * c)
    }
    if (kb > 0 && k.blush[i] > 0) {
      const y = luma(p[0], p[1], p[2]) / luma(...cheek)
      for (let c = 0; c < 3; c++) p[c] += kb * 0.5 * k.blush[i] * (Math.min(255, cheek[c] * (0.35 + 0.65 * y)) - p[c])
    }
    if (kl > 0 && k.lips[i] > 0) {
      const y = luma(k.img[0][i], k.img[1][i], k.img[2][i]) / k.lipY
      // Bóng trên môi vẫn trắng: chỗ sáng hơn hẳn thì nhạt màu son đi.
      const gloss = smoothstep(1.25, 1.8, y)
      for (let c = 0; c < 3; c++) p[c] += kl * 0.85 * k.lips[i] * (1 - 0.7 * gloss) * (Math.min(255, lip[c] * (0.3 + 0.7 * y)) - p[c])
    }
    if (ks > 0 && k.eyes[i] > 0) {
      const y = luma(p[0], p[1], p[2])
      // Lòng trắng sáng và bớt đỏ, con ngươi trong hơn, viền mi giữ đen.
      const white = smoothstep(110, 180, y)
      const iris = smoothstep(25, 60, y) * (1 - white)
      for (let c = 0; c < 3; c++) p[c] += ks * k.eyes[i] * (white * (0.4 * (y - p[c]) + 0.3 * (250 - y)) + iris * p[c] * 0.35)
    }
    for (let c = 0; c < 3; c++) add[c][i] = p[c] - k.img[c][i]
  }
}
