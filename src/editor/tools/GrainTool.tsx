import { useEditor } from '../edit-stack/store'
import { ControlSlider, FILM } from './controls'
import { getLook } from '../presets/catalogue'

export function GrainTool() {
  const edits = useEditor((s) => s.edits)
  const look = getLook(edits.look.id)

  return (
    <div className="tool">
      <div className="tool__columns">
        <section className="tool__group">
          <header className="tool__group-head">
            <span>Grain</span>
            {look && !look.custom && (
              <span className="tool__note">{look.name} defaults applied</span>
            )}
          </header>
          <ControlSlider control={FILM.grain} label="Amount" />
          <ControlSlider control={FILM.size} label="Size" />
        </section>

        <section className="tool__group">
          <header className="tool__group-head">
            <span>Glow</span>
          </header>
          <ControlSlider control={FILM.glow} label="Amount" />
          <p className="tool__hint">
            A soft, dreamy bloom over the whole picture, like a mist filter on the
            lens. Light spills from the bright areas while the shadows keep their depth.
          </p>
        </section>

        <section className="tool__group">
          <header className="tool__group-head">
            <span>Halation</span>
          </header>
          <ControlSlider control={FILM.halation} label="Amount" />
          <p className="tool__hint">
            The warm glow film gets around a bright light, from the red layer scattering
            deepest in the emulsion. Strongest where highlights meet shadow.
          </p>
        </section>

        <section className="tool__group">
          <header className="tool__group-head">
            <span>Vignette</span>
          </header>
          <ControlSlider control={FILM.vignette} label="Amount" />
          <p className="tool__hint">
            Positive darkens the corners, negative lifts them.
          </p>
        </section>
      </div>
    </div>
  )
}
