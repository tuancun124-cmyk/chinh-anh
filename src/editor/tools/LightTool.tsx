import { useEditor } from '../edit-stack/store'
import { COLOUR, ControlSlider, TONE } from './controls'
import { autoAdjust } from './auto'
import { IconDropper } from '../../app/ui/icons'

/** Cân sáng tự động, dùng chung cho cả hai giao diện. */
export function useAutoTone() {
  const edits = useEditor((s) => s.edits)
  const update = useEditor((s) => s.update)
  const histogram = useEditor((s) => s.histogram)
  const toast = useEditor((s) => s.toast)
  return () => {
    if (!histogram) {
      toast('Waiting for the histogram — try again in a moment', 'error')
      return
    }
    update(autoAdjust(edits, histogram), 'auto')
  }
}

/** Click something that should be grey and the two sliders are set together. */
export function PickWhite() {
  const wbPicking = useEditor((s) => s.wbPicking)
  const setWbPicking = useEditor((s) => s.setWbPicking)
  const photo = useEditor((s) => s.photo)
  return (
    <button
      className="link-button link-button--icon"
      data-on={wbPicking || undefined}
      aria-pressed={wbPicking}
      disabled={!photo}
      onClick={() => setWbPicking(!wbPicking)}
      title="Click a spot in the photo that should be neutral — a grey card, a white wall — to set the white balance from it (Esc to stop)"
    >
      <IconDropper size={14} />
      {wbPicking ? 'Click a neutral…' : 'Pick white'}
    </button>
  )
}

export function LightTool() {
  const onAuto = useAutoTone()

  return (
    <div className="tool">
      <div className="tool__columns">
        <section className="tool__group">
          <header className="tool__group-head">
            <span>Tone</span>
            <button className="link-button" onClick={onAuto}>
              Auto
            </button>
          </header>
          {TONE.map((c) => <ControlSlider key={c.field} control={c} />)}
        </section>

        <section className="tool__group">
          <header className="tool__group-head">
            <span>Colour</span>
            <PickWhite />
          </header>
          {COLOUR.map((c) => <ControlSlider key={c.field} control={c} />)}
          <p className="tool__hint">
            <strong>Dynamic range</strong> opens shadows and holds highlights by reading the
            area around each pixel rather than the pixel alone, so a face in shadow can lift
            without the sky behind it lifting too.
          </p>
          <p className="tool__hint">
            Double-click or alt-click any slider to put it back where it started.
          </p>
        </section>
      </div>
    </div>
  )
}
