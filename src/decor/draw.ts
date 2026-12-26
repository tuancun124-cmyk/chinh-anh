import type { FrameLayout } from '../editor/gpu/transform'
import { paintEffect, type Ctx } from './effects'
import { SHAPES_BY_ID } from './stickers'
import { hasEffect, hasMatStyle, type DecorItem, type DecorState, type DrawItem, type TextItem } from './types'

/** Tranh cả khung và ảnh nằm ở đâu trong đó, pixel. */
export interface DecorLayout {
  width: number
  height: number
  x: number
  y: number
  w: number
  h: number
}

/** Từ khung viền của app sang vị trí ảnh. */
export function decorLayout(frame: FrameLayout | null | undefined, width: number, height: number): DecorLayout {
  if (!frame) return { width, height, x: 0, y: 0, w: width, h: height }
  return { width: frame.width, height: frame.height, x: frame.inset.left, y: frame.inset.top, w: frame.photo.width, h: frame.photo.height }
}

export const FONTS: { id: string; name: string; css: string }[] = [
  { id: 'times', name: 'Times', css: '"Times New Roman", Times, serif' },
  { id: 'sans', name: 'Không chân', css: '"Helvetica Neue", "Segoe UI", Arial, sans-serif' },
  { id: 'georgia', name: 'Georgia', css: 'Georgia, "Times New Roman", serif' },
  { id: 'black', name: 'Đậm nét', css: '"Avenir Next Condensed", "Arial Narrow", Impact, "Arial Black", sans-serif' },
  { id: 'round', name: 'Mềm', css: '"Chalkboard SE", "Comic Sans MS", "Trebuchet MS", sans-serif' },
  { id: 'script', name: 'Viết tay', css: '"Snell Roundhand", "Segoe Script", "Brush Script MT", cursive' },
  { id: 'mono', name: 'Máy chữ', css: '"Courier New", Courier, monospace' },
]
const fontCss = (id: string) => (FONTS.find((f) => f.id === id) ?? FONTS[0]).css

const LINE = 1.22

interface TextBlock { lines: string[]; font: string; px: number; w: number; h: number }

let ruler: Ctx | null = null
function rulerCtx(): Ctx {
  if (!ruler) ruler = (typeof OffscreenCanvas !== 'undefined' ? new OffscreenCanvas(8, 8) : document.createElement('canvas')).getContext('2d') as Ctx
  return ruler
}

function textBlock(item: TextItem, px: number): TextBlock {
  const c = rulerCtx()
  // Đo ở một cỡ cố định rồi nhân lên, để màn hình và ảnh xuất ra xuống dòng, căn lề như nhau.
  c.font = `${item.italic ? 'italic ' : ''}${item.bold ? '700' : '400'} 100px ${fontCss(item.font)}`
  const lines = item.text.split('\n')
  const w = Math.max(20, ...lines.map((l) => c.measureText(l).width))
  return {
    lines, px, w: (w / 100) * px, h: lines.length * LINE * px,
    font: `${item.italic ? 'italic ' : ''}${item.bold ? '700' : '400'} ${px}px ${fontCss(item.font)}`,
  }
}

/** Bề ngang và cao của một món, pixel, trước khi xoay. Dùng để chạm trúng và vẽ khung chọn. */
export function itemSize(item: DecorItem, photoW: number, photoH: number): { w: number; h: number } {
  const short = Math.min(photoW, photoH)
  if (item.kind === 'text') {
    const b = textBlock(item, item.size * short)
    return { w: b.w + b.px * 0.5, h: b.h + b.px * 0.2 }
  }
  if (item.kind === 'sticker') return { w: item.size * short, h: item.size * short }
  return { w: 0, h: 0 }
}

function readable(hex: string): string {
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16))
  return 0.299 * r + 0.587 * g + 0.114 * b > 150 ? '#111111' : '#ffffff'
}

