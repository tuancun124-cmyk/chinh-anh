import { useEditor } from '../editor/edit-stack/store'
import { DecorControls } from './DecorControls'
import { DecorOverlay } from './DecorOverlay'
import type { DecorLayout } from './draw'
import type { DecorItem } from './types'

const setItems = (items: DecorItem[], key: string) => {
  const { edits, update } = useEditor.getState()
  update({ decor: { ...edits.decor, items } }, key)
}

export function PhotoDecorOverlay({ lay }: { lay: DecorLayout }) {
  const items = useEditor((s) => s.edits.decor.items)
  return <DecorOverlay lay={lay} items={items} onItems={setItems} />
}

export function PhotoDecorTool() {
  const items = useEditor((s) => s.edits.decor.items)
  const stamp = () => {
    const at = new Date(useEditor.getState().photo?.meta.shotAt ?? Date.now())
    const two = (n: number) => String(n).padStart(2, '0')
    return `${two(at.getDate())}.${two(at.getMonth() + 1)}.${at.getFullYear()}  ${two(at.getHours())}:${two(at.getMinutes())}`
  }
  return (
    <div className="tool">
      <div className="tool__columns"><DecorControls items={items} onItems={setItems} stamp={stamp} /></div>
    </div>
  )
}
