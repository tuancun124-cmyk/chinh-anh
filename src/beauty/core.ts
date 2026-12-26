import { hasShape, faceShape, shapeSource } from './shape'
import { addMakeup, hasMakeup, makeupMaps, type MakeupMaps } from './makeup'
import type { BeautyAmounts } from './amounts'
import { boxBlur, extreme, maskedBlur } from './blur'
import { ellipse, scaleFrame, smoothstep, toFace, toPixel, type FaceFrame } from './frame'

/**
 * Làm đẹp một khuôn mặt.
 *
 * Phần phân tích chạy trên bản thu nhỏ (hai mắt cách nhau khoảng 130 px) và
 * cho ra các bản đồ "cộng thêm bao nhiêu". Kéo thanh chỉ là trộn lại các bản
 * đồ đó rồi cộng vào ảnh đủ cỡ. Nhờ vậy:
 *   - lỗ chân lông của ảnh lớn không bị đụng tới, da không thành nhựa;
 *   - ảnh xem thử và ảnh xuất ra ăn khớp vì cùng phân tích ở một cỡ;
 *   - kéo thanh nhanh, vì không phải phân tích lại.
 */

export { hasBeauty, NO_BEAUTY, type BeautyAmounts } from './amounts'

const WORK_EYES = 130

export interface Analysis {
  w: number
  h: number
  /** Cỡ phân tích so với cỡ mảng gốc. */
  scale: number
  frame: FaceFrame
  smooth: Float32Array[]
  smoothClean: Float32Array[]
  blemish: Float32Array[]
  circles: Float32Array[]
  teeth: Float32Array[]
  makeup: MakeupMaps
}

const luma = (r: number, g: number, b: number) => 0.299 * r + 0.587 * g + 0.114 * b

function shrink(rgba: Uint8ClampedArray, w: number, h: number, ww: number, wh: number): Float32Array[] {
  const out = [0, 1, 2].map(() => new Float32Array(ww * wh))
  for (let y = 0; y < wh; y++) {
    const y0 = Math.floor((y * h) / wh)
    const y1 = Math.max(y0 + 1, Math.floor(((y + 1) * h) / wh))
    for (let x = 0; x < ww; x++) {
      const x0 = Math.floor((x * w) / ww)
      const x1 = Math.max(x0 + 1, Math.floor(((x + 1) * w) / ww))
      let r = 0, g = 0, b = 0
      for (let j = y0; j < y1; j++)
        for (let i = x0; i < x1; i++) {
          const p = (j * w + i) * 4
          r += rgba[p]; g += rgba[p + 1]; b += rgba[p + 2]
        }
      const n = (y1 - y0) * (x1 - x0)
      const o = y * ww + x
      out[0][o] = r / n; out[1][o] = g / n; out[2][o] = b / n
    }
  }
  return out
}

/** Màu giữa (trung vị) của một đĩa tròn trong hệ mặt; mụn hay lông không kéo lệch được. */
function medianAt(img: Float32Array[], w: number, h: number, f: FaceFrame, spots: [number, number, number][]) {
  const got: number[][] = [[], [], []]
  for (const [u, v, r] of spots) {
    const [px, py] = toPixel(f, u, v)
    const rad = r * f.d
    for (let y = Math.max(0, Math.floor(py - rad)); y <= Math.min(h - 1, py + rad); y++)
      for (let x = Math.max(0, Math.floor(px - rad)); x <= Math.min(w - 1, px + rad); x++) {
        if (Math.hypot(x - px, y - py) > rad) continue
        for (let c = 0; c < 3; c++) got[c].push(img[c][y * w + x])
      }
  }
  if (!got[0].length) return null
  return got.map((list) => list.sort((a, b) => a - b)[list.length >> 1]) as [number, number, number]
}

