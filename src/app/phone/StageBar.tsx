import type { ReactNode } from 'react'
import { useEditor } from '../../editor/edit-stack/store'
import { IconRedo, IconSplit, IconUndo } from '../ui/icons'

/** Hoàn tác, làm lại và so trước/sau: luôn ở ngay dưới ảnh, mở công cụ nào cũng có. */
export function StageBar({ children }: { children?: ReactNode }) {
  const undo = useEditor((s) => s.undo)
  const redo = useEditor((s) => s.redo)
  const canUndo = useEditor((s) => s.canUndo())
  const canRedo = useEditor((s) => s.canRedo())
  const split = useEditor((s) => s.splitCompare)
  const setSplit = useEditor((s) => s.setSplit)
  const cropping = useEditor((s) => s.cropping)

  return (
    <div className="stage-bar">
      <button className="icon-button icon-button--quiet" onClick={undo} disabled={!canUndo} aria-label="Undo"><IconUndo size={20} /></button>
      <button className="icon-button icon-button--quiet" onClick={redo} disabled={!canRedo} aria-label="Redo"><IconRedo size={20} /></button>
      <div className="stage-bar__mid">{children}</div>
      <button
        className="icon-button icon-button--quiet stage-bar__split" onClick={() => setSplit(!split)} disabled={cropping}
        aria-pressed={split} data-on={split || undefined} aria-label="So trước và sau"
      >
        <IconSplit size={20} />
      </button>
    </div>
  )
}
