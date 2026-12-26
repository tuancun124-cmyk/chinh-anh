import { useEffect, useMemo, useRef, useState } from 'react'
import { fileStamp } from '../app/file-stamp'
import { useStudio } from '../app/studio-state'
import { formatPlain, Slider } from '../app/ui/Slider'
import { useEditor } from '../editor/edit-stack/store'
import { pickFiles } from '../io/file-system'
import { CENTRE, cellRect, collageSize, drawCollage, sourceRect, type CollageStyle, type Fit } from './draw'
import { layoutsFor, MAX_PHOTOS, MIN_PHOTOS, stripLayout, type Cell, type Flow } from './layouts'
import { photoFromFile, photoFromFrame } from './source'

interface Photo { id: string; name: string; bitmap: ImageBitmap; fit: Fit }

const RATIOS: [string, number][] = [['1:1', 1], ['4:5', 4 / 5], ['3:4', 3 / 4], ['9:16', 9 / 16], ['4:3', 4 / 3], ['16:9', 16 / 9]]
const FLOWS: [Flow, string][] = [['grid', 'Khung'], ['down', 'Nối dọc'], ['across', 'Nối ngang']]
const COLORS = ['#ffffff', '#111111', '#f6e7d8', '#ffd6e0', '#cfe8ff', '#d8f3dc', '#fff1a8']

