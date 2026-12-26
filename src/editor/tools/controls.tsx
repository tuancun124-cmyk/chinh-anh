import { formatPlain, formatSigned, Slider } from '../../app/ui/Slider'
import type { GlyphName } from '../../app/ui/glyphs'
import { NEUTRAL_TEMPERATURE } from '../edit-stack/defaults'
import { useEditor } from '../edit-stack/store'
import type { EditState } from '../edit-stack/types'

type Field =
  | 'exposure' | 'contrast' | 'highlights' | 'shadows' | 'dynamicRange' | 'whites' | 'blacks'
  | 'temperature' | 'tint' | 'vibrance' | 'saturation'
  | 'clarity' | 'texture' | 'dehaze' | 'sharpen' | 'denoiseLuma' | 'denoiseChroma'
  | 'grain' | 'grainSize' | 'glow' | 'halation' | 'vignette'

/** Một thanh chỉnh. Máy tính xếp chúng thành cột, điện thoại hiện từng cái một. */
export interface Control {
  field: Field
  label: string
  glyph: GlyphName
  /** Khóa lịch sử: kéo liền một mạch chỉ tính là một lần hoàn tác. */
  history: string
  min: number
  max: number
  step?: number
  resetTo: number
  trackGradient?: string
  format?: (v: number) => string
  disabled?: (e: EditState) => boolean
}

const signed = (field: Field, label: string, glyph: GlyphName, history: string = field): Control =>
  ({ field, label, glyph, history, min: -100, max: 100, resetTo: 0 })
const plain = (field: Field, label: string, glyph: GlyphName, history: string = field): Control =>
  ({ field, label, glyph, history, min: 0, max: 100, resetTo: 0, format: (v) => formatPlain(v) })

export const TONE: Control[] = [
  { ...signed('exposure', 'Exposure', 'exposure'), min: -5, max: 5, step: 0.01, format: (v) => formatSigned(v, 0.01) },
  signed('contrast', 'Contrast', 'contrast'),
  signed('highlights', 'Highlights', 'highlights'),
  signed('shadows', 'Shadows', 'shadows'),
  signed('dynamicRange', 'Dynamic range', 'range', 'dynamic-range'),
  signed('whites', 'Whites', 'whites'),
  signed('blacks', 'Blacks', 'blacks'),
]

export const COLOUR: Control[] = [
  {
    ...signed('temperature', 'Warmth', 'warmth'), min: 2000, max: 12000, step: 10, resetTo: NEUTRAL_TEMPERATURE,
    trackGradient: 'linear-gradient(90deg,#3f5a86,#8a7a5e)', format: (v) => `${Math.round(v)}K`,
  },
  { ...signed('tint', 'Tint', 'tint'), trackGradient: 'linear-gradient(90deg,#4b7a4e,#8a5580)' },
  signed('vibrance', 'Vibrance', 'vibrance'),
  signed('saturation', 'Saturation', 'saturation'),
]

export const SHARPNESS: Control[] = [
  signed('clarity', 'Clarity', 'clarity'),
  signed('texture', 'Texture', 'texture'),
  signed('dehaze', 'Dehaze', 'dehaze'),
  plain('sharpen', 'Sharpen', 'sharpen'),
]

export const NOISE: Control[] = [
  plain('denoiseLuma', 'Luma NR', 'noise', 'denoise-luma'),
  plain('denoiseChroma', 'Chroma NR', 'colorNoise', 'denoise-chroma'),
]

export const FILM = {
  grain: plain('grain', 'Hạt phim', 'grain'),
  size: { ...plain('grainSize', 'Cỡ hạt', 'grainSize', 'grain-size'), resetTo: 50, disabled: (e: EditState) => e.grain === 0 },
  glow: plain('glow', 'Sáng mơ', 'glow'),
  halation: plain('halation', 'Quầng đỏ', 'halation'),
  vignette: signed('vignette', 'Tối góc', 'vignette'),
}

export function ControlSlider({ control: c, label = c.label }: { control: Control; label?: string }) {
  const edits = useEditor((s) => s.edits)
  const update = useEditor((s) => s.update)
  return (
    <Slider
      label={label} value={edits[c.field]} min={c.min} max={c.max} step={c.step} resetTo={c.resetTo}
      trackGradient={c.trackGradient} format={c.format} disabled={c.disabled?.(edits)}
      onChange={(v) => update({ [c.field]: v }, c.history)}
    />
  )
}
