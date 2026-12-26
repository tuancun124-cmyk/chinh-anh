import { useEffect, useRef } from 'react'
import { useEditor } from '../../editor/edit-stack/store'
import { getTool } from '../../editor/tools/registry'
import { Glyph } from '../ui/glyphs'
import { IconSparkle } from '../ui/icons'
import { isEntryDirty, launch, ONE_TAP, TABS, useMenu } from './menu'
import { StageBar } from './StageBar'

/**
 * Hàng nhóm rồi hàng biểu tượng, chỉ hiện khi chưa mở công cụ nào. Mở một mục
 * thì cả khối này nhường chỗ cho khay của mục đó, như EPIK và Wink.
 */
export function PhoneTabs() {
  const meta = useEditor((s) => s.photo?.meta ?? null)
  const edits = useEditor((s) => s.edits)
  const busy = useEditor((s) => s.oneTapBusy)
  const { tab, entry } = useMenu()
  const strip = useRef<HTMLDivElement>(null)
  const current = TABS.find((t) => t.id === tab)!
  const entries = current.entries.filter((e) => getTool(e.tool)!.available?.(meta) ?? true)

  // Đóng công cụ thì quay về đúng chỗ vừa bấm, không phải cuộn tìm lại.
  useEffect(() => {
    const el = strip.current
    if (!el) return
    const at = el.querySelector<HTMLElement>(`[data-entry="${entry}"]`)
    el.scrollLeft = at ? at.offsetLeft - (el.clientWidth - at.offsetWidth) / 2 : 0
  }, [tab, entry])

  return (
    <nav className="phone-tabs" aria-label="Tools">
      <StageBar />
      <div className="phone-tabs__groups" role="group" aria-label="Nhóm công cụ">
        {TABS.map((t) => (
          <button key={t.id} className="phone-tabs__group" data-active={t.id === tab || undefined} aria-pressed={t.id === tab} onClick={() => useMenu.setState({ tab: t.id })}>
            {t.label}
          </button>
        ))}
      </div>
      <div className="icon-strip phone-tabs__tools" ref={strip}>
        {tab === 'beauty' && (
          <button className="icon-strip__item icon-strip__item--hero" onClick={() => launch(ONE_TAP)} disabled={busy} aria-label="Làm đẹp 1 chạm">
            {busy ? <span className="spinner" /> : <IconSparkle size={24} />}
            <span>1 chạm</span>
          </button>
        )}
        {entries.map((e) => {
          const { Icon } = getTool(e.tool)!
          return (
            <button key={e.id} className="icon-strip__item" data-entry={e.id} onClick={() => launch(e.id)}>
              {e.glyph ? <Glyph name={e.glyph} size={24} /> : <Icon size={24} />}
              <span>{e.label}</span>
              {isEntryDirty(e, edits) && <i className="icon-strip__dot" aria-label="has edits" />}
            </button>
          )
        })}
      </div>
    </nav>
  )
}
