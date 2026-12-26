import { useMemo, useRef, useState } from 'react'
import { formatPlain, Slider } from '../ui/Slider'
import { useEditor, useRenderEdits } from '../../editor/edit-stack/store'
import { useCustomLooks, useLooksCatalogue } from '../../editor/presets/catalogue'
import { LOOKS } from '../../editor/presets/looks'
import { LOOK_GROUP_LABEL, LOOK_GROUPS, type LookGroup } from '../../editor/presets/types'
import { LooksTool, Swatch, type CanvasMap } from '../../editor/tools/LooksTool'
import { useLookPreviews } from '../../editor/tools/useLookPreviews'

type Shelf = LookGroup | 'mine' | 'all'

/** Bộ lọc xếp một hàng ngang, chia nhóm như EPIK. "Tất cả" mở bảng đầy đủ. */
export function LooksStrip() {
  const look = useEditor((s) => s.edits.look)
  const catalogue = useLooksCatalogue()
  const active = catalogue.find((l) => l.id === look.id) ?? null
  const [shelf, setShelf] = useState<Shelf>(() => (active?.custom ? 'mine' : (LOOKS.find((l) => l.id === look.id)?.group ?? 'selfie')))
  const custom = useCustomLooks()
  const shelves: [Shelf, string][] = [
    ...LOOK_GROUPS.map((g): [Shelf, string] => [g, LOOK_GROUP_LABEL[g]]),
    ...(custom.length ? [['mine', 'Của tôi'] as [Shelf, string]] : []),
    ['all', 'Tất cả'],
  ]

  return (
    <div className="looks-strip">
      <div className="text-tabs" role="group" aria-label="Nhóm bộ lọc">
        {shelves.map(([id, label]) => (
          <button key={id} className="text-tabs__item" data-active={shelf === id || undefined} aria-pressed={shelf === id} onClick={() => setShelf(id)}>
            {label}
          </button>
        ))}
      </div>
      {shelf === 'all' ? <LooksTool /> : <Strip key={shelf} shelf={shelf} />}
    </div>
  )
}

function Strip({ shelf }: { shelf: Exclude<Shelf, 'all'> }) {
  const look = useEditor((s) => s.edits.look)
  const photo = useEditor((s) => s.photo)
  const applyLook = useEditor((s) => s.applyLook)
  const update = useEditor((s) => s.update)
  const renderEdits = useRenderEdits()
  const custom = useCustomLooks()
  const looks = useMemo(() => (shelf === 'mine' ? custom : LOOKS.filter((l) => l.group === shelf)), [shelf, custom])
  const canvases: CanvasMap = useRef(new Map<string, HTMLCanvasElement | null>())
  useLookPreviews(looks, photo?.preview ?? null, photo?.meta.orientation ?? 1, renderEdits, canvases)
  const parametric = custom.find((l) => l.id === look.id)?.custom?.kind === 'parametric'

  return (
    <>
      <Slider
        label="Strength" value={look.strength} min={0} max={100} origin={0} resetTo={100} disabled={!look.id || parametric}
        format={(v) => formatPlain(v)} onChange={(v) => update({ look: { ...look, strength: v } }, 'look-strength')}
      />
      <div className="looks-strip__row">
        <button className="look" data-active={look.id === null || undefined} aria-pressed={look.id === null} onClick={() => applyLook(null)}>
          <span className="look__swatch look__swatch--none" aria-hidden />
          <span className="look__name">None</span>
        </button>
        {looks.map((l) => (
          <button key={l.id} className="look" data-active={look.id === l.id || undefined} aria-pressed={look.id === l.id} onClick={() => applyLook(l.id)}>
            <Swatch look={l} canvases={canvases} />
            <span className="look__name">{l.name}</span>
          </button>
        ))}
      </div>
    </>
  )
}