function drawText(c: Ctx, item: TextItem, short: number) {
  const b = textBlock(item, item.size * short)
  c.font = b.font
  c.textBaseline = 'middle'
  c.textAlign = item.align
  c.lineJoin = 'round'
  const x = item.align === 'left' ? -b.w / 2 : item.align === 'right' ? b.w / 2 : 0
  const each = (f: (line: string, y: number) => void) => b.lines.forEach((l, i) => f(l, (i - (b.lines.length - 1) / 2) * LINE * b.px))
  const fill = () => each((l, y) => c.fillText(l, x, y))
  if (item.style === 'box') {
    c.fillStyle = item.color2
    c.beginPath()
    c.roundRect(-b.w / 2 - b.px * 0.25, -b.h / 2 - b.px * 0.1, b.w + b.px * 0.5, b.h + b.px * 0.2, b.px * 0.18)
    c.fill()
  }
  if (item.style === 'outline') {
    c.strokeStyle = item.color2
    c.lineWidth = b.px * 0.14
    each((l, y) => c.strokeText(l, x, y))
  }
  if (item.style === 'shadow') {
    c.shadowColor = item.color2
    c.shadowBlur = b.px * 0.12
    c.shadowOffsetX = b.px * 0.05
    c.shadowOffsetY = b.px * 0.06
  }
  if (item.style === 'neon') {
    c.shadowColor = item.color2
    c.fillStyle = item.color
    for (const k of [0.5, 0.28, 0.12]) { c.shadowBlur = b.px * k; fill() }
  }
  c.fillStyle = item.color
  fill()
}

function drawStroke(c: Ctx, item: DrawItem, lay: DecorLayout) {
  const short = Math.min(lay.w, lay.h)
  const width = Math.max(0.5, item.size * short)
  const p = item.points
  const at = (i: number): [number, number] => [lay.x + p[i] * lay.w, lay.y + p[i + 1] * lay.h]
  c.save()
  c.globalAlpha = (item.opacity / 100) * (item.style === 'marker' ? 0.45 : 1)
  c.lineCap = item.style === 'marker' ? 'butt' : 'round'
  c.lineJoin = 'round'
  c.strokeStyle = item.color
  c.lineWidth = item.style === 'marker' ? width * 2.4 : width
  if (item.style === 'dash') c.setLineDash([width * 0.01, width * 2.1])
  c.beginPath()
  c.moveTo(...at(0))
  if (p.length === 2) c.lineTo(at(0)[0] + 0.01, at(0)[1])
  // Nối qua trung điểm: tay vẽ gãy khúc thành nét cong.
  for (let i = 2; i + 3 < p.length; i += 2) {
    const [x, y] = at(i)
    const [nx, ny] = at(i + 2)
    c.quadraticCurveTo(x, y, (x + nx) / 2, (y + ny) / 2)
  }
  if (p.length > 2) c.lineTo(...at(p.length - 2))
  if (item.style === 'neon') {
    c.shadowColor = item.color
    for (const k of [3, 1.4]) { c.shadowBlur = width * k; c.stroke() }
    c.shadowBlur = 0
    c.strokeStyle = '#ffffff'
    c.lineWidth = width * 0.45
  }
  c.stroke()
  c.restore()
}

export function drawItem(c: Ctx, item: DecorItem, lay: DecorLayout) {
  if (item.kind === 'draw') { drawStroke(c, item, lay); return }
  const short = Math.min(lay.w, lay.h)
  c.save()
  c.translate(lay.x + item.x * lay.w, lay.y + item.y * lay.h)
  c.rotate((item.angle * Math.PI) / 180)
  c.globalAlpha = item.opacity / 100
  if (item.kind === 'text') drawText(c, item, short)
  else {
    const px = item.size * short
    const shape = SHAPES_BY_ID.get(item.sticker)
    if (shape) { c.scale(px, px); shape.paint(c, item.color) }
    else {
      c.font = `${px * 0.82}px "Apple Color Emoji", "Segoe UI Emoji", "Noto Color Emoji", sans-serif`
      c.textAlign = 'center'
      c.textBaseline = 'middle'
      c.fillStyle = readable('#000000')
      c.fillText(item.sticker, 0, px * 0.04)
    }
  }
  c.restore()
}

