import { useEffect, useState } from 'react'
import { Slider, formatPlain } from '../../app/ui/Slider'
import { BLUSH_COLORS, hasBeauty, LIP_COLORS, type BeautyKey, type Tint } from '../../beauty/amounts'
import { facesFor } from '../../beauty/beauty'
import { denoiseFrameKey } from '../../denoise/inline'
import { useEditor } from '../edit-stack/store'
import type { GlyphName } from '../../app/ui/glyphs'
import { create } from 'zustand'

/** Nhóm đang mở; để ngoài component cho trang chủ chọn trước được. */
export const useBeautyUi = create<{ group: Group; setGroup: (group: Group) => void }>((set) => ({
  group: 'skin', setGroup: (group) => set({ group }),
}))

export type Group = 'skin' | 'shape' | 'makeup'
const GROUPS: [Group, string][] = [['skin', 'Da'], ['shape', 'Nét mặt'], ['makeup', 'Trang điểm']]
export const CONTROLS: { group: Group; key: BeautyKey; glyph: GlyphName; label: string; min?: number }[] = [
  { group: 'skin', key: 'smooth', glyph: 'smooth', label: 'Mịn da' },
  { group: 'skin', key: 'blemish', glyph: 'blemish', label: 'Xóa mụn' },
  { group: 'skin', key: 'circles', glyph: 'circles', label: 'Quầng thâm' },
  { group: 'skin', key: 'bright', glyph: 'bright', label: 'Sáng da' },
  { group: 'skin', key: 'teeth', glyph: 'teeth', label: 'Trắng răng' },
  { group: 'shape', key: 'slim', glyph: 'slim', label: 'Thon mặt' },
  { group: 'shape', key: 'eyes', glyph: 'eyes', label: 'Mắt to' },
  { group: 'shape', key: 'nose', glyph: 'nose', label: 'Mũi thon' },
  { group: 'shape', key: 'chin', glyph: 'chin', label: 'Cằm', min: -100 },
  { group: 'shape', key: 'mouth', glyph: 'mouth', label: 'Miệng', min: -100 },
  { group: 'makeup', key: 'lips', glyph: 'lips', label: 'Son môi' },
  { group: 'makeup', key: 'blush', glyph: 'blush', label: 'Má hồng' },
  { group: 'makeup', key: 'contour', glyph: 'contour', label: 'Tạo khối' },
  { group: 'makeup', key: 'sparkle', glyph: 'sparkle', label: 'Sáng mắt' },
]

function Swatches({ label, colors, value, disabled, onPick }: {
  label: string; colors: Tint[]; value: number; disabled: boolean; onPick: (i: number) => void
}) {
  return (
    <div className="tints" role="radiogroup" aria-label={label}>
      {colors.map((c, i) => (
        <button
          key={c.name} className="tint" role="radio" aria-checked={value === i} aria-label={c.name} title={c.name} disabled={disabled}
          style={{ background: `rgb(${c.rgb.join(' ')})` }} onClick={() => onPick(i)}
        />
      ))}
    </div>
  )
}

/** Bảng màu của son và má hồng; thanh khác thì không có gì. */
export function BeautyTints({ control: key, disabled }: { control: BeautyKey; disabled: boolean }) {
  const beauty = useEditor((s) => s.edits.beauty)
  const update = useEditor((s) => s.update)
  if (key !== 'lips' && key !== 'blush') return null
  const lips = key === 'lips'
  return (
    <Swatches
      label={lips ? 'Màu son' : 'Màu má hồng'}
      colors={lips ? LIP_COLORS : BLUSH_COLORS}
      value={lips ? beauty.lipColor : beauty.blushColor}
      disabled={disabled}
      // Chọn màu khi thanh còn ở 0 thì bật luôn, không thì bấm mà chẳng thấy gì.
      onPick={(i) => update({ beauty: { ...beauty, [lips ? 'lipColor' : 'blushColor']: i, [key]: beauty[key] || 60 } }, `beauty-tint-${key}-${i}`)}
    />
  )
}

