import { formatPlain, Slider } from '../../app/ui/Slider'
import { applyMat3Point, buildUprightTransform } from '../gpu/transform'
import { useEditor } from '../edit-stack/store'
import { useReshapeUi } from '../../reshape/ui'
import type { Stretch, WarpMode } from '../../reshape/warp'

const MODES: [WarpMode | 'stretch', string, string][] = [
  ['push', 'Đẩy', 'Kéo trên ảnh để đẩy vùng dưới cọ: eo, tay, tóc, quần áo.'],
  ['pinch', 'Thu nhỏ', 'Chạm hoặc quét để thu nhỏ chỗ dưới cọ.'],
  ['bloat', 'Phóng to', 'Chạm hoặc quét để làm chỗ dưới cọ to ra.'],
  ['restore', 'Trả lại', 'Quét lên chỗ đã nắn để đưa về như ảnh gốc.'],
  ['stretch', 'Kéo chân', 'Đặt vạch trên ở hông, vạch dưới ở gót, rồi kéo thanh. Phần trên dời lên, nên cần chừa chỗ trống trên đầu.'],
]

/** Hai vạch mặc định theo chiều đang nhìn, để ảnh đã xoay vẫn kéo đúng hướng. */
function placeLines(): Stretch {
  const { photo, edits } = useEditor.getState()
  const base: Stretch = { axis: 'y', head: 0.5, feet: 0.92, amount: 0 }
  if (!photo) return base
  const m = buildUprightTransform(photo.meta.width, photo.meta.height, edits.crop, edits.perspective)
  const [au, av] = applyMat3Point(m, 0.5, 0.5)
  const [bu, bv] = applyMat3Point(m, 0.5, 0.92)
  const axis = Math.abs(bv - av) >= Math.abs(bu - au) ? 'y' : 'x'
  return { axis, head: axis === 'y' ? av : au, feet: axis === 'y' ? bv : bu, amount: 0 }
}
/** Đổi cọ; chọn Kéo chân lần đầu thì đặt sẵn hai vạch. */
export function pickReshape(mode: WarpMode | 'stretch') {
  useReshapeUi.getState().set({ mode })
  const { edits, update } = useEditor.getState()
  if (mode === 'stretch' && !edits.reshape.stretch) update({ reshape: { ...edits.reshape, stretch: placeLines() } }, 'reshape-stretch-open')
}

export function ReshapeTool() {
  const reshape = useEditor((s) => s.edits.reshape)
  const update = useEditor((s) => s.update)
  const { mode, size, strength, set } = useReshapeUi()
  const hint = MODES.find(([id]) => id === mode)![2]

  return (
    <div className="tool">
      <div className="tool__columns">
        <section className="tool__group">
          <div className="segmented segmented--wrap">
            {MODES.map(([id, label]) => (
              <button key={id} className="segmented__item" data-active={mode === id || undefined} aria-pressed={mode === id} onClick={() => pickReshape(id)}>
                {label}
              </button>
            ))}
          </div>
          <p className="tool__hint">{hint}</p>
          {mode === 'stretch' ? (
            <Slider
              label="Dài thêm" format={formatPlain} value={reshape.stretch?.amount ?? 0} min={0} max={100} resetTo={0}
              onChange={(amount) => update({ reshape: { ...reshape, stretch: { ...(reshape.stretch ?? placeLines()), amount } } }, 'reshape-stretch')}
            />
          ) : (
            <>
              <Slider label="Cỡ cọ" format={formatPlain} value={Math.round(size * 200)} min={4} max={100} resetTo={24} onChange={(v) => set({ size: v / 200 })} />
              <Slider label="Lực" format={formatPlain} value={strength} min={5} max={100} resetTo={60} onChange={(v) => set({ strength: v })} />
            </>
          )}
        </section>
      </div>
    </div>
  )
}
