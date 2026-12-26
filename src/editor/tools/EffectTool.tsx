import { formatPlain, Slider } from '../../app/ui/Slider'
import { EFFECTS, paintEffect } from '../../decor/effects'
import { useEditor } from '../edit-stack/store'

const swatch = (id: string) => (canvas: HTMLCanvasElement | null) => {
  const c = canvas?.getContext('2d')
  if (!c || !canvas) return
  const { width: w, height: h } = canvas
  const g = c.createLinearGradient(0, 0, w, h)
  g.addColorStop(0, '#39424d')
  g.addColorStop(1, '#1c2026')
  c.fillStyle = g
  c.fillRect(0, 0, w, h)
  paintEffect(c, id, w, h, 100, 0, 1)
}

export function EffectTool() {
  const decor = useEditor((s) => s.edits.decor)
  const update = useEditor((s) => s.update)
  const change = (patch: Partial<typeof decor>, key: string) => update({ decor: { ...useEditor.getState().edits.decor, ...patch } }, key)
  return (
    <div className="tool">
      <div className="tool__columns">
        <section className="tool__group">
          <div className="effects">
            <button className="effects__item" data-active={!decor.effect || undefined} aria-pressed={!decor.effect} onClick={() => change({ effect: null }, 'effect-pick')}>
              <span className="effects__none" aria-hidden />
              <span>Không</span>
            </button>
            {EFFECTS.map((e) => (
              <button key={e.id} className="effects__item" data-active={decor.effect === e.id || undefined} aria-pressed={decor.effect === e.id} onClick={() => change({ effect: e.id }, 'effect-pick')}>
                <canvas ref={swatch(e.id)} width={144} height={108} />
                <span>{e.name}</span>
              </button>
            ))}
          </div>
          {decor.effect && (
            <>
              <Slider label="Độ mạnh" format={formatPlain} value={decor.effectStrength} min={0} max={100} resetTo={70} onChange={(v) => change({ effectStrength: v }, 'effect-strength')} />
              <div className="decor__buttons">
                <button className="button" onClick={() => change({ effectTurn: (decor.effectTurn + 1) % 4 }, `effect-turn-${Date.now()}`)}>Xoay 90°</button>
                <button className="button" onClick={() => change({ effectSeed: decor.effectSeed + 1 }, `effect-seed-${Date.now()}`)}>Đổi cách xếp</button>
              </div>
            </>
          )}
        </section>
      </div>
    </div>
  )
}
