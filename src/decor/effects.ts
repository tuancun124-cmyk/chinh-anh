/** Hiệu ứng sáng vẽ bằng công thức: không cần tải ảnh nào, và cùng một số thì luôn ra cùng một hình. */

export type Ctx = CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D

export function random(seed: number) {
  let a = (seed * 2654435761) >>> 0
  return () => {
    a = (a + 0x6d2b79f5) >>> 0
    let t = Math.imul(a ^ (a >>> 15), 1 | a)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

type Paint = (c: Ctx, w: number, h: number, r: () => number) => void

function glow(c: Ctx, x: number, y: number, radius: number, stops: [number, string][]) {
  const g = c.createRadialGradient(x, y, 0, x, y, radius)
  for (const [at, colour] of stops) g.addColorStop(at, colour)
  c.fillStyle = g
  c.fillRect(x - radius, y - radius, radius * 2, radius * 2)
}

export function starPath(c: Ctx, x: number, y: number, radius: number, waist = 0.12) {
  c.beginPath()
  for (let i = 0; i < 8; i++) {
    const a = (i * Math.PI) / 4
    const r = i % 2 ? radius * waist : radius
    c.lineTo(x + Math.sin(a) * r, y - Math.cos(a) * r)
  }
  c.closePath()
}

export function heartPath(c: Ctx, x: number, y: number, s: number) {
  c.beginPath()
  c.moveTo(x, y + s * 0.42)
  c.bezierCurveTo(x - s * 0.72, y - s * 0.06, x - s * 0.46, y - s * 0.58, x, y - s * 0.22)
  c.bezierCurveTo(x + s * 0.46, y - s * 0.58, x + s * 0.72, y - s * 0.06, x, y + s * 0.42)
  c.closePath()
}

const leak = (a: string, b: string, far: string): Paint => (c, w, h, r) => {
  const s = Math.max(w, h)
  const y = h * (0.2 + 0.6 * r())
  glow(c, -s * 0.05, y, s * 0.6, [[0, a], [0.35, b], [1, far]])
  glow(c, w * 0.1, y + s * (r() - 0.5) * 0.4, s * 0.34, [[0, b], [1, far]])
  glow(c, w * 1.05, h * r(), s * 0.3, [[0, b], [1, far]])
}

const scatter = (count: number, draw: (c: Ctx, x: number, y: number, s: number, r: () => number) => void): Paint => (c, w, h, r) => {
  const s = Math.min(w, h)
  for (let i = 0; i < count; i++) draw(c, r() * w, r() * h, s, r)
}

export interface EffectDef { id: string; name: string; paint: Paint; blend?: GlobalCompositeOperation }

export const EFFECTS: EffectDef[] = [
  { id: 'leak-warm', name: 'Lóa ấm', paint: leak('rgba(255,170,70,0.95)', 'rgba(255,90,40,0.6)', 'rgba(255,60,20,0)') },
  { id: 'leak-pink', name: 'Lóa hồng', paint: leak('rgba(255,150,200,0.9)', 'rgba(230,70,170,0.55)', 'rgba(160,40,220,0)') },
  { id: 'leak-blue', name: 'Lóa xanh', paint: leak('rgba(140,220,255,0.85)', 'rgba(50,120,255,0.5)', 'rgba(20,40,200,0)') },
  {
    id: 'sunbeam', name: 'Tia nắng',
    paint: (c, w, h, r) => {
      const s = Math.hypot(w, h)
      glow(c, 0, 0, s * 0.75, [[0, 'rgba(255,236,190,0.85)'], [0.4, 'rgba(255,210,130,0.3)'], [1, 'rgba(255,200,120,0)']])
      for (let i = 0; i < 7; i++) {
        const a = 0.12 + (i / 7) * 1.35 + r() * 0.08
        const half = 0.015 + r() * 0.045
        const g = c.createRadialGradient(0, 0, 0, 0, 0, s)
        g.addColorStop(0, `rgba(255,240,200,${0.35 + r() * 0.25})`)
        g.addColorStop(1, 'rgba(255,230,170,0)')
        c.fillStyle = g
        c.beginPath()
        c.moveTo(0, 0)
        c.lineTo(Math.cos(a - half) * s, Math.sin(a - half) * s)
        c.lineTo(Math.cos(a + half) * s, Math.sin(a + half) * s)
        c.fill()
      }
    },
  },
  {
    id: 'prism', name: 'Cầu vồng',
    paint: (c, w, h, r) => {
      const s = Math.hypot(w, h)
      c.translate(w * (0.15 + 0.5 * r()), 0)
      c.rotate(0.45)
      const g = c.createLinearGradient(-s * 0.09, 0, s * 0.09, 0)
      ;['255,0,60', '255,150,0', '255,240,0', '40,230,90', '30,170,255', '140,60,255'].forEach((rgb, i) => g.addColorStop(0.1 + i * 0.16, `rgba(${rgb},0.42)`))
      g.addColorStop(0, 'rgba(255,0,60,0)')
      g.addColorStop(1, 'rgba(140,60,255,0)')
      c.fillStyle = g
      c.fillRect(-s * 0.09, -s, s * 0.18, s * 3)
    },
  },
  {
    id: 'bokeh', name: 'Đốm sáng',
    paint: scatter(26, (c, x, y, s, r) => {
      const radius = s * (0.02 + 0.07 * r())
      const rgb = ['255,214,140', '255,170,110', '255,240,210', '255,190,200'][Math.floor(r() * 4)]
      const a = 0.18 + r() * 0.4
      glow(c, x, y, radius, [[0, `rgba(${rgb},${a * 0.7})`], [0.82, `rgba(${rgb},${a})`], [1, `rgba(${rgb},0)`]])
    }),
  },
  {
    id: 'hearts', name: 'Tim bay',
    paint: scatter(18, (c, x, y, s, r) => {
      c.fillStyle = `rgba(255,${110 + Math.floor(r() * 90)},${150 + Math.floor(r() * 60)},${0.25 + r() * 0.5})`
      heartPath(c, x, y, s * (0.03 + 0.06 * r()))
      c.fill()
    }),
  },
  {
    id: 'sparkle', name: 'Lấp lánh',
    paint: scatter(42, (c, x, y, s, r) => {
      const radius = s * (0.008 + 0.04 * r() ** 2)
      glow(c, x, y, radius * 0.9, [[0, 'rgba(255,250,230,0.7)'], [1, 'rgba(255,240,200,0)']])
      c.fillStyle = 'rgba(255,255,250,0.95)'
      starPath(c, x, y, radius, 0.1)
      c.fill()
    }),
  },
  {
    id: 'snow', name: 'Tuyết',
    paint: scatter(170, (c, x, y, s, r) => {
      const radius = s * (0.002 + 0.011 * r() ** 3)
      glow(c, x, y, radius, [[0, `rgba(255,255,255,${0.6 + r() * 0.4})`], [0.5, 'rgba(255,255,255,0.6)'], [1, 'rgba(255,255,255,0)']])
    }),
  },
  {
    id: 'rain', name: 'Mưa',
    paint: scatter(150, (c, x, y, s, r) => {
      const len = s * (0.03 + 0.07 * r())
      c.strokeStyle = `rgba(210,225,245,${0.15 + r() * 0.35})`
      c.lineWidth = s * (0.0008 + 0.0016 * r())
      c.beginPath()
      c.moveTo(x, y)
      c.lineTo(x - len * 0.18, y + len)
      c.stroke()
    }),
  },
  {
    id: 'dust', name: 'Bụi phim',
    paint: (c, w, h, r) => {
      const s = Math.min(w, h)
      for (let i = 0; i < 130; i++) {
        c.fillStyle = `rgba(255,250,235,${0.25 + r() * 0.55})`
        c.beginPath()
        c.ellipse(r() * w, r() * h, s * (0.0006 + 0.0022 * r()), s * (0.0006 + 0.0014 * r()), r() * 3, 0, 7)
        c.fill()
      }
      c.lineCap = 'round'
      for (let i = 0; i < 9; i++) {
        const x = r() * w, y = r() * h
        c.strokeStyle = `rgba(255,250,235,${0.2 + r() * 0.35})`
        c.lineWidth = s * 0.0014
        c.beginPath()
        c.moveTo(x, y)
        c.quadraticCurveTo(x + s * (r() - 0.5) * 0.08, y + s * 0.03, x + s * (r() - 0.5) * 0.05, y + s * 0.09 * r())
        c.stroke()
      }
      const x = r() * w
      c.fillStyle = 'rgba(255,250,235,0.22)'
      c.fillRect(x, 0, s * 0.0016, h)
    },
  },
  {
    id: 'vhs', name: 'Băng video', blend: 'source-over',
    paint: (c, w, h, r) => {
      const step = Math.max(2, h / 240)
      c.fillStyle = 'rgba(0,0,0,0.26)'
      for (let y = 0; y < h; y += step * 2) c.fillRect(0, y, w, step)
      for (let i = 0; i < 4; i++) {
        const y = r() * h
        c.fillStyle = `rgba(255,255,255,${0.08 + r() * 0.12})`
        c.fillRect(0, y, w, h * (0.004 + r() * 0.012))
      }
      c.fillStyle = 'rgba(40,60,160,0.1)'
      c.fillRect(0, 0, w, h)
    },
  },
]

const BY_ID = new Map(EFFECTS.map((e) => [e.id, e]))

/** Vẽ hiệu ứng phủ khung w×h, gốc ở góc trên trái của ctx. */
export function paintEffect(c: Ctx, id: string, w: number, h: number, strength: number, turn: number, seed: number) {
  const def = BY_ID.get(id)
  if (!def || strength <= 0) return
  c.save()
  c.beginPath()
  c.rect(0, 0, w, h)
  c.clip()
  c.globalAlpha = Math.min(1, strength / 100)
  c.globalCompositeOperation = def.blend ?? 'screen'
  c.translate(w / 2, h / 2)
  c.rotate((turn * Math.PI) / 2)
  const [pw, ph] = turn % 2 ? [h, w] : [w, h]
  c.translate(-pw / 2, -ph / 2)
  def.paint(c, pw, ph, random(seed))
  c.restore()
}
