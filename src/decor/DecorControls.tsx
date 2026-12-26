import type { ReactNode } from 'react'
import { formatPlain, Slider } from '../app/ui/Slider'
import { FONTS } from './draw'
import { EMOJI, SHAPES } from './stickers'
import type { DecorItem, ItemPatch, StickerItem, TextItem, TextStyle } from './types'
import { useDecorUi, type DecorTab } from './ui'

const TABS: [DecorTab, string][] = [['text', 'Chữ'], ['sticker', 'Nhãn dán'], ['draw', 'Vẽ']]
const STYLES: [TextStyle, string][] = [['plain', 'Trơn'], ['outline', 'Viền'], ['shadow', 'Bóng'], ['box', 'Khung'], ['neon', 'Neon']]
const PENS = [['pen', 'Bút'], ['marker', 'Dạ quang'], ['neon', 'Neon'], ['dash', 'Chấm']] as const
const COLORS = ['#ffffff', '#111111', '#e5383b', '#ff8fab', '#ff9f1c', '#ffd60a', '#52b788', '#4cc9f0', '#4361ee', '#9d4edd', '#c69c6d']

function Colors({ label, value, onPick }: { label: string; value: string; onPick: (c: string) => void }) {
  return (
    <div className="decor__field">
      <span className="decor__label">{label}</span>
      <div className="tints" role="radiogroup" aria-label={label}>
        {COLORS.map((c) => (
          <button key={c} className="tint" role="radio" aria-checked={value === c} aria-label={`${label} ${c}`} style={{ background: c }} onClick={() => onPick(c)} />
        ))}
        <input className="tint tint--any" type="color" value={value} aria-label={`${label}: màu khác`} onChange={(e) => onPick(e.target.value)} />
      </div>
    </div>
  )
}

const shapeIcon = (id: string) => (canvas: HTMLCanvasElement | null) => {
  const c = canvas?.getContext('2d')
  if (!c) return
  c.setTransform(1, 0, 0, 1, 0, 0)
  c.clearRect(0, 0, 72, 72)
  c.setTransform(60, 0, 0, 60, 36, 36)
  SHAPES.find((s) => s.id === id)?.paint(c, '#f2eadc')
}

