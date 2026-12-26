export interface BeautyAmounts {
  /* Da và răng, 0..100. */
  smooth: number
  blemish: number
  circles: number
  teeth: number
  /** Sáng da. */
  bright: number
  /* Nét mặt. slim, eyes, nose 0..100; chin, mouth −100..100. */
  slim: number
  eyes: number
  nose: number
  chin: number
  mouth: number
  /* Trang điểm, 0..100. */
  sparkle: number
  lips: number
  blush: number
  contour: number
  /** Thứ tự màu trong LIP_COLORS và BLUSH_COLORS. Tự nó không đổi gì trên ảnh. */
  lipColor: number
  blushColor: number
}

export const NO_BEAUTY: BeautyAmounts = {
  smooth: 0, blemish: 0, circles: 0, teeth: 0, bright: 0,
  slim: 0, eyes: 0, nose: 0, chin: 0, mouth: 0,
  sparkle: 0, lips: 0, blush: 0, contour: 0, lipColor: 0, blushColor: 0,
}

export type BeautyKey = Exclude<keyof BeautyAmounts, 'lipColor' | 'blushColor'>
export const BEAUTY_KEYS = (Object.keys(NO_BEAUTY) as (keyof BeautyAmounts)[]).filter(
  (k): k is BeautyKey => k !== 'lipColor' && k !== 'blushColor',
)

export interface Tint { name: string; rgb: [number, number, number] }

export const LIP_COLORS: Tint[] = [
  { name: 'Hồng đào', rgb: [226, 112, 108] },
  { name: 'Đỏ tươi', rgb: [200, 30, 44] },
  { name: 'Đỏ gạch', rgb: [168, 62, 46] },
  { name: 'Hồng đất', rgb: [184, 98, 96] },
  { name: 'Cam san hô', rgb: [232, 98, 74] },
  { name: 'Hồng sen', rgb: [214, 60, 112] },
  { name: 'Đỏ rượu', rgb: [122, 26, 48] },
  { name: 'Nude', rgb: [198, 132, 112] },
]

export const BLUSH_COLORS: Tint[] = [
  { name: 'Hồng phấn', rgb: [240, 130, 140] },
  { name: 'Đào', rgb: [244, 146, 112] },
  { name: 'Đỏ mận', rgb: [204, 82, 104] },
  { name: 'Cam đất', rgb: [214, 122, 84] },
]

export const hasBeauty = (b: BeautyAmounts | undefined | null): boolean => Boolean(b && BEAUTY_KEYS.some((k) => b[k] !== 0))

/** Bản lưu cũ thiếu mục, và số từ file ngoài thì phải kiểm. */
export function cleanBeauty(from: Partial<BeautyAmounts> | undefined): BeautyAmounts {
  const out = { ...NO_BEAUTY }
  for (const key of Object.keys(out) as (keyof BeautyAmounts)[]) {
    const v = Number(from?.[key])
    if (!Number.isFinite(v)) continue
    if (key === 'lipColor') out[key] = Math.min(LIP_COLORS.length - 1, Math.max(0, Math.round(v)))
    else if (key === 'blushColor') out[key] = Math.min(BLUSH_COLORS.length - 1, Math.max(0, Math.round(v)))
    else out[key] = Math.min(100, Math.max(key === 'chin' || key === 'mouth' ? -100 : 0, v))
  }
  return out
}
