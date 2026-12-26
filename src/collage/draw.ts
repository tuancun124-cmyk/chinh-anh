import type { Ctx } from '../decor/effects'
import type { Cell } from './layouts'

/** Phần ảnh hiện trong ô: phóng 1..4 lần, và dời −1..1 giữa hai mép. */
export interface Fit { zoom: number; px: number; py: number }
export const CENTRE: Fit = { zoom: 1, px: 0, py: 0 }

export interface CollageStyle {
  /** Khoảng cách giữa các ô và viền ngoài, theo cạnh ngắn của tấm ghép. */
  gap: number
  border: number
  /** 0..1 của nửa cạnh ngắn ô. */
  round: number
  color: string
}

/** Ô thật sau khi trừ khoảng cách, pixel. Mép chung chia đôi để mọi khe rộng bằng nhau. */
export function cellRect(c: Cell, W: number, H: number, s: CollageStyle) {
  const short = Math.min(W, H)
  const gap = s.gap * short
  const edge = s.border * short
  const iw = W - 2 * edge
  const ih = H - 2 * edge
  const x0 = edge + c.x * iw + (c.x > 1e-6 ? gap / 2 : 0)
  const y0 = edge + c.y * ih + (c.y > 1e-6 ? gap / 2 : 0)
  const x1 = edge + (c.x + c.w) * iw - (c.x + c.w < 1 - 1e-6 ? gap / 2 : 0)
  const y1 = edge + (c.y + c.h) * ih - (c.y + c.h < 1 - 1e-6 ? gap / 2 : 0)
  return { x: x0, y: y0, w: Math.max(1, x1 - x0), h: Math.max(1, y1 - y0) }
}

/** Phần của ảnh gốc được lấy để phủ kín ô. */
export function sourceRect(imgW: number, imgH: number, w: number, h: number, f: Fit) {
  const k = Math.max(w / imgW, h / imgH) * Math.min(4, Math.max(1, f.zoom))
  const sw = w / k
  const sh = h / k
  const clamp = (v: number) => Math.min(1, Math.max(-1, v))
  return { x: ((imgW - sw) / 2) * (1 + clamp(f.px)), y: ((imgH - sh) / 2) * (1 + clamp(f.py)), w: sw, h: sh }
}

export function drawCollage(c: Ctx, W: number, H: number, cells: Cell[], photos: { bitmap: ImageBitmap; fit: Fit }[], s: CollageStyle) {
  c.fillStyle = s.color
  c.fillRect(0, 0, W, H)
  c.imageSmoothingQuality = 'high'
  cells.forEach((cell, i) => {
    const p = photos[i]
    if (!p) return
    const r = cellRect(cell, W, H, s)
    const from = sourceRect(p.bitmap.width, p.bitmap.height, r.w, r.h, p.fit)
    c.save()
    c.beginPath()
    c.roundRect(r.x, r.y, r.w, r.h, s.round * 0.5 * Math.min(r.w, r.h))
    c.clip()
    c.drawImage(p.bitmap, from.x, from.y, from.w, from.h, r.x, r.y, r.w, r.h)
    c.restore()
  })
}

/** Cạnh dài và tổng số điểm ảnh tối đa: iPhone không cấp nổi canvas quá 16 triệu điểm. */
export function collageSize(ratio: number): { w: number; h: number } {
  const long = 3200
  let w = ratio >= 1 ? long : long * ratio
  let h = ratio >= 1 ? long / ratio : long
  // Dải dài: giữ bề hẹp đủ nét rồi mới tới giới hạn tổng.
  const narrow = Math.min(w, h)
  if (narrow < 1200) { w *= 1200 / narrow; h *= 1200 / narrow }
  const k = Math.min(1, Math.sqrt(15e6 / (w * h)), 16000 / Math.max(w, h))
  return { w: Math.max(1, Math.round(w * k)), h: Math.max(1, Math.round(h * k)) }
}
