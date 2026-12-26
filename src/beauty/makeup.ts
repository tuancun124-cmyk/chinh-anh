import { BLUSH_COLORS, LIP_COLORS, type BeautyAmounts } from './amounts'
import { boxBlur, extreme } from './blur'
import { ellipse, smoothstep } from './frame'
import { findLips } from './lips'

/** Vùng trang điểm ở cỡ phân tích. Màu chọn sau, nên đổi màu son không phải phân tích lại. */
export interface MakeupMaps {
  img: Float32Array[]
  lips: Float32Array
  /** Độ sáng giữa của môi, để màu son giữ được khối của môi. */
  lipY: number
  /** Độ sáng của da trong ảnh: ảnh tối thì son cũng phải tối theo. */
  skinY: number
  blush: Float32Array
  /** Dương là chỗ bắt sáng, âm là chỗ đánh tối. */
  contour: Float32Array
  bright: Float32Array
  eyes: Float32Array
}

const luma = (r: number, g: number, b: number) => 0.299 * r + 0.587 * g + 0.114 * b

export function makeupMaps(
  img: Float32Array[], w: number, h: number, d: number, m: number, us: Float32Array, vs: Float32Array,
  mask: Float32Array, mouth: [number, number], mouthW: number, skin: [number, number, number], noseV: number,
): MakeupMaps {
  const n = w * h
  const skinY = luma(...skin)
  const skinTint = Math.max(0.08, (skin[0] - skin[2]) / Math.max(1, skinY))
  const lips = findLips(img, w, h, d, us, vs, mask, mouth, mouthW, skinY, noseV)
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
    bright[i] = likeSkin * smoothstep(0.25 * skinY, 0.45 * skinY, y) * ellipse(u, v, 0, 0.45 * m, 1.5, 1.6 * m, 0.62, 1.05)
    const eye = ellipse(a, v, 0.5, 0, 0.3, 0.15, 0.75, 1.05)
    if (eye > 0) {
      // Mắt hẹp thì hình bầu dục trùm cả mí. Lòng trắng nhạt màu hơn da, con ngươi tối hơn da.
      const pale = 1 - smoothstep(0.45, 0.75, (r - b) / Math.max(1, y) / skinTint)
      const dark = 1 - smoothstep(0.32, 0.5, y / skinY)
      eyes[i] = eye * Math.max(pale, dark)
    }
  }
  // Lấp nếp tối nhỏ (khóe miệng, cánh mũi), nếu không chúng thành vết bẩn giữa vùng đã sáng.
  const gap = Math.max(1, Math.round(0.05 * d))
  bright = extreme(extreme(bright, w, h, gap, true), w, h, gap, false) as Float32Array<ArrayBuffer>
  bright = boxBlur(bright, w, h, Math.max(1, Math.round(0.03 * d))) as Float32Array<ArrayBuffer>
  const shades: number[] = []
  for (let i = 0; i < n; i++) if (lips[i] > 0.6) shades.push(luma(img[0][i], img[1][i], img[2][i]))
  shades.sort((p, q) => p - q)
  // Quá ít điểm đỏ thì đó không phải môi (che khẩu trang, chụp nghiêng).
  if (shades.length < 0.02 * (mouthW * d) ** 2) lips.fill(0)
  return { img, lips, lipY: shades[shades.length >> 1] ?? skinY, skinY, blush, contour, bright, eyes }
}

export const hasMakeup = (a: BeautyAmounts) => a.bright > 0 || a.sparkle > 0 || a.lips > 0 || a.blush > 0 || a.contour > 0

/**
 * Sáng lên mà giữ sắc da. Cộng thẳng về phía trắng làm da ngả xám như đeo mặt
 * nạ, nên phần lớn là nhân đều ba màu, chỉ pha chút trắng.
 */
function lighten(p: number[], t: number, skinY: number) {
  const y = Math.max(1, luma(p[0], p[1], p[2]))
  // Gọng kính, lông mày, con ngươi phải giữ màu đen.
  t *= smoothstep(0.14 * skinY, 0.36 * skinY, y)
  if (t === 0) return
  // Có trần, để nếp tối không bị kéo thành vệt đỏ.
  const gain = Math.min(2.2 * t, (t * (255 - y)) / y)
  for (let c = 0; c < 3; c++) p[c] += 0.75 * p[c] * gain * (1 - smoothstep(200, 255, p[c])) + 0.25 * t * (255 - p[c])
}

/** Da mẫu dưới ánh sáng trắng: má hồng là phần lệch khỏi màu này, nên ăn theo ánh sáng của ảnh. */
const PLAIN_SKIN = [226, 184, 160]

/** Cộng phần trang điểm vào bản đồ cộng thêm. */
export function addMakeup(add: Float32Array[], k: MakeupMaps, a: BeautyAmounts) {
  const lip = (LIP_COLORS[a.lipColor] ?? LIP_COLORS[0]).rgb
  const cheek = (BLUSH_COLORS[a.blushColor] ?? BLUSH_COLORS[0]).rgb
  const [ks, kl, kb, kc, kw] = [a.sparkle, a.lips, a.blush, a.contour, a.bright].map((v) => v / 100)
  const dim = Math.min(1, Math.max(0.6, k.skinY / 165))
  for (let i = 0; i < k.lips.length; i++) {
    const p = [k.img[0][i] + add[0][i], k.img[1][i] + add[1][i], k.img[2][i] + add[2][i]]
    if (kw > 0 && k.bright[i] > 0) lighten(p, 0.26 * kw * k.bright[i], k.skinY)
    if (kc > 0 && k.contour[i] !== 0) {
      const t = kc * k.contour[i]
      if (t > 0) lighten(p, 0.2 * t, k.skinY)
      else for (let c = 0; c < 3; c++) p[c] += t * p[c] * (0.2 + 0.05 * c)
    }
    if (kb > 0 && k.blush[i] > 0) {
      const even = luma(PLAIN_SKIN[0], PLAIN_SKIN[1], PLAIN_SKIN[2]) / luma(...cheek)
      const t = kb * 0.44 * k.blush[i]
      const before = luma(p[0], p[1], p[2])
      const q = p.map((v, c) => (v * cheek[c] * even) / PLAIN_SKIN[c])
      // Má hồng làm da sẫm đi rất ít, không bao giờ sáng lên.
      const hold = (0.97 * before) / Math.max(1, luma(q[0], q[1], q[2]))
      for (let c = 0; c < 3; c++) p[c] += t * (Math.min(255, q[c] * hold) - p[c])
    }
    if (kl > 0 && k.lips[i] > 0) {
      const y = luma(k.img[0][i], k.img[1][i], k.img[2][i]) / k.lipY
      // Bóng trên môi vẫn trắng: chỗ sáng hơn hẳn thì nhạt màu son đi.
      const gloss = smoothstep(1.25, 1.8, y)
      for (let c = 0; c < 3; c++) p[c] += kl * 0.85 * k.lips[i] * (1 - 0.7 * gloss) * (Math.min(255, dim * lip[c] * (0.3 + 0.7 * y)) - p[c])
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