export function CollageStudio() {
  const close = useStudio((s) => s.show)
  const toast = useEditor((s) => s.toast)
  const frames = useEditor((s) => s.frames)
  const [photos, setPhotos] = useState<Photo[]>([])
  const [busy, setBusy] = useState('')
  const [flow, setFlow] = useState<Flow>('grid')
  const [ratio, setRatio] = useState(1)
  const [layoutId, setLayoutId] = useState<string | null>(null)
  const [style, setStyle] = useState<CollageStyle>({ gap: 0.015, border: 0.015, round: 0, color: '#ffffff' })
  const [active, setActive] = useState<number | null>(null)
  const [swapping, setSwapping] = useState(false)
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const stageRef = useRef<HTMLDivElement>(null)
  const [stage, setStage] = useState({ w: 0, h: 0 })
  const live = useRef(photos)
  live.current = photos

  useEffect(() => () => live.current.forEach((p) => p.bitmap.close()), [])
  useEffect(() => {
    const el = stageRef.current
    if (!el) return
    const watch = new ResizeObserver(() => setStage({ w: el.clientWidth, h: el.clientHeight }))
    watch.observe(el)
    return () => watch.disconnect()
  }, [])
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape' && !busy) close(null) }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [busy, close])

  const layouts = useMemo(() => layoutsFor(photos.length), [photos.length])
  const plan = useMemo<{ cells: Cell[]; ratio: number }>(() => {
    if (flow !== 'grid' && photos.length) return stripLayout(photos.map((p) => ({ w: p.bitmap.width, h: p.bitmap.height })), flow)
    return { cells: (layouts.find((l) => l.id === layoutId) ?? layouts[0])?.cells ?? [], ratio }
  }, [flow, photos, layouts, layoutId, ratio])

  const enough = photos.length >= MIN_PHOTOS
  const view = useMemo(() => {
    const w = Math.min(stage.w, stage.h * plan.ratio)
    return { w: Math.floor(w), h: Math.floor(w / plan.ratio) }
  }, [stage, plan.ratio])

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas || !enough || !view.w) return
    const dpr = Math.min(2, window.devicePixelRatio || 1)
    canvas.width = Math.max(1, Math.round(view.w * dpr))
    canvas.height = Math.max(1, Math.round(view.h * dpr))
    const c = canvas.getContext('2d')
    if (!c) return
    drawCollage(c, canvas.width, canvas.height, plan.cells, photos, style)
    if (active !== null && plan.cells[active]) {
      const r = cellRect(plan.cells[active], canvas.width, canvas.height, style)
      c.strokeStyle = '#ff7d98'
      c.lineWidth = 3 * dpr
      c.strokeRect(r.x + 1.5 * dpr, r.y + 1.5 * dpr, r.w - 3 * dpr, r.h - 3 * dpr)
    }
  }, [photos, plan, style, view, active, enough])

  const append = async (label: string, jobs: { id: string; name: string; load: () => Promise<ImageBitmap> }[]) => {
    const room = MAX_PHOTOS - photos.length
    if (jobs.length > room) toast(`Ghép được tối đa ${MAX_PHOTOS} ảnh, nên chỉ lấy ${room} ảnh đầu`, 'warn')
    const got: Photo[] = []
    for (const [i, job] of jobs.slice(0, room).entries()) {
      setBusy(`${label} ${i + 1}/${Math.min(room, jobs.length)}…`)
      try {
        got.push({ id: `${job.id}-${Date.now()}-${i}`, name: job.name, bitmap: await job.load(), fit: CENTRE })
      } catch {
        toast(`Không mở được ${job.name}`, 'error')
      }
    }
    setBusy('')
    setPhotos((p) => [...p, ...got])
    setActive(null)
  }
  const addFiles = async () => {
    const files = await pickFiles()
    await append('Đang mở ảnh', files.map(({ file }) => ({ id: file.name, name: file.name, load: () => photoFromFile(file) })))
  }
  const addOpen = async () => {
    const items = await useEditor.getState().openedItems()
    await append('Đang dựng ảnh', items.map((item) => ({ id: item.frameId, name: item.meta.name, load: () => photoFromFrame(item) })))
  }

  /* ── kéo trong ô ── */
  const fingers = useRef(new Map<number, [number, number]>())
  const from = useRef<{ index: number; fit: Fit; at: [number, number][] } | null>(null)
  const local = (e: React.PointerEvent): [number, number] => {
    const box = e.currentTarget.getBoundingClientRect()
    return [e.clientX - box.left, e.clientY - box.top]
  }
  const setFit = (index: number, fit: Fit) => setPhotos((all) => all.map((p, i) => (i === index ? { ...p, fit } : p)))
  const onDown = (e: React.PointerEvent) => {
    const at = local(e)
    const index = plan.cells.findIndex((cell) => {
      const r = cellRect(cell, view.w, view.h, style)
      return at[0] >= r.x && at[0] <= r.x + r.w && at[1] >= r.y && at[1] <= r.y + r.h
    })
    if (swapping && active !== null) {
      if (index >= 0 && index !== active)
        setPhotos((all) => all.map((p, i) => (i === active ? { ...all[index], fit: CENTRE } : i === index ? { ...all[active], fit: CENTRE } : p)))
      setSwapping(false)
      setActive(index >= 0 ? index : null)
      return
    }
    e.currentTarget.setPointerCapture(e.pointerId)
    fingers.current.set(e.pointerId, at)
    const keep = from.current?.index ?? index
    setActive(keep >= 0 ? keep : null)
    from.current = keep >= 0 ? { index: keep, fit: photos[keep].fit, at: [...fingers.current.values()] } : null
  }
  const onMove = (e: React.PointerEvent) => {
    if (!fingers.current.has(e.pointerId)) return
    fingers.current.set(e.pointerId, local(e))
    const f = from.current
    if (!f || flow !== 'grid' || !plan.cells[f.index]) return
    const now = [...fingers.current.values()]
    const { bitmap } = photos[f.index]
    const r = cellRect(plan.cells[f.index], view.w, view.h, style)
    let zoom = f.fit.zoom
    if (now.length >= 2 && f.at.length >= 2) {
      const span = (p: [number, number][]) => Math.max(8, Math.hypot(p[0][0] - p[1][0], p[0][1] - p[1][1]))
      zoom = Math.min(4, Math.max(1, (f.fit.zoom * span(now)) / span(f.at)))
    }
    const src = sourceRect(bitmap.width, bitmap.height, r.w, r.h, { ...f.fit, zoom })
    const k = r.w / src.w
    const slack = [(bitmap.width - src.w) / 2, (bitmap.height - src.h) / 2]
    const step = [now[0][0] - f.at[0][0], now[0][1] - f.at[0][1]].map((d) => d / k)
    const next = (p: number, i: number) => (slack[i] < 0.5 ? 0 : Math.min(1, Math.max(-1, p - step[i] / slack[i])))
    setFit(f.index, { zoom, px: next(f.fit.px, 0), py: next(f.fit.py, 1) })
  }
  const onUp = (e: React.PointerEvent) => {
    fingers.current.delete(e.pointerId)
    const f = from.current
    from.current = f && fingers.current.size ? { index: f.index, fit: live.current[f.index].fit, at: [...fingers.current.values()] } : null
  }

  const finish = async () => {
    setBusy('Đang ghép…')
    try {
      const { w, h } = collageSize(plan.ratio)
      const canvas = new OffscreenCanvas(w, h)
      const c = canvas.getContext('2d')
      if (!c) throw new Error('máy không đủ bộ nhớ')
      drawCollage(c, w, h, plan.cells, photos, style)
      const blob = await canvas.convertToBlob({ type: 'image/jpeg', quality: 0.95 })
      const name = `ghep-anh-${fileStamp()}.jpg`
      const state = useEditor.getState()
      const file = new File([blob], name, { type: 'image/jpeg' })
      const before = new Set(state.frames.map((f) => f.id))
      await state.openFiles([{ file }])
      const added = useEditor.getState().frames.find((f) => !before.has(f.id))
      if (added && useEditor.getState().activeFrameId !== added.id) await useEditor.getState().selectFrame(added.id)
      toast('Đã ghép xong. Chỉnh tiếp hoặc bấm nút xuất để lưu')
      close(null)
    } catch (err) {
      toast(err instanceof Error ? `Không ghép được: ${err.message}` : 'Không ghép được', 'error')
      setBusy('')
    }
  }

  const chosen = active !== null ? photos[active] : null
  return (
    <div className="studio" role="dialog" aria-modal="true" aria-label="Ghép ảnh">
      <header className="studio__bar">
        <button className="button" onClick={() => close(null)} disabled={Boolean(busy)}>Đóng</button>
        <h2>Ghép ảnh</h2>
        <button className="button button--accent" onClick={() => void finish()} disabled={!enough || Boolean(busy)}>Ghép</button>
      </header>
      <div className="studio__main">
        <div className="studio__stage" ref={stageRef}>
          {enough ? (
            <canvas ref={canvasRef} className="studio__canvas" style={{ width: view.w, height: view.h }} onPointerDown={onDown} onPointerMove={onMove} onPointerUp={onUp} onPointerCancel={onUp} />
          ) : (
            <p className="studio__empty">{photos.length ? 'Thêm ít nhất một ảnh nữa.' : 'Chọn từ 2 tới 9 ảnh để bắt đầu.'}</p>
          )}
          {busy && <div className="studio__busy" role="status"><span className="spinner" /> {busy}</div>}
        </div>
        <div className="studio__side">
          <div className="decor__buttons">
            <button className={`button ${enough ? '' : 'button--accent'}`} onClick={() => void addFiles()} disabled={Boolean(busy) || photos.length >= MAX_PHOTOS}>Thêm ảnh…</button>
            {frames.length > 0 && <button className="button" onClick={() => void addOpen()} disabled={Boolean(busy) || photos.length >= MAX_PHOTOS}>Lấy {frames.length} ảnh đang mở</button>}
          </div>
          {enough && (
            <>
              {chosen && active !== null && (
                <section className="studio__group">
                  <h3>Ảnh {active + 1}</h3>
                  {flow === 'grid' && <Slider label="Phóng ảnh" format={formatPlain} value={Math.round(chosen.fit.zoom * 100)} min={100} max={400} resetTo={100} onChange={(v) => setFit(active, { ...chosen.fit, zoom: v / 100 })} />}
                  <div className="decor__buttons">
                    <button className="button" aria-pressed={swapping} onClick={() => setSwapping(!swapping)}>{swapping ? 'Chạm ô muốn đổi…' : 'Đổi chỗ'}</button>
                    <button className="button" onClick={() => { chosen.bitmap.close(); setPhotos(photos.filter((_, i) => i !== active)); setActive(null) }}>Bỏ ảnh này</button>
                  </div>
                </section>
              )}
              <section className="studio__group">
                <div className="segmented">
                  {FLOWS.map(([id, label]) => <button key={id} className="segmented__item" aria-pressed={flow === id} data-active={flow === id || undefined} onClick={() => setFlow(id)}>{label}</button>)}
                </div>
                {flow === 'grid' && (
                  <>
                    <div className="layouts" role="radiogroup" aria-label="Kiểu khung">
                      {layouts.map((l, i) => {
                        const on = layoutId === l.id || (i === 0 && !layouts.some((x) => x.id === layoutId))
                        return (
                          <button key={l.id} className="layouts__item" role="radio" aria-checked={on} aria-label={`Khung ${i + 1}`} onClick={() => setLayoutId(l.id)}>
                            <svg viewBox="0 0 40 40" width="40" height="40" aria-hidden>
                              {l.cells.map((c, j) => <rect key={j} x={c.x * 40 + 1} y={c.y * 40 + 1} width={c.w * 40 - 2} height={c.h * 40 - 2} rx={1.5} />)}
                            </svg>
                          </button>
                        )
                      })}
                    </div>
                    <div className="segmented">
                      {RATIOS.map(([label, v]) => <button key={label} className="segmented__item" aria-pressed={ratio === v} data-active={ratio === v || undefined} onClick={() => setRatio(v)}>{label}</button>)}
                    </div>
                  </>
                )}
              </section>
              <section className="studio__group">
                <Slider label="Khoảng cách" format={formatPlain} value={Math.round(style.gap * 1000)} min={0} max={80} resetTo={15} onChange={(v) => setStyle({ ...style, gap: v / 1000 })} />
                <Slider label="Viền ngoài" format={formatPlain} value={Math.round(style.border * 1000)} min={0} max={80} resetTo={15} onChange={(v) => setStyle({ ...style, border: v / 1000 })} />
                <Slider label="Bo góc" format={formatPlain} value={Math.round(style.round * 100)} min={0} max={100} resetTo={0} onChange={(v) => setStyle({ ...style, round: v / 100 })} />
                <div className="tints" role="radiogroup" aria-label="Màu nền">
                  {COLORS.map((c) => <button key={c} className="tint" role="radio" aria-checked={style.color === c} aria-label={`Nền ${c}`} style={{ background: c }} onClick={() => setStyle({ ...style, color: c })} />)}
                  <input className="tint tint--any" type="color" aria-label="Màu nền khác" value={style.color} onChange={(e) => setStyle({ ...style, color: e.target.value })} />
                </div>
              </section>
            </>
          )}
        </div>
      </div>
    </div>
  )
}
