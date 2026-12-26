import { useRef } from 'react'
import { useEditor } from '../../editor/edit-stack/store'
import { getTool } from '../../editor/tools/registry'
import { IconCheck, IconCross } from '../ui/icons'
import { entryFor, isEntryDirty, resetEntry, useMenu } from './menu'
import { StageBar } from './StageBar'
import { useIsLandscape } from './useLayoutMode'
import { useSheetDrag } from './useSheetDrag'

/**
 * The open tool's controls, under the picture.
 *
 * A flex sibling of the stage rather than something floating over it. The
 * viewport derives fit, pan limits and the crop box's centring from a
 * ResizeObserver on its own box, so a sheet that covered part of the picture
 * without shortening the stage would leave all three aiming at a region behind
 * it. Taking real height costs the picture some room and gets all of that
 * right for nothing.
 *
 * Mục có bảng riêng thì khay cao vừa nội dung; mục dùng bảng gốc thì kéo được
 * ba nấc như trước. Hủy và xong nằm ở đáy, đúng chỗ ngón cái.
 */
export function PhoneSheet() {
  const activeTool = useEditor((s) => s.activeTool)
  const applyTool = useEditor((s) => s.applyTool)
  const discardTool = useEditor((s) => s.discardTool)
  const update = useEditor((s) => s.update)
  const edits = useEditor((s) => s.edits)
  const changed = useEditor((s) => s.toolChanged())
  const entryId = useMenu((s) => s.entry)

  const ref = useRef<HTMLElement>(null)
  const { detent, handlers } = useSheetDrag(ref)
  // No detents on a phone held sideways: the sheet is a column beside the
  // picture there, and resizing it would share an axis with every slider.
  const landscape = useIsLandscape()

  const tool = getTool(activeTool)
  const entry = entryFor(entryId, activeTool)
  if (!tool || !entry) return null
  const fit = Boolean(entry.Body)
  const drag = !fit && !landscape
  const Body = entry.Body ?? tool.Content

  return (
    <section ref={ref} className="phone-sheet" data-entry={entry.id} data-detent={landscape ? 'fixed' : fit ? 'fit' : detent} aria-label={entry.label}>
      <header className="phone-sheet__head">
        <StageBar>
          {/* Cả khoảng giữa là tay nắm, không chỉ vạch 4 điểm. */}
          {drag && <div className="phone-sheet__handle" {...handlers}><span className="phone-sheet__grab" aria-hidden /></div>}
          <button className="link-button phone-sheet__reset" disabled={!isEntryDirty(entry, edits)} onClick={() => update(resetEntry(entry, edits), `reset-${entry.id}`)}>
            Reset
          </button>
        </StageBar>
      </header>

      <div className="phone-sheet__body" key={entry.id}>
        <Body />
      </div>

      <footer className="phone-sheet__foot">
        <button className="phone-sheet__end" onClick={discardTool} aria-label={changed ? 'Discard changes' : 'Close'}><IconCross size={20} /></button>
        <h2 className="phone-sheet__title">{entry.label}</h2>
        <button className="phone-sheet__end phone-sheet__end--apply" onClick={applyTool} aria-label="Apply and close"><IconCheck size={22} /></button>
      </footer>
    </section>
  )
}
