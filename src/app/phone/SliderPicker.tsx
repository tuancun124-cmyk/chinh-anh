import { useEffect, useRef, useState, type ReactNode } from 'react'
import { Glyph, type GlyphName } from '../ui/glyphs'

export interface Pick {
  id: string
  label: string
  glyph: GlyphName
  changed: boolean
  disabled?: boolean
  /** Thanh kéo, và phần kèm theo nếu có. */
  control: ReactNode
}

/** Một thanh kéo ở trên, hàng biểu tượng ở dưới để đổi sang thanh khác. */
export function SliderPicker({ picks, label, note }: { picks: Pick[]; label: string; note?: ReactNode }) {
  const [id, setId] = useState(picks[0].id)
  const strip = useRef<HTMLDivElement>(null)
  const active = picks.find((p) => p.id === id) ?? picks[0]

  useEffect(() => {
    // Chỉ cuộn ngang trong hàng; scrollIntoView sẽ cuộn dọc cả khay và giấu mất thanh kéo.
    const el = strip.current
    const at = el?.querySelector<HTMLElement>('[data-active]')
    if (el && at) el.scrollTo({ left: at.offsetLeft - (el.clientWidth - at.offsetWidth) / 2, behavior: 'smooth' })
  }, [active.id])

  return (
    <div className="picker">
      <div className="picker__control" key={active.id}>{active.control}</div>
      {note}
      <div className="icon-strip" ref={strip} role="group" aria-label={label}>
        {picks.map((p) => (
          <button
            key={p.id} className="icon-strip__item" data-active={p.id === active.id || undefined}
            aria-pressed={p.id === active.id} disabled={p.disabled} onClick={() => setId(p.id)}
          >
            <Glyph name={p.glyph} size={24} />
            <span>{p.label}</span>
            {p.changed && <i className="icon-strip__dot" aria-label="has edits" />}
          </button>
        ))}
      </div>
    </div>
  )
}
