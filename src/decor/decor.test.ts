import { describe, expect, it } from 'vitest'
import { defaultEdits } from '../editor/edit-stack/defaults'
import { buildStack } from '../editor/edit-stack/summary'
import { decorLayout } from './draw'
import { EFFECTS, random } from './effects'
import { EMOJI, SHAPES } from './stickers'
import { cleanDecor, hasDecor, NO_DECOR } from './types'

describe('trang trí', () => {
  it('bản lưu cũ hoặc hỏng thành trạng thái dùng được', () => {
    expect(cleanDecor(undefined)).toEqual(NO_DECOR)
    const got = cleanDecor({
      items: [null, { kind: 'text' }, { kind: 'draw', points: [1] }, { kind: 'text', id: 'a', text: 'Tết\nđến', size: 99, color: 'javascript:', angle: 'x' }, { kind: 'sticker', id: 'b', sticker: 'heart', from: 2 }] as never,
      effectStrength: 500, effectTurn: 9,
    })
    expect(got.items).toHaveLength(2)
    expect(got.items[0]).toMatchObject({ text: 'Tết\nđến', size: 3, color: '#ffffff', angle: 0, font: 'times' })
    expect(got.items[1]).toMatchObject({ from: 2 })
    expect(got).toMatchObject({ effectStrength: 100, effectTurn: 3 })
  })
  it('đi qua lưu và mở lại không đổi', () => {
    const d = cleanDecor({ items: [{ kind: 'draw', id: 'n', points: [0.1, 0.2, 0.3, 0.4], size: 0.02, color: '#ff0000', style: 'neon', opacity: 80 }], effect: 'snow', round: 12, blurMat: true })
    expect(cleanDecor(JSON.parse(JSON.stringify(d)))).toEqual(d)
  })
  it('B3: cùng một số thì cùng một dãy, khác số thì khác', () => {
    const take = (s: number) => { const r = random(s); return [r(), r(), r()] }
    expect(take(5)).toEqual(take(5))
    expect(take(5)).not.toEqual(take(6))
    expect(take(5).every((v) => v >= 0 && v < 1)).toBe(true)
  })
  it('không trùng mã', () => {
    for (const list of [EFFECTS.map((e) => e.id), SHAPES.map((s) => s.id), EMOJI]) expect(new Set(list).size).toBe(list.length)
  })
  it('B6: hiện trong danh sách đã chỉnh và tắt được từng phần', () => {
    const e = defaultEdits()
    e.decor = { ...cleanDecor({ items: [{ kind: 'sticker', id: 'b', sticker: 'heart' }] as never }), effect: 'snow', round: 20 }
    const chips = buildStack(e, null as never).filter((c) => ['decor', 'effect', 'mat'].includes(c.id))
    expect(chips.map((c) => c.id)).toEqual(['decor', 'effect', 'mat'])
    const off = chips.reduce((now, c) => ({ ...now, ...c.off!(now) }), e)
    expect(hasDecor(off.decor)).toBe(false)
  })
  it('vị trí ảnh trong khung viền', () => {
    expect(decorLayout(null, 30, 20)).toEqual({ width: 30, height: 20, x: 0, y: 0, w: 30, h: 20 })
    expect(decorLayout({ photo: { width: 10, height: 8 }, width: 16, height: 18, inset: { top: 4, right: 3, bottom: 6, left: 3 }, framed: true }, 16, 18)).toEqual({ width: 16, height: 18, x: 3, y: 4, w: 10, h: 8 })
  })
})
