import { heartPath, starPath, type Ctx } from './effects'

/** Hình vẽ sẵn trong ô vuông cạnh 1, tâm ở gốc. Màu do người dùng chọn. */
export const SHAPES: { id: string; name: string; paint: (c: Ctx, color: string) => void }[] = [
  { id: 'heart', name: 'Tim', paint: (c, k) => { heartPath(c, 0, 0.04, 1); c.fillStyle = k; c.fill() } },
  { id: 'heart-line', name: 'Tim viền', paint: (c, k) => { heartPath(c, 0, 0.04, 0.92); c.strokeStyle = k; c.lineWidth = 0.055; c.lineJoin = 'round'; c.stroke() } },
  { id: 'sparkle', name: 'Lấp lánh', paint: (c, k) => { c.fillStyle = k; starPath(c, -0.08, 0.06, 0.42, 0.16); c.fill(); starPath(c, 0.32, -0.32, 0.17, 0.16); c.fill() } },
  {
    id: 'star', name: 'Sao',
    paint: (c, k) => {
      c.beginPath()
      for (let i = 0; i < 10; i++) { const a = (i * Math.PI) / 5; const r = i % 2 ? 0.2 : 0.48; c.lineTo(Math.sin(a) * r, 0.03 - Math.cos(a) * r) }
      c.closePath(); c.fillStyle = k; c.lineJoin = 'round'; c.fill()
    },
  },
  {
    id: 'crown', name: 'Vương miện',
    paint: (c, k) => {
      c.beginPath()
      ;[[-0.45, 0.28], [-0.48, -0.2], [-0.22, 0.02], [0, -0.34], [0.22, 0.02], [0.48, -0.2], [0.45, 0.28]].forEach(([x, y]) => c.lineTo(x, y))
      c.closePath(); c.fillStyle = k; c.fill()
      for (const [x, y] of [[-0.48, -0.22], [0, -0.36], [0.48, -0.22]]) { c.beginPath(); c.arc(x * 0.96, y, 0.045, 0, 7); c.fill() }
    },
  },
  {
    id: 'arrow', name: 'Mũi tên',
    paint: (c, k) => {
      c.strokeStyle = k; c.lineWidth = 0.075; c.lineCap = 'round'; c.lineJoin = 'round'
      c.beginPath(); c.moveTo(-0.42, 0.24); c.quadraticCurveTo(-0.05, -0.34, 0.38, -0.08); c.moveTo(0.14, -0.2); c.lineTo(0.39, -0.08); c.lineTo(0.2, 0.14); c.stroke()
    },
  },
  {
    id: 'circle', name: 'Khoanh tròn',
    paint: (c, k) => {
      c.strokeStyle = k; c.lineWidth = 0.045; c.lineCap = 'round'
      c.beginPath(); c.ellipse(0, 0, 0.45, 0.34, -0.12, 0.35, 6.5); c.stroke()
    },
  },
  {
    id: 'bubble', name: 'Bong bóng thoại',
    paint: (c, k) => {
      c.fillStyle = k
      c.beginPath(); c.ellipse(0, -0.06, 0.48, 0.33, 0, 0, 7); c.fill()
      c.beginPath(); c.moveTo(-0.24, 0.16); c.lineTo(-0.32, 0.44); c.lineTo(0, 0.24); c.fill()
    },
  },
  {
    id: 'cloud', name: 'Mây',
    paint: (c, k) => {
      c.fillStyle = k; c.beginPath()
      for (const [x, y, r] of [[-0.24, 0.08, 0.2], [0, -0.06, 0.26], [0.25, 0.08, 0.19]]) { c.moveTo(x + r, y); c.arc(x, y, r, 0, 7) }
      c.rect(-0.24, 0.06, 0.49, 0.21); c.fill()
    },
  },
  {
    id: 'flower', name: 'Hoa',
    paint: (c, k) => {
      c.fillStyle = k
      for (let i = 0; i < 6; i++) { c.save(); c.rotate((i * Math.PI) / 3); c.beginPath(); c.ellipse(0, -0.28, 0.14, 0.2, 0, 0, 7); c.fill(); c.restore() }
      c.fillStyle = '#ffd34d'; c.beginPath(); c.arc(0, 0, 0.13, 0, 7); c.fill()
    },
  },
  {
    id: 'bow', name: 'Nơ',
    paint: (c, k) => {
      c.fillStyle = k
      for (const s of [-1, 1]) { c.beginPath(); c.moveTo(0, 0); c.bezierCurveTo(s * 0.2, -0.4, s * 0.55, -0.36, s * 0.46, 0); c.bezierCurveTo(s * 0.55, 0.36, s * 0.2, 0.32, 0, 0); c.fill() }
      c.beginPath(); c.ellipse(0, 0, 0.09, 0.12, 0, 0, 7); c.fill()
      c.lineWidth = 0.012; c.strokeStyle = 'rgba(0,0,0,0.25)'; c.stroke()
    },
  },
  {
    id: 'tape', name: 'Băng dính',
    paint: (c, k) => {
      c.globalAlpha *= 0.72; c.fillStyle = k; c.beginPath()
      c.moveTo(-0.5, -0.13)
      c.lineTo(0.5, -0.13)
      for (let i = 0; i <= 6; i++) c.lineTo(i % 2 ? 0.47 : 0.5, -0.13 + (i * 0.26) / 6)
      for (let i = 0; i <= 6; i++) c.lineTo(i % 2 ? -0.47 : -0.5, 0.13 - (i * 0.26) / 6)
      c.fill()
    },
  },
]

export const SHAPES_BY_ID = new Map(SHAPES.map((s) => [s.id, s]))

export const EMOJI = [
  '😀', '😂', '🥰', '😍', '😘', '😎', '🥳', '😴', '😭', '😡', '🤔', '🙈', '👍', '👏', '🙏', '💪', '✌️', '👌',
  '❤️', '💕', '💔', '🔥', '✨', '⭐', '🌙', '☀️', '🌈', '🌸', '🌹', '🌻', '🍀', '🌴', '🦋', '🐶', '🐱', '🐰',
  '🎂', '🎉', '🎁', '🎈', '☕', '🍓', '🍒', '🍜', '🍺', '⚽', '🎵', '📷', '✈️', '🚗', '🏠', '💯', '👑', '🎀',
]