export function DecorControls({ items, onItems, extra, stamp, draw = true }: {
  items: DecorItem[]
  onItems: (items: DecorItem[], key: string) => void
  /** Phần thêm cho món đang chọn: video đặt thời gian hiện ở đây. */
  extra?: (item: TextItem | StickerItem, patch: (p: ItemPatch, key: string) => void) => ReactNode
  /** Chữ của nút đóng dấu ngày giờ. */
  stamp: () => string
  draw?: boolean
}) {
  const { tab, selected, pen, set } = useDecorUi()
  const item = items.find((i): i is TextItem | StickerItem => i.id === selected && i.kind !== 'draw')
  const patch = (p: ItemPatch, key: string) =>
    item && onItems(items.map((i) => (i.id === item.id ? ({ ...i, ...p } as DecorItem) : i)), `decor-${key}-${item.id}`)
  const add = (next: DecorItem) => {
    onItems([...items, next], `decor-add-${next.id}`)
    set({ selected: next.id })
  }
  const text = (over: Partial<TextItem> = {}): TextItem => ({
    kind: 'text', id: crypto.randomUUID(), text: 'Chữ của bạn', x: 0.5, y: 0.5, size: 0.1, angle: 0, opacity: 100,
    font: 'times', color: '#ffffff', color2: '#111111', style: 'shadow', bold: false, italic: false, align: 'center', ...over,
  })
  const sticker = (id: string): StickerItem => ({
    // Lệch nhau một chút để dán liên tiếp không chồng khít lên nhau.
    kind: 'sticker', id: crypto.randomUUID(), sticker: id, color: '#ffffff', size: 0.22, angle: 0, opacity: 100,
    x: 0.5 + ((items.length * 7) % 5 - 2) * 0.05, y: 0.5 + ((items.length * 3) % 5 - 2) * 0.05,
  })
  const order = (dir: 1 | -1) => {
    if (!item) return
    const list = items.filter((i) => i.id !== item.id)
    onItems(dir > 0 ? [...list, item] : [item, ...list], `decor-order-${Date.now()}`)
  }

  const common = item && (
    <>
      <Slider label="Cỡ" format={formatPlain} value={Math.round(item.size * 200)} min={4} max={200} resetTo={item.kind === 'text' ? 20 : 44} onChange={(v) => patch({ size: v / 200 }, 'size')} />
      <Slider label="Xoay" value={Math.round(item.angle)} min={-180} max={180} resetTo={0} onChange={(v) => patch({ angle: v }, 'angle')} />
      <Slider label="Độ đậm" format={formatPlain} value={item.opacity} min={5} max={100} resetTo={100} onChange={(v) => patch({ opacity: v }, 'opacity')} />
      {extra?.(item, patch)}
      <div className="decor__buttons">
        <button className="button" onClick={() => order(1)}>Lên trên</button>
        <button className="button" onClick={() => order(-1)}>Xuống dưới</button>
        <button className="button" onClick={() => add({ ...item, id: crypto.randomUUID(), x: item.x + 0.05, y: item.y + 0.05 })}>Nhân đôi</button>
        <button className="button" onClick={() => { onItems(items.filter((i) => i.id !== item.id), `decor-del-${item.id}`); set({ selected: null }) }}>Xóa</button>
      </div>
    </>
  )

  return (
    <section className="tool__group">
      <div className="segmented">
        {TABS.filter(([id]) => draw || id !== 'draw').map(([id, label]) => (
          <button key={id} className="segmented__item" data-active={tab === id || undefined} aria-pressed={tab === id} onClick={() => set({ tab: id, selected: null })}>
            {label}
          </button>
        ))}
      </div>

      {tab === 'text' && (
        <>
          <div className="decor__buttons">
            <button className="button button--accent" onClick={() => add(text())}>Thêm chữ</button>
            <button className="button" onClick={() => add(text({ text: stamp(), font: 'mono', bold: true, color: '#ff9f1c', color2: '#7a2d00', size: 0.05, x: 0.74, y: 0.93 }))}>Đóng dấu ngày</button>
          </div>
          {item?.kind === 'text' ? (
            <>
              <textarea
                className="decor__text" rows={2} value={item.text} aria-label="Nội dung chữ" maxLength={500}
                onFocus={(e) => item.text === 'Chữ của bạn' && e.currentTarget.select()}
                onChange={(e) => patch({ text: e.target.value }, 'text')}
              />
              <div className="decor__fonts" role="radiogroup" aria-label="Phông chữ">
                {FONTS.map((f) => (
                  <button key={f.id} className="chip" role="radio" aria-checked={item.font === f.id} data-active={item.font === f.id || undefined} style={{ fontFamily: f.css }} onClick={() => patch({ font: f.id }, 'font')}>
                    {f.name}
                  </button>
                ))}
              </div>
              <div className="segmented">
                {STYLES.map(([id, label]) => (
                  <button key={id} className="segmented__item" data-active={item.style === id || undefined} aria-pressed={item.style === id} onClick={() => patch({ style: id }, 'style')}>{label}</button>
                ))}
              </div>
              <div className="segmented">
                <button className="segmented__item" aria-pressed={item.bold} data-active={item.bold || undefined} onClick={() => patch({ bold: !item.bold }, 'bold')}>Đậm</button>
                <button className="segmented__item" aria-pressed={item.italic} data-active={item.italic || undefined} onClick={() => patch({ italic: !item.italic }, 'italic')}>Nghiêng</button>
                {([['left', 'Trái'], ['center', 'Giữa'], ['right', 'Phải']] as const).map(([id, label]) => (
                  <button key={id} className="segmented__item" aria-pressed={item.align === id} data-active={item.align === id || undefined} onClick={() => patch({ align: id }, 'align')}>{label}</button>
                ))}
              </div>
              <Colors label="Màu chữ" value={item.color} onPick={(color) => patch({ color }, 'color')} />
              {item.style !== 'plain' && <Colors label={{ outline: 'Màu viền', shadow: 'Màu bóng', box: 'Màu khung', neon: 'Màu sáng' }[item.style]} value={item.color2} onPick={(color2) => patch({ color2 }, 'color2')} />}
              {common}
            </>
          ) : (
            <p className="tool__hint">Bấm Thêm chữ, hoặc chạm vào chữ có sẵn trên ảnh để sửa. Kéo để dời, kéo nút tròn ở góc để phóng và xoay.</p>
          )}
        </>
      )}

      {tab === 'sticker' && (
        <>
          <div className="stickers">
            {SHAPES.map((s) => (
              <button key={s.id} className="stickers__item" aria-label={s.name} title={s.name} onClick={() => add(sticker(s.id))}>
                <canvas ref={shapeIcon(s.id)} width={72} height={72} />
              </button>
            ))}
            {EMOJI.map((e) => (
              <button key={e} className="stickers__item" aria-label={`Nhãn ${e}`} onClick={() => add(sticker(e))}>{e}</button>
            ))}
          </div>
          {item?.kind === 'sticker' && (
            <>
              {SHAPES.some((s) => s.id === item.sticker) && <Colors label="Màu nhãn" value={item.color} onPick={(color) => patch({ color }, 'color')} />}
              {common}
            </>
          )}
        </>
      )}

      {tab === 'draw' && (
        <>
          <p className="tool__hint">Vẽ thẳng lên ảnh bằng ngón tay hoặc chuột.</p>
          <div className="segmented">
            {PENS.map(([id, label]) => (
              <button key={id} className="segmented__item" data-active={pen.style === id || undefined} aria-pressed={pen.style === id} onClick={() => set({ pen: { ...pen, style: id } })}>{label}</button>
            ))}
          </div>
          <Colors label="Màu bút" value={pen.color} onPick={(color) => set({ pen: { ...pen, color } })} />
          <Slider label="Cỡ bút" format={formatPlain} value={Math.round(pen.size * 1000)} min={2} max={80} resetTo={12} onChange={(v) => set({ pen: { ...pen, size: v / 1000 } })} />
          <div className="decor__buttons">
            <button
              className="button" disabled={!items.some((i) => i.kind === 'draw')}
              onClick={() => { const last = items.map((i) => i.kind).lastIndexOf('draw'); onItems(items.filter((_, i) => i !== last), `decor-undraw-${Date.now()}`) }}
            >Xóa nét cuối</button>
            <button className="button" disabled={!items.some((i) => i.kind === 'draw')} onClick={() => onItems(items.filter((i) => i.kind !== 'draw'), `decor-undraw-${Date.now()}`)}>Xóa hết nét vẽ</button>
          </div>
        </>
      )}
    </section>
  )
}