export function analyse(rgba: Uint8ClampedArray, w: number, h: number, full: FaceFrame): Analysis | null {
  const scale = Math.min(1, WORK_EYES / full.d)
  const ww = Math.max(1, Math.round(w * scale))
  const wh = Math.max(1, Math.round(h * scale))
  const f = scaleFrame(full, scale)
  const { d, m } = f
  const img = shrink(rgba, w, h, ww, wh)
  const n = ww * wh

  const skin = medianAt(img, ww, wh, f, [[-0.55, 0.7 * m, 0.16], [0.55, 0.7 * m, 0.16], [0, -0.45 * m, 0.14]])
  if (!skin) return null
  const skinY = luma(...skin)
  const cb = (r: number, g: number, b: number) => 0.564 * (b - luma(r, g, b))
  const cr = (r: number, g: number, b: number) => 0.713 * (r - luma(r, g, b))
  const skinCb = cb(...skin)
  const skinCr = cr(...skin)

  /* ── đâu là da ── */
  const us = new Float32Array(n)
  const vs = new Float32Array(n)
  const raw = new Float32Array(n)
  const [mouthA, mouthB] = f.mouth
  const mouthC = toFace(f, (mouthA[0] + mouthB[0]) / 2, (mouthA[1] + mouthB[1]) / 2)
  const mouthW = Math.hypot(mouthB[0] - mouthA[0], mouthB[1] - mouthA[1]) / d
  const nose = toFace(f, f.nose[0], f.nose[1])
  for (let i = 0; i < n; i++) {
    const dx = (i % ww) - f.cx
    const dy = Math.floor(i / ww) - f.cy
    const u = (dx * f.ex[0] + dy * f.ex[1]) / d
    const v = (dx * f.ey[0] + dy * f.ey[1]) / d
    us[i] = u
    vs[i] = v
    const face = ellipse(u, v, 0, 0.3 * m, 1.32, 1.38 * m, 0.82, 1.05)
    if (face === 0) continue
    const r = img[0][i], g = img[1][i], b = img[2][i]
    const y = luma(r, g, b)
    const off = Math.hypot(cb(r, g, b) - skinCb, cr(r, g, b) - skinCr)
    raw[i] = face * (1 - smoothstep(11, 24, off)) * smoothstep(0.42 * skinY, 0.66 * skinY, y)
  }
  // Mụn đỏ hay sẫm bị loại nhầm khỏi da: lấp các lỗ nhỏ, trừ quanh mắt, mày, mũi, miệng.
  const hole = Math.max(1, Math.round(0.05 * d))
  const closed = extreme(extreme(raw, ww, wh, hole, true), ww, wh, hole, false)
  const solid = darkObjects(img, ww, wh, 0.38 * skinY, d)
  let mask = new Float32Array(n)
  /** Da kể cả sát mí dưới, chỗ quầng thâm bắt đầu. Chỉ chừa đúng con mắt. */
  let lids = new Float32Array(n)
  for (let i = 0; i < n; i++) {
    const u = Math.abs(us[i])
    const v = vs[i]
    const brow = ellipse(u, v, 0.55, -0.36, 0.55, 0.24, 0.9, 1.1)
    const nostril = ellipse(u, v, 0.17, nose[1] + 0.1, 0.24, 0.14, 0.9, 1.15)
    const eye = ellipse(u, v, 0.5, 0, 0.42, 0.22, 0.85, 1.1)
    const lips = ellipse(us[i], v, mouthC[0], mouthC[1] + 0.03, mouthW * 0.66, mouthW * 0.36, 0.85, 1.1)
    const keep = Math.max(brow, nostril)
    const skinHere = (closed[i] * (1 - keep) + raw[i] * keep) * (1 - lips) * (1 - solid[i])
    mask[i] = skinHere * (1 - eye)
    lids[i] = skinHere * (1 - ellipse(u, v, 0.5, -0.02, 0.36, 0.165, 0.9, 1.1))
  }
  // Ăn vào trong một chút rồi mới làm mềm mép, để mép không trùm ra tóc và nền.
  const soft = Math.max(1, Math.round(0.02 * d))
  mask = boxBlur(extreme(mask, ww, wh, soft, false), ww, wh, soft) as Float32Array<ArrayBuffer>

  lids = boxBlur(extreme(lids, ww, wh, 1, false), ww, wh, 1) as Float32Array<ArrayBuffer>

  /* ── mụn: đốm nhỏ, tròn, sẫm hơn hoặc đỏ hơn da quanh nó ── */
  const near = maskedBlur(img, mask, ww, wh, 0.018 * d)
  const wide = maskedBlur(img, mask, ww, wh, 0.13 * d)
  const spot = new Float32Array(n)
  for (let i = 0; i < n; i++) {
    // Đuôi lông mày thưa trông y như đốm sẫm, nên không tìm mụn ở đó.
    if (mask[i] < 0.3 || ellipse(Math.abs(us[i]), vs[i], 0.54, -0.36, 0.48, 0.2, 0.9, 1.15) > 0.3) continue
    const dark = luma(wide[0][i], wide[1][i], wide[2][i]) - luma(near[0][i], near[1][i], near[2][i])
    const red = near[0][i] - near[1][i] - (wide[0][i] - wide[1][i])
    spot[i] = Math.max(dark, red * 0.9)
  }
  const chosen = compactSpots(spot, ww, wh, d)
  const grown = boxBlur(extreme(chosen, ww, wh, Math.max(1, Math.round(0.025 * d)), true), ww, wh, 0.018 * d)
  const clean = new Float32Array(n)
  for (let i = 0; i < n; i++) clean[i] = mask[i] * Math.max(0, 1 - grown[i] * 2.5)
  const fill = maskedBlur(img, clean, ww, wh, 0.085 * d)
  const blemish = img.map((p, c) => {
    const out = new Float32Array(n)
    for (let i = 0; i < n; i++) out[i] = Math.min(1, grown[i] * 1.6) * Math.min(1, mask[i] * 1.5) * (fill[c][i] - p[i])
    return out
  })

  /* ── mịn da: bớt loang lổ cỡ vừa, giữ khối và giữ hạt mịn ── */
  const even = (base: Float32Array[]) => {
    const small = maskedBlur(base, mask, ww, wh, 0.024 * d)
    const large = maskedBlur(base, mask, ww, wh, 0.17 * d)
    return base.map((p, c) => {
      const out = new Float32Array(n)
      for (let i = 0; i < n; i++) {
        if (mask[i] < 0.004) continue
        const mid = small[c][i] - large[c][i]
        const fine = p[i] - small[c][i]
        // Chênh nhỏ là loang lổ, chênh lớn là khối của mũi và gò má: chỉ bớt cái nhỏ.
        const uneven = mid * Math.exp(-((mid / 18) ** 2))
        out[i] = -mask[i] * (uneven + 0.5 * fine * Math.exp(-((fine / 22) ** 2)))
      }
      return out
    })
  }
  // Còn mụn và đã xóa mụn cho hai lớp mịn khác nhau; `apply` trộn theo thanh mụn.
  const smooth = even(img)
  const smoothClean = even(img.map((p, c) => p.map((v, i) => v + blemish[c][i])))

  /* ── quầng thâm: kéo phần sáng nền dưới mắt lại gần má cùng bên ── */
  const calm = maskedBlur(img, lids, ww, wh, 0.05 * d)
  const circles = [0, 1, 2].map(() => new Float32Array(n))
  for (const side of [-1, 1]) {
    const cheek = medianAt(img, ww, wh, f, [[side * 0.52, 0.68 * m, 0.13]])
    if (!cheek) continue
    for (let i = 0; i < n; i++) {
      const area = ellipse(us[i], vs[i], side * 0.5, 0.3, 0.42, 0.19, 0.55, 1.1)
      if (area === 0) continue
      const lift = luma(...cheek) - luma(calm[0][i], calm[1][i], calm[2][i])
      const k = 0.8 * area * Math.min(1, lids[i] * 1.3) * smoothstep(1, 6, lift)
      if (k > 0) for (let c = 0; c < 3; c++) circles[c][i] += k * Math.min(45, Math.max(0, cheek[c] - calm[c][i]))
    }
  }

  const makeup = makeupMaps(img, ww, wh, d, m, us, vs, mask, mouthC, mouthW, skin, nose[1])
  return { w: ww, h: wh, scale, frame: full, makeup, smooth, smoothClean, blemish, circles, teeth: whiten(img, ww, wh, f, us, vs, mouthC, mouthW, skinY) }
}

