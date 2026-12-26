import { expect, it } from 'vitest'
import { defaultEdits } from '../editor/edit-stack/defaults'
import { upscaleSignature } from '../upscale/region'
import { NO_BEAUTY } from './core'
import { ONE_TAP_BEAUTY, oneTapEdits } from './one-tap'

it('T18: không có mặt thì chỉ cân màu', () => {
  expect(oneTapEdits(defaultEdits(), { exposure: 0.4 }, 0)).toEqual({ exposure: 0.4 })
  expect(oneTapEdits(defaultEdits(), { exposure: 0.4 }, 2)).toEqual({ exposure: 0.4, beauty: ONE_TAP_BEAUTY })
})

it('T19: không đụng cắt ảnh, vùng chọn, vết xóa, bộ màu; giữ thanh đã chỉnh tay, bù thanh còn ở 0', () => {
  const mine = { ...defaultEdits(), beauty: { ...NO_BEAUTY, smooth: 10, slim: 30 } }
  const foreign = { exposure: 1, crop: mine.crop, masks: [], retouch: [], look: { id: 'vivid', strength: 100 } }
  expect(oneTapEdits(mine, foreign, 1)).toEqual({ exposure: 1, beauty: { ...ONE_TAP_BEAUTY, smooth: 10, slim: 30 } })
})

it('T13: đổi mức làm đẹp thì ảnh làm nét phải dựng lại', () => {
  const a = defaultEdits()
  expect(upscaleSignature({ ...a, beauty: ONE_TAP_BEAUTY })).not.toBe(upscaleSignature(a))
})