const MAT_EDGE = 40

/** Bản mờ của ảnh, phủ kín cả khung. Tự làm mờ vì Safari không có bộ lọc blur trên canvas. */
function blurred(base: CanvasImageSource, lay: DecorLayout): HTMLCanvasElement | OffscreenCanvas {
  const k = MAT_EDGE / Math.max(lay.width, lay.height)
  const w = Math.max(4, Math.round(lay.width * k))
  const h = Math.max(4, Math.round(lay.height * k))
  const small = typeof OffscreenCanvas !== 'undefined' ? new OffscreenCanvas(w, h) : Object.assign(document.createElement('canvas'), { width: w, height: h })
  const c = small.getContext('2d', { willReadFrequently: true }) as Ctx
  const zoom = Math.max(lay.width / lay.w, lay.height / lay.h)
  const sw = lay.width / zoom
  const sh = lay.height / zoom
  c.imageSmoothingQuality = 'high'
  c.drawImage(base, lay.x + (lay.w - sw) / 2, lay.y + (lay.h - sh) / 2, sw, sh, 0, 0, w, h)
  const img = c.getImageData(0, 0, w, h)
  for (let pass = 0; pass < 3; pass++)
    for (const [step, len, lines, hop] of [[4, w, h, w * 4], [w * 4, h, w, 4]] as const) {
      const row = new Float32Array(len * 3)
      for (let l = 0; l < lines; l++) {
        for (let i = 0; i < len; i++) for (let ch = 0; ch < 3; ch++) row[i * 3 + ch] = img.data[l * hop + i * step + ch]
        for (let i = 0; i < len; i++)
          for (let ch = 0; ch < 3; ch++) {
            let sum = 0
            for (let o = -2; o <= 2; o++) sum += row[Math.min(len - 1, Math.max(0, i + o)) * 3 + ch]
            // Tối đi một chút để ảnh chính nổi lên.
            img.data[l * hop + i * step + ch] = (sum / 5) * (pass === 2 && step !== 4 ? 0.86 : 1)
          }
      }
    }
  c.putImageData(img, 0, 0)
  return small
}

/**
 * Vẽ phần trang trí lên `c`. `base` là ảnh đã chỉnh, cùng cỡ với khung; nó chỉ
 * được đọc để làm nền mờ.
 */
export function drawDecor(
  c: Ctx, base: CanvasImageSource, lay: DecorLayout, decor: DecorState,
  options: { matColor: string; time?: number; skip?: string } = { matColor: '#ffffff' },
) {
  const radius = (Math.min(100, Math.max(0, decor.round)) / 100) * 0.5 * Math.min(lay.w, lay.h)
  if (hasMatStyle(decor)) {
    c.save()
    c.beginPath()
    c.rect(0, 0, lay.width, lay.height)
    c.roundRect(lay.x, lay.y, lay.w, lay.h, radius)
    c.clip('evenodd')
    if (decor.blurMat) {
      c.imageSmoothingEnabled = true
      c.imageSmoothingQuality = 'high'
      c.drawImage(blurred(base, lay), 0, 0, lay.width, lay.height)
    } else {
      c.fillStyle = options.matColor
      c.fillRect(0, 0, lay.width, lay.height)
    }
    c.restore()
  }
  if (hasEffect(decor)) {
    c.save()
    c.beginPath()
    c.roundRect(lay.x, lay.y, lay.w, lay.h, radius)
    c.clip()
    c.translate(lay.x, lay.y)
    paintEffect(c, decor.effect!, lay.w, lay.h, decor.effectStrength, decor.effectTurn, decor.effectSeed)
    c.restore()
  }
  for (const item of decor.items) {
    if (item.id === options.skip) continue
    if (options.time !== undefined && item.kind !== 'draw' && ((item.from !== undefined && options.time < item.from) || (item.to !== undefined && options.time > item.to))) continue
    drawItem(c, item, lay)
  }
}
