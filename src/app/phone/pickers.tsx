import { Slider, formatPlain } from '../ui/Slider'
import { useEditor } from '../../editor/edit-stack/store'
import type { EditState } from '../../editor/edit-stack/types'
import { BeautyTints, CONTROLS, useBeautyUi, useFaces } from '../../editor/tools/BeautyTool'
import { COLOUR, ControlSlider, FILM, NOISE, SHARPNESS, TONE, type Control } from '../../editor/tools/controls'
import { PickWhite, useAutoTone } from '../../editor/tools/LightTool'
import { SliderPicker, type Pick } from './SliderPicker'

const toPicks = (controls: Control[], edits: EditState): Pick[] =>
  controls.map((c) => ({
    id: c.field,
    label: c.label,
    glyph: c.glyph,
    changed: edits[c.field] !== c.resetTo,
    disabled: c.disabled?.(edits),
    control: <ControlSlider control={c} />,
  }))

export function LightPicker() {
  const edits = useEditor((s) => s.edits)
  const auto = useAutoTone()
  return (
    <SliderPicker
      label="Điều chỉnh"
      picks={toPicks([...TONE, ...COLOUR], edits)}
      note={
        <div className="picker__actions">
          <button className="link-button" onClick={auto}>Cân sáng tự động</button>
          <PickWhite />
        </div>
      }
    />
  )
}

export function DetailPicker() {
  const edits = useEditor((s) => s.edits)
  return <SliderPicker label="Độ nét" picks={toPicks([...SHARPNESS, ...NOISE], edits)} />
}

export function FilmPicker() {
  const edits = useEditor((s) => s.edits)
  return <SliderPicker label="Phim" picks={toPicks(Object.values(FILM), edits)} />
}

export function BeautyPicker() {
  const group = useBeautyUi((s) => s.group)
  const beauty = useEditor((s) => s.edits.beauty)
  const update = useEditor((s) => s.update)
  const { none, status } = useFaces()
  const picks: Pick[] = CONTROLS.filter((c) => c.group === group).map(({ key, label, glyph, min = 0 }) => ({
    id: key,
    label,
    glyph,
    changed: beauty[key] !== 0,
    disabled: none,
    control: (
      <>
        <Slider
          label={label} value={beauty[key]} min={min} max={100} origin={0} resetTo={0} disabled={none} format={(v) => formatPlain(v)}
          onChange={(v) => update({ beauty: { ...useEditor.getState().edits.beauty, [key]: v } }, `beauty-${key}`)}
        />
        <BeautyTints control={key} disabled={none} />
      </>
    ),
  }))
  return <SliderPicker key={group} label="Làm đẹp" picks={picks} note={<p className="picker__status" role="status">{status}</p>} />
}