/** Ảnh có mặt người không, và câu báo cho người dùng. */
export function useFaces() {
  const photo = useEditor((s) => s.photo)
  const frameKey = useEditor((s) => (s.photo ? denoiseFrameKey(s.photo.frameId, s.edits) : ''))
  const [found, setFound] = useState<{ key: string; count: number | null } | null>(null)

  const source = photo?.preview
  const orientation = photo?.meta.orientation
  useEffect(() => {
    if (!source || !orientation) return
    let live = true
    facesFor(source, orientation, frameKey).then(
      (faces) => live && setFound({ key: frameKey, count: faces.length }),
      () => live && setFound({ key: frameKey, count: null }),
    )
    return () => { live = false }
  }, [source, orientation, frameKey])

  const known = found?.key === frameKey ? found : null
  const none = known?.count === 0
  const status = !known
    ? 'Đang tìm khuôn mặt…'
    : known.count === null
      ? 'Không chạy được bộ tìm mặt. Hãy tải lại trang rồi thử lại.'
      : none
        ? 'Không thấy khuôn mặt nào trong ảnh. Mặt cần nhìn thẳng hoặc hơi nghiêng và không quá nhỏ.'
        : `Tìm thấy ${known.count} khuôn mặt`
  return { none, status }
}

export function BeautyTool() {
  const beauty = useEditor((s) => s.edits.beauty)
  const update = useEditor((s) => s.update)
  const peeking = useEditor((s) => s.beautyPeek)
  const setPeek = useEditor((s) => s.setBeautyPeek)
  const oneTap = useEditor((s) => s.beautifyOneTap)
  const busy = useEditor((s) => s.oneTapBusy)
  const { group, setGroup } = useBeautyUi()
  const { none, status } = useFaces()

  // Rời bảng khi đang giữ nút thì không được kẹt ở ảnh gốc.
  useEffect(() => () => setPeek(false), [setPeek])

  return (
    <div className="tool">
      <div className="tool__columns">
        <section className="tool__group">
          <button className="button button--accent beauty__one-tap" onClick={() => void oneTap()} disabled={busy}>
            {busy ? 'Đang làm đẹp…' : 'Làm đẹp 1 chạm'}
          </button>
          <header className="tool__group-head">
            <span role="status" className="beauty__status">{status}</span>
            <button
              className="link-button beauty__peek"
              disabled={!hasBeauty(beauty)}
              aria-pressed={peeking}
              onPointerDown={(e) => { e.currentTarget.setPointerCapture(e.pointerId); setPeek(true) }}
              onPointerUp={() => setPeek(false)}
              onPointerCancel={() => setPeek(false)}
              onKeyDown={(e) => { if (e.key === ' ' || e.key === 'Enter') setPeek(true) }}
              onKeyUp={() => setPeek(false)}
              onBlur={() => setPeek(false)}
              onContextMenu={(e) => e.preventDefault()}
            >
              Giữ để xem ảnh trước
            </button>
          </header>
          <div className="segmented">
            {GROUPS.map(([id, label]) => (
              <button key={id} className="segmented__item" data-active={group === id || undefined} aria-pressed={group === id} onClick={() => setGroup(id)}>
                {label}
              </button>
            ))}
          </div>
          {CONTROLS.filter((c) => c.group === group).map(({ key, label, min = 0 }) => (
            <div key={key} className="beauty__row">
              <Slider
                label={label} value={beauty[key]} min={min} max={100} origin={0} resetTo={0} disabled={none}
                format={(v) => formatPlain(v)}
                onChange={(v) => update({ beauty: { ...useEditor.getState().edits.beauty, [key]: v } }, `beauty-${key}`)}
              />
              <BeautyTints control={key} disabled={none} />
            </div>
          ))}
          {group === 'skin' && <p className="tool__hint">Xóa mụn có thể làm mờ cả nốt ruồi nhỏ. Muốn giữ nốt ruồi thì giảm thanh này và dùng Xóa vết cho từng nốt mụn.</p>}
        </section>
      </div>
    </div>
  )
}
