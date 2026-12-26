import { AiDenoise } from './AiDenoise'
import { ControlSlider, NOISE, SHARPNESS } from './controls'

export function DetailTool() {
  return (
    <div className="tool">
      <div className="tool__columns">
        <section className="tool__group">
          <header className="tool__group-head">
            <span>Contrast &amp; detail</span>
          </header>
          {SHARPNESS.map((c) => <ControlSlider key={c.field} control={c} />)}
        </section>

        <section className="tool__group">
          <header className="tool__group-head">
            <span>Noise</span>
          </header>
          {NOISE.map((c) => <ControlSlider key={c.field} control={c} />)}
          <p className="tool__hint">
            These read at 100% zoom. Fitted to the window the preview is downsampled, so
            sharpening looks weaker here than in the exported file.
          </p>
        </section>

        <AiDenoise />
      </div>
    </div>
  )
}