/**
 * Vật sẫm lớn nằm trên mặt: gọng kính, tóc mái. Bước lấp lỗ coi chúng là da,
 * rồi xóa mụn loang màu đen của gọng ra trán. Nốt ruồi nhỏ nên không bị tính.
 */
function darkObjects(img: Float32Array[], w: number, h: number, below: number, d: number): Float32Array {
  const dark = new Uint8Array(w * h)
  for (let i = 0; i < dark.length; i++) dark[i] = luma(img[0][i], img[1][i], img[2][i]) < below ? 1 : 0
  const out = new Float32Array(w * h)
  const stack: number[] = []
  for (let start = 0; start < dark.length; start++) {
    if (dark[start] !== 1) continue
    const blob: number[] = []
    stack.push(start)
    dark[start] = 2
    while (stack.length) {
      const p = stack.pop()!
      blob.push(p)
      const x = p % w
      for (const [q, ok] of [[p - 1, x > 0], [p + 1, x < w - 1], [p - w, p >= w], [p + w, p + w < dark.length]] as const)
        if (ok && dark[q] === 1) { dark[q] = 2; stack.push(q) }
    }
    if (blob.length > 0.012 * d * d) for (const p of blob) out[p] = 1
  }
  return extreme(out, w, h, Math.max(1, Math.round(0.02 * d)), true)
}

