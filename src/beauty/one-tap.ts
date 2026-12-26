import type { EditState } from '../editor/edit-stack/types'
import { NO_BEAUTY, type BeautyAmounts } from './amounts'

/** Mức nhẹ tay: nhìn khỏe hơn mà vẫn là mình. Không đổi dáng mặt nếu không được yêu cầu. */
export const ONE_TAP_BEAUTY: BeautyAmounts = { ...NO_BEAUTY, smooth: 55, blemish: 90, circles: 50, teeth: 40 }

/** Chỉ những mục này được nút 1 chạm đụng vào, cùng phần làm đẹp. */
const COLOUR = ['exposure', 'contrast', 'highlights', 'shadows', 'whites', 'blacks', 'temperature', 'tint', 'vibrance'] as const

/**
 * Chỉnh sửa của một lần bấm. Cắt ảnh, vùng chọn, vết đã xóa và bộ màu của người
 * dùng không nằm trong kết quả, nên không thể bị đổi. Thanh làm đẹp đã chỉnh tay thì giữ,
 * chỉ bù những thanh còn ở 0.
 */
export function oneTapEdits(current: EditState, colour: Partial<EditState>, faces: number): Partial<EditState> {
  const out: Partial<EditState> = {}
  for (const key of COLOUR) if (colour[key] !== undefined) out[key] = colour[key]
  if (faces > 0) {
    const beauty = { ...current.beauty }
    for (const key of Object.keys(ONE_TAP_BEAUTY) as (keyof BeautyAmounts)[]) if (!beauty[key]) beauty[key] = ONE_TAP_BEAUTY[key]
    out.beauty = beauty
  }
  return out
}
