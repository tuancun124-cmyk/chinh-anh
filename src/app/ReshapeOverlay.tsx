import { useMemo, useRef, useState } from 'react'
import { useEditor, useRenderEdits } from '../editor/edit-stack/store'
import { applyMat3Point, buildUprightTransform, mat3Invert } from '../editor/gpu/transform'
import { storedSize } from '../lens/resolve'
import type { LensUniforms } from '../lens/uniforms'
import { contentToDrawn, drawnToContent, type Picture } from '../retouch/geometry'
import { useReshapeUi } from '../reshape/ui'
import type { Stretch } from '../reshape/warp'

type Point = [number, number]
const SPACING = 0.12
const round = (v: number) => Math.round(v * 1e5) / 1e5

/** Cọ nắn dáng và hai vạch kéo chân, phủ trên ảnh. Nét đang vẽ là chỉnh sửa thật, nên thấy ngay. */
export function ReshapeOverlay({ width, height, lens }: { width: number; height: number; lens: LensUniforms }) {
  const meta = useEditor((s) => s.photo?.meta)
  const reshape = useEditor((s) => s.edits.reshape)
  const update = useEditor((s) => s.update)
  const drawn = useRenderEdits()
  const { mode, size, strength } = useReshapeUi()
  const [cursor, setCursor] = useState<Point | null>(null)
  const drag = useRef<{ points: number[]; key: string; at: Point } | null>(null)

  const picture = useMemo<Picture | null>(() => {
    if (!meta) return null
    const [storedWidth, storedHeight] = storedSize(meta)
    return { orientation: meta.orientation, storedWidth, storedHeight }
  }, [meta])
  const m = useMemo(
    () => (meta ? buildUprightTransform(meta.width, meta.height, drawn.crop, drawn.perspective) : null),
    [meta, drawn.crop, drawn.perspective],
  )
  const inverse = useMemo(() => (m ? mat3Invert(m) : null), [m])
  if (!meta || !picture || !m || !inverse || !width || !height) return null

  const toContent = (x: number, y: number): Point => {
    const [u, v] = applyMat3Point(m, x / width, y / height)
    return drawnToContent(u, v, lens, picture)
  }
  const project = (u: number, v: number): Point => {
    const [x, y] = applyMat3Point(inverse, ...contentToDrawn(u, v, lens, picture))
    return [x * width, y * height]
  }
  const local = (e: React.PointerEvent): Point => {
    const box = e.currentTarget.getBoundingClientRect()
    return [((e.clientX - box.left) / box.width) * width, ((e.clientY - box.top) / box.height) * height]
  }
  const short = Math.min(meta.width, meta.height)
  const radius = (() => {
    const [x, y] = cursor ?? [width / 2, height / 2]
    const [u, v] = toContent(x, y)
    const a = project(u, v)
    const b = project(u + (size * short) / meta.width, v)
    return Math.max(2, Math.hypot(a[0] - b[0], a[1] - b[1]))
  })()

  if (mode === 'stretch') {
    const s = reshape.stretch
    if (!s) return null
    // Vạch luôn nằm ngang trên màn hình, dù ảnh đã bị xoay 90°.
    const lineAt = (t: number) => (s.axis === 'y' ? project(0.5, t) : project(t, 0.5))[1]
    const move = (which: 'head' | 'feet') => (e: React.PointerEvent<SVGElement>) => {
      if (!e.currentTarget.hasPointerCapture(e.pointerId)) return
      const box = e.currentTarget.ownerSVGElement!.getBoundingClientRect()
      const y = ((e.clientY - box.top) / box.height) * height
      const [u, v] = toContent(width / 2, Math.min(height, Math.max(0, y)))
      const t = Math.min(1, Math.max(0, s.axis === 'y' ? v : u))
      const next: Stretch = { ...s, [which]: round(t) }
      // Hai vạch không được vượt qua nhau.
      if (Math.sign(next.feet - next.head) !== Math.sign(s.feet - s.head) || Math.abs(next.feet - next.head) < 0.05) return
      update({ reshape: { ...reshape, stretch: next } }, 'reshape-stretch-line')
    }
    return (
      <svg className="mask-overlay" width={width} height={height} viewBox={`0 0 ${width} ${height}`}>
        <rect className="reshape__band" x={0} width={width} y={Math.min(lineAt(s.head), lineAt(s.feet))} height={Math.abs(lineAt(s.feet) - lineAt(s.head))} />
        {(['head', 'feet'] as const).map((which) => {
          const y = lineAt(s[which])
          return (
            <g key={which}>
              <line className="reshape__line" x1={0} x2={width} y1={y} y2={y} />
              <text className="reshape__label" x={8} y={y - 8}>{which === 'head' ? 'Hông' : 'Gót chân'}</text>
              <circle className="reshape__knob" cx={width / 2} cy={y} r={9} />
              <rect
                className="reshape__grab" x={0} width={width} y={y - 22} height={44}
                onPointerDown={(e) => { e.preventDefault(); e.stopPropagation(); e.currentTarget.setPointerCapture(e.pointerId) }}
                onPointerMove={move(which)}
              />
            </g>
          )
        })}
      </svg>
    )
  }

  const commit = () => {
    const d = drag.current
    if (!d) return
    const now = useEditor.getState().edits.reshape
    const stroke = { mode, points: d.points, size: round(size), strength }
    const mine = now.strokes.length > 0 && now.strokes[now.strokes.length - 1].points[0] === d.points[0] && now.strokes[now.strokes.length - 1].points[1] === d.points[1]
    update({ reshape: { ...now, strokes: [...(mine ? now.strokes.slice(0, -1) : now.strokes), stroke] } }, d.key)
  }
  const end = () => { drag.current = null }

  return (
    <svg className="mask-overlay" width={width} height={height} viewBox={`0 0 ${width} ${height}`} aria-hidden>
      <rect
        className="brush-overlay__paint" width={width} height={height}
        onPointerDown={(e) => {
          if ((e.pointerType === 'mouse' && e.button !== 0) || !e.isPrimary) return
          e.preventDefault()
          e.stopPropagation()
          e.currentTarget.setPointerCapture(e.pointerId)
          const at = local(e)
          setCursor(at)
          drag.current = { points: toContent(...at).map(round), key: `reshape-${Date.now()}`, at }
          if (mode !== 'push') commit()
        }}
        onPointerMove={(e) => {
          const at = local(e)
          setCursor(at)
          const d = drag.current
          if (!d || Math.hypot(at[0] - d.at[0], at[1] - d.at[1]) < radius * SPACING) return
          d.at = at
          d.points = [...d.points, ...toContent(...at).map(round)]
          commit()
        }}
        onPointerUp={(e) => { end(); if (e.pointerType !== 'mouse') setCursor(null) }}
        onPointerCancel={end}
        onPointerLeave={() => setCursor(null)}
      />
      {cursor && (
        <g className="brush-overlay__cursor">
          <circle className="brush-overlay__reach brush-overlay__reach--under" cx={cursor[0]} cy={cursor[1]} r={radius} />
          <circle className="brush-overlay__reach" cx={cursor[0]} cy={cursor[1]} r={radius} />
        </g>
      )}
    </svg>
  )
}