/** Giữ các đốm nhỏ và gọn. Nếp cười, bóng cánh mũi thì dài hoặc to nên bị bỏ. */
function compactSpots(score: Float32Array, w: number, h: number, d: number): Float32Array {
  const out = new Float32Array(score.length)
  const seen = new Uint8Array(score.length)
  const stack: number[] = []
  // Rộng hơn thế là bóng đổ trên má. Vá nó thì viền sáng lên còn giữa vẫn tối,
  // thành một vết bẩn không có trong ảnh gốc.
  const biggest = 0.0095 * d * d
  const longest = 0.14 * d
  const smallest = Math.max(3, 0.0003 * d * d)
  for (let start = 0; start < score.length; start++) {
    if (seen[start] || score[start] < 6) continue
    const blob: number[] = []
    let x0 = w, x1 = 0, y0 = h, y1 = 0
    stack.push(start)
    seen[start] = 1
    while (stack.length) {
      const p = stack.pop()!
      blob.push(p)
      const x = p % w
      const y = (p - x) / w
      x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y)
      for (const [q, ok] of [[p - 1, x > 0], [p + 1, x < w - 1], [p - w, y > 0], [p + w, y < h - 1]] as const) {
        if (ok && !seen[q] && score[q] >= 6) { seen[q] = 1; stack.push(q) }
      }
    }
    const bw = x1 - x0 + 1
    const bh = y1 - y0 + 1
    const compact = blob.length / (bw * bh) > 0.4 && Math.max(bw, bh) / Math.min(bw, bh) < 2.6
    if (blob.length < smallest || blob.length > biggest || Math.max(bw, bh) > longest || !compact) continue
    for (const p of blob) out[p] = smoothstep(4, 11, score[p])
  }
  return out
}

function whiten(
  img: Float32Array[], w: number, h: number, f: FaceFrame, us: Float32Array, vs: Float32Array,
  mouth: [number, number], mouthW: number, skinY: number,
): Float32Array[] {
  const out = [0, 1, 2].map(() => new Float32Array(w * h))
  let weight = new Float32Array(w * h)
  let total = 0
  for (let i = 0; i < weight.length; i++) {
    const area = ellipse(us[i], vs[i], mouth[0], mouth[1] + 0.05 * mouthW, mouthW * 0.5, mouthW * 0.27, 0.85, 1.05)
    if (area === 0) continue
    const r = img[0][i], g = img[1][i], b = img[2][i]
    const y = luma(r, g, b)
    // Răng gần như không đỏ; môi và lợi thì đỏ rõ dù sáng hay tối.
    weight[i] = area * (1 - smoothstep(0.1, 0.19, (r - g) / Math.max(1, y))) * smoothstep(0.6, 0.85, y / skinY)
    total += weight[i]
  }
  // Vài điểm sáng trên son bóng không phải là răng.
  if (total < 0.012 * (mouthW * f.d) ** 2) return out
  weight = boxBlur(weight, w, h, 1) as Float32Array<ArrayBuffer>
  for (let i = 0; i < weight.length; i++) {
    if (weight[i] < 0.01) continue
    const r = img[0][i], g = img[1][i], b = img[2][i]
    const yellow = Math.max(0, (r + g) / 2 - b)
    const lift = Math.max(0, Math.min(12, 240 - luma(r, g, b)))
    out[0][i] = weight[i] * (lift - yellow * 0.12)
    out[1][i] = weight[i] * lift
    out[2][i] = weight[i] * (lift + yellow * 0.62)
  }
  return out
}

