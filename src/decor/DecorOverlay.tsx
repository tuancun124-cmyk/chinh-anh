import { useEffect, useRef, useState } from 'react'
import { itemSize, type DecorLayout } from './draw'
import type { DecorItem, StickerItem, TextItem } from './types'
import { useDecorUi } from './ui'

type Placed = TextItem | StickerItem
type Point = [number, number]
const r5 = (v: number) => Math.round(v * 1e5) / 1e5
const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v))
const turn = (deg: number) => ((((deg + 180) % 360) + 360) % 360) - 180

/** Chạm để chọn, kéo để dời, hai ngón hoặc nút góc để phóng và xoay, và vẽ tay. Dùng chung cho ảnh và video. */
export function DecorOverlay({ lay, items, onItems, hidden }: {
  lay: DecorLayout
  items: DecorItem[]
  onItems: (items: DecorItem[], key: string) => void
  /** Món đang không hiện ở thời điểm này của video thì không chạm được. */
  hidden?: (item: DecorItem) => boolean
}) {
  const { tab, selected, pen, set } = useDecorUi()
  const fingers = useRef(new Map<number, Point>())
  const gesture = useRef<{ item: Placed; from: Point[]; key: string; corner?: boolean } | null>(null)
  const stroke = useRef<{ id: string; points: number[]; last: Point; key: string } | null>(null)
  const latest = useRef(items)
  latest.current = items
  const [snap, setSnap] = useState<{ x: boolean; y: boolean }>({ x: false, y: false })
  useEffect(() => () => set({ selected: null }), [set])

  const centre = (i: Placed): Point => [lay.x + i.x * lay.w, lay.y + i.y * lay.h]
  const at = (e: React.PointerEvent<Element>): Point => {
    const svg = (e.currentTarget as SVGElement).ownerSVGElement ?? (e.currentTarget as SVGSVGElement)
    const box = svg.getBoundingClientRect()
    return [((e.clientX - box.left) / box.width) * lay.width, ((e.clientY - box.top) / box.height) * lay.height]
  }
  const hit = (p: Point): Placed | null => {
    for (const item of [...items].reverse()) {
      if (item.kind === 'draw' || hidden?.(item)) continue
      const [cx, cy] = centre(item)
      const a = (-item.angle * Math.PI) / 180
      const dx = (p[0] - cx) * Math.cos(a) - (p[1] - cy) * Math.sin(a)
      const dy = (p[0] - cx) * Math.sin(a) + (p[1] - cy) * Math.cos(a)
      const size = itemSize(item, lay.w, lay.h)
      // Món nhỏ vẫn phải bấm trúng được bằng ngón tay.
      if (Math.abs(dx) <= Math.max(22, size.w / 2 + 6) && Math.abs(dy) <= Math.max(22, size.h / 2 + 6)) return item
    }
    return null
  }
  const change = (id: string, patch: Partial<Placed>, key: string) =>
    onItems(latest.current.map((i) => (i.id === id ? ({ ...i, ...patch } as DecorItem) : i)), key)

  /** Đổi số ngón hay bắt đầu cử chỉ mới: tính lại từ vị trí hiện tại để món không nhảy. */
  const restart = (id: string, corner?: boolean) => {
    const item = latest.current.find((i) => i.id === id)
    if (!item || item.kind === 'draw') { gesture.current = null; return }
    gesture.current = { item, from: [...fingers.current.values()], key: gesture.current?.key ?? `decor-move-${Date.now()}`, corner }
  }

  const down = (e: React.PointerEvent<Element>, corner = false) => {
    if (e.pointerType === 'mouse' && e.button !== 0) return
    e.preventDefault()
    e.stopPropagation()
    e.currentTarget.setPointerCapture(e.pointerId)
    const p = at(e)
    if (tab === 'draw') {
      if (!e.isPrimary) return
      const id = crypto.randomUUID()
      const points = [r5((p[0] - lay.x) / lay.w), r5((p[1] - lay.y) / lay.h)]
      stroke.current = { id, points, last: p, key: `decor-draw-${id}` }
      onItems([...items, { kind: 'draw', id, points, opacity: 100, ...pen }], stroke.current.key)
      return
    }
    fingers.current.set(e.pointerId, p)
    if (corner && selected) { restart(selected, true); return }
    if (fingers.current.size > 1) { if (gesture.current) restart(gesture.current.item.id); return }
    const found = hit(p)
    set({ selected: found?.id ?? null, ...(found ? { tab: found.kind } : {}) })
    gesture.current = null
    if (found) restart(found.id)
  }

  const move = (e: React.PointerEvent<Element>) => {
    const p = at(e)
    const s = stroke.current
    if (s) {
      if (!e.isPrimary || Math.hypot(p[0] - s.last[0], p[1] - s.last[1]) < 2.5) return
      s.last = p
      s.points = [...s.points, r5((p[0] - lay.x) / lay.w), r5((p[1] - lay.y) / lay.h)]
      onItems(latest.current.map((i) => (i.id === s.id && i.kind === 'draw' ? { ...i, points: s.points } : i)), s.key)
      return
    }
    if (!fingers.current.has(e.pointerId)) return
    fingers.current.set(e.pointerId, p)
    const g = gesture.current
    if (!g) return
    const now = [...fingers.current.values()]
    const { item } = g
    if (g.corner) {
      const c = centre(item)
      const a = [g.from[0][0] - c[0], g.from[0][1] - c[1]]
      const b = [now[0][0] - c[0], now[0][1] - c[1]]
      let angle = item.angle + ((Math.atan2(b[1], b[0]) - Math.atan2(a[1], a[0])) * 180) / Math.PI
      // Gần thẳng thì hút về thẳng.
      const right = Math.round(angle / 90) * 90
      if (Math.abs(angle - right) < 3) angle = right
      change(item.id, { angle: r5(turn(angle)), size: r5(clamp((item.size * Math.hypot(b[0], b[1])) / Math.max(8, Math.hypot(a[0], a[1])), 0.01, 3)) }, g.key)
      return
    }
    if (now.length >= 2 && g.from.length >= 2) {
      const mid = (q: Point[]): Point => [(q[0][0] + q[1][0]) / 2, (q[0][1] + q[1][1]) / 2]
      const vec = (q: Point[]): Point => [q[1][0] - q[0][0], q[1][1] - q[0][1]]
      const [a, b, ma, mb] = [vec(g.from), vec(now), mid(g.from), mid(now)]
      change(item.id, {
        x: r5(item.x + (mb[0] - ma[0]) / lay.w), y: r5(item.y + (mb[1] - ma[1]) / lay.h),
        size: r5(clamp((item.size * Math.hypot(...b)) / Math.max(8, Math.hypot(...a)), 0.01, 3)),
        angle: r5(turn(item.angle + ((Math.atan2(b[1], b[0]) - Math.atan2(a[1], a[0])) * 180) / Math.PI)),
      }, g.key)
      return
    }
    let x = item.x + (now[0][0] - g.from[0][0]) / lay.w
    let y = item.y + (now[0][1] - g.from[0][1]) / lay.h
    const near = { x: Math.abs(x - 0.5) * lay.w < 6, y: Math.abs(y - 0.5) * lay.h < 6 }
    if (near.x) x = 0.5
    if (near.y) y = 0.5
    setSnap(near)
    change(item.id, { x: r5(clamp(x, -0.5, 1.5)), y: r5(clamp(y, -0.5, 1.5)) }, g.key)
  }

  const up = (e: React.PointerEvent<Element>) => {
    if (e.isPrimary) stroke.current = null
    fingers.current.delete(e.pointerId)
    setSnap({ x: false, y: false })
    if (gesture.current && fingers.current.size) restart(gesture.current.item.id)
    else gesture.current = null
  }
  const events = { onPointerMove: move, onPointerUp: up, onPointerCancel: up }

  const active = items.find((i): i is Placed => i.id === selected && i.kind !== 'draw')
  const box = active && !hidden?.(active) ? itemSize(active, lay.w, lay.h) : null
  return (
    <svg className="mask-overlay" width={lay.width} height={lay.height} viewBox={`0 0 ${lay.width} ${lay.height}`}>
      <rect className="decor__catch" data-draw={tab === 'draw' || undefined} width={lay.width} height={lay.height} onPointerDown={(e) => down(e)} {...events} />
      {snap.x && <line className="decor__snap" x1={lay.x + lay.w / 2} x2={lay.x + lay.w / 2} y1={lay.y} y2={lay.y + lay.h} />}
      {snap.y && <line className="decor__snap" y1={lay.y + lay.h / 2} y2={lay.y + lay.h / 2} x1={lay.x} x2={lay.x + lay.w} />}
      {active && box && tab !== 'draw' && (
        <g transform={`translate(${centre(active).join(' ')}) rotate(${active.angle})`}>
          <rect className="decor__box" x={-box.w / 2 - 6} y={-box.h / 2 - 6} width={box.w + 12} height={box.h + 12} rx={4} />
          <g className="decor__handle" transform={`translate(${box.w / 2 + 6} ${box.h / 2 + 6})`} onPointerDown={(e) => down(e, true)} {...events}>
            <circle r={22} fill="transparent" />
            <circle className="decor__knob" r={9} />
          </g>
          <g
            className="decor__handle" role="button" aria-label="Xóa món này" transform={`translate(${-box.w / 2 - 6} ${-box.h / 2 - 6})`}
            onPointerDown={(e) => { e.preventDefault(); e.stopPropagation(); set({ selected: null }); onItems(items.filter((i) => i.id !== active.id), `decor-del-${active.id}`) }}
          >
            <circle r={20} fill="transparent" />
            <circle className="decor__knob decor__knob--del" r={9} />
            <path className="decor__cross" d="M-3.5 -3.5 3.5 3.5M3.5 -3.5 -3.5 3.5" />
          </g>
        </g>
      )}
    </svg>
  )
}