/** Trộn các bản đồ theo mức thanh, cộng vào ảnh đủ cỡ, rồi nắn nét mặt. */
export function apply(rgba: Uint8ClampedArray, w: number, h: number, a: Analysis, amounts: BeautyAmounts): Uint8ClampedArray {
  const [ks, kb, kc, kt] = [amounts.smooth, amounts.blemish, amounts.circles, amounts.teeth].map((v) => Math.min(100, Math.max(0, v)) / 100)
  const k = [ks * (1 - kb), ks * kb, kb, kc, kt]
  let out: Uint8ClampedArray = new Uint8ClampedArray(rgba)
  if (k.some((v) => v > 0) || hasMakeup(amounts)) {
    const maps = [a.smooth, a.smoothClean, a.blemish, a.circles, a.teeth]
    const add = [0, 1, 2].map((c) => {
      const sum = new Float32Array(a.w * a.h)
      maps.forEach((map, j) => {
        if (k[j] > 0) for (let i = 0; i < sum.length; i++) sum[i] += k[j] * map[c][i]
      })
      return sum
    })
    if (hasMakeup(amounts)) addMakeup(add, a.makeup, amounts)
    const sx = a.w / w
    const sy = a.h / h
    for (let y = 0; y < h; y++) {
      const fy = Math.min(a.h - 1, Math.max(0, (y + 0.5) * sy - 0.5))
      const y0 = Math.floor(fy)
      const ty = fy - y0
      const r0 = y0 * a.w
      const r1 = Math.min(a.h - 1, y0 + 1) * a.w
      for (let x = 0; x < w; x++) {
        const fx = Math.min(a.w - 1, Math.max(0, (x + 0.5) * sx - 0.5))
        const x0 = Math.floor(fx)
        const x1 = Math.min(a.w - 1, x0 + 1)
        const tx = fx - x0
        const p = (y * w + x) * 4
        for (let c = 0; c < 3; c++) {
          const s = add[c]
          const v = (s[r0 + x0] * (1 - tx) + s[r0 + x1] * tx) * (1 - ty) + (s[r1 + x0] * (1 - tx) + s[r1 + x1] * tx) * ty
          if (v !== 0) out[p + c] = rgba[p + c] + v
        }
      }
    }
  }
  if (hasShape(amounts)) out = reshapeFace(out, w, h, a.frame, amounts)
  return out
}

function reshapeFace(src: Uint8ClampedArray, w: number, h: number, f: FaceFrame, amounts: BeautyAmounts): Uint8ClampedArray {
  const out = new Uint8ClampedArray(src)
  const shape = faceShape(f)
  const wx = new Float32Array(4)
  const wy = new Float32Array(4)
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      const [u, v] = toFace(f, x, y)
      const [fu, fv] = shapeSource(u, v, shape, amounts)
      const du = (fu - u) * f.d
      const dv = (fv - v) * f.d
      if (Math.abs(du) < 0.01 && Math.abs(dv) < 0.01) continue
      const qx = Math.min(w - 1, Math.max(0, x + du * f.ex[0] + dv * f.ey[0]))
      const qy = Math.min(h - 1, Math.max(0, y + du * f.ex[1] + dv * f.ey[1]))
      const ix = Math.floor(qx)
      const iy = Math.floor(qy)
      cubic(qx - ix, wx)
      cubic(qy - iy, wy)
      const p = (y * w + x) * 4
      for (let c = 0; c < 3; c++) {
        let sum = 0
        for (let j = 0; j < 4; j++) {
          const row = Math.min(h - 1, Math.max(0, iy + j - 1)) * w
          for (let i = 0; i < 4; i++) sum += wy[j] * wx[i] * src[(row + Math.min(w - 1, Math.max(0, ix + i - 1))) * 4 + c]
        }
        out[p + c] = sum
      }
    }
  return out
}

/** Catmull–Rom: nắn xong ảnh không bị nhòe như nội suy tuyến tính. */
function cubic(t: number, out: Float32Array) {
  const t2 = t * t
  const t3 = t2 * t
  out[0] = (-t3 + 2 * t2 - t) / 2
  out[1] = (3 * t3 - 5 * t2 + 2) / 2
  out[2] = (-3 * t3 + 4 * t2 + t) / 2
  out[3] = (t3 - t2) / 2
}
