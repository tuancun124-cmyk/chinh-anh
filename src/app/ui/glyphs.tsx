import type { ReactNode } from 'react'

const FACE = <path d="M8 1.8c3 0 4.8 2.2 4.8 5.2 0 3.6-2.2 7.2-4.8 7.2S3.2 10.6 3.2 7C3.2 4 5 1.8 8 1.8Z" />
const EYE = <><path d="M1.6 7.4c2.6-3.6 10.2-3.6 12.8 0-2.6 3.6-10.2 3.6-12.8 0Z" /><circle cx="8" cy="7.4" r="1.8" /></>
const DROP = <path d="M8 1.6c2.6 3.2 4.4 5.6 4.4 8a4.4 4.4 0 0 1-8.8 0c0-2.4 1.8-4.8 4.4-8Z" />
const DISC = <circle cx="8" cy="8" r="5.8" />
const solid = { fill: 'currentColor', stroke: 'none' }
const dots = (list: [number, number, number][]) => list.map(([x, y, r]) => <circle key={`${x}-${y}`} cx={x} cy={y} r={r} {...solid} />)

/** Biểu tượng cho từng thanh chỉnh, cùng nét với icons.tsx. */
const GLYPHS = {
  smooth: <>{FACE}<path d="M8 5.2v3.6M6.2 7h3.6" /></>,
  blemish: <>{FACE}{dots([[6, 6.4, 0.9], [9.8, 8, 0.9], [7.4, 10.6, 0.9]])}</>,
  circles: <>{EYE}<path d="M3.8 12c2.6 1.7 5.8 1.7 8.4 0" /></>,
  bright: <>{FACE}<path d="M8 1.8c3 0 4.8 2.2 4.8 5.2 0 3.6-2.2 7.2-4.8 7.2Z" {...solid} /></>,
  teeth: <path d="M5 2.2c1.2 0 1.8.7 3 .7s1.8-.7 3-.7c1.8 0 2.6 1.4 2.4 3.4-.2 1.8-1 2.8-1.3 4.6-.3 1.9-.5 3.6-1.5 3.6-1.3 0-.9-3.8-2.6-3.8s-1.3 3.8-2.6 3.8c-1 0-1.2-1.7-1.5-3.6-.3-1.8-1.1-2.8-1.3-4.6C2.4 3.6 3.2 2.2 5 2.2Z" />,
  slim: <><path d="M8 2c2.2 0 3.4 2 3.4 4.8S10 14 8 14 4.6 9.6 4.6 6.8 5.8 2 8 2Z" /><path d="M.8 8.4h2.4M2 7.2l1.2 1.2L2 9.6M15.2 8.4h-2.4M14 7.2l-1.2 1.2L14 9.6" /></>,
  eyes: EYE,
  nose: <><path d="M8.6 2c-.2 3.4-1 5.4-2.8 8-.7 1.1 0 2.1 1.2 2.1M10.8 10c.6 1.1 0 2.1-1.2 2.1" /><path d="M7 12.1c.6.8 2 .8 2.6 0" /></>,
  chin: <path d="M3 2.6v4c0 4 2.4 7 5 7s5-3 5-7v-4M6.4 10c.9.7 2.3.7 3.2 0" />,
  mouth: <path d="M1.8 8c2-2.4 4-3.6 5-3.6.6 0 .8.4 1.2.4s.6-.4 1.2-.4c1 0 3 1.2 5 3.6-2 2.8-4 3.8-6.2 3.8S3.8 10.8 1.8 8Zm0 0h12.4" />,
  lips: <path d="M6 8V4.4L10 2v6M4.8 8h6.4v6.2H4.8V8Z" />,
  blush: <>{FACE}{dots([[5.6, 8.4, 1.2], [10.4, 8.4, 1.2]])}</>,
  contour: <>{FACE}<path d="M4.4 7.6 6.6 9.4M11.6 7.6 9.4 9.4M8 4v3" /></>,
  sparkle: <>{EYE}<path d="M12.4 10.6v3.6M10.6 12.4h3.6" /></>,
  legs: <path d="M5 2v5.4L4.4 14M8.6 2v5.4L9.2 14M5 2h3.6M13 3.4v9.2M11.8 4.6 13 3.4l1.2 1.2M11.8 11.4l1.2 1.2 1.2-1.2" />,

  exposure: <>{DISC}<path d="M5.4 5.6h2.8M6.8 4.2V7M8.4 10.6h2.4M11.6 4.4l-7.2 7.2" /></>,
  contrast: <>{DISC}<path d="M8 2.2a5.8 5.8 0 0 1 0 11.6Z" {...solid} /></>,
  highlights: <>{DISC}<path d="M2.2 8a5.8 5.8 0 0 1 11.6 0Z" {...solid} /></>,
  shadows: <>{DISC}<path d="M2.2 8a5.8 5.8 0 0 0 11.6 0Z" {...solid} /></>,
  range: <path d="M2.6 13V9.6M6.2 13V6.4M9.8 13V3M13.4 13V7.6" />,
  whites: <><rect x="2.4" y="2.4" width="11.2" height="11.2" rx="2" /><path d="M8 5.2v5.6M5.2 8h5.6" /></>,
  blacks: <><rect x="2.4" y="2.4" width="11.2" height="11.2" rx="2" {...solid} /></>,
  warmth: <><path d="M6.4 9V3.4a1.6 1.6 0 0 1 3.2 0V9a3 3 0 1 1-3.2 0Z" /><circle cx="8" cy="11.4" r="1.2" {...solid} /></>,
  tint: DROP,
  vibrance: <>{DROP}<path d="M6 10.2a2 2 0 0 0 2 2" /></>,
  saturation: <>{DROP}<path d="M3.6 9.6h8.8a4.4 4.4 0 0 1-8.8 0Z" {...solid} /></>,

  clarity: <path d="M8 2.2 14.2 13H1.8L8 2.2ZM8 2.2V13" />,
  texture: dots([[3.4, 3.4, 1.1], [8, 3.4, 1.1], [12.6, 3.4, 1.1], [3.4, 8, 1.1], [8, 8, 1.1], [12.6, 8, 1.1], [3.4, 12.6, 1.1], [8, 12.6, 1.1], [12.6, 12.6, 1.1]]),
  dehaze: <path d="M1.8 5c2-1.6 4.2 1.6 6.2 0s4.2 1.6 6.2 0M1.8 8.4c2-1.6 4.2 1.6 6.2 0s4.2 1.6 6.2 0M4 11.8c1.4-1 2.8 1 4 0s2.6 1 4 0" />,
  sharpen: <path d="M8 1.8 11.4 11H4.6L8 1.8ZM4.6 13.8h6.8" />,
  noise: <>{DISC}{dots([[5.8, 6, 0.7], [9.4, 5.2, 0.7], [7.6, 8.6, 0.7], [10.6, 9, 0.7], [6, 10.8, 0.7]])}</>,
  colorNoise: <><circle cx="5.4" cy="5.6" r="2.2" /><circle cx="11" cy="7" r="1.8" /><circle cx="6.8" cy="11.4" r="1.8" /></>,

  grain: dots([[3, 4, 0.8], [7, 2.8, 0.8], [12, 4.4, 0.8], [5, 7.6, 0.8], [9.4, 6.8, 0.8], [13, 8.8, 0.8], [3.4, 11.8, 0.8], [7.8, 11, 0.8], [11, 12.6, 0.8]]),
  grainSize: dots([[4, 11.6, 0.9], [7.4, 8.6, 1.5], [11.6, 4.8, 2.4]]),
  glow: <><circle cx="8" cy="8" r="2.4" {...solid} /><circle cx="8" cy="8" r="5.8" strokeDasharray="1.6 2" /></>,
  halation: <><circle cx="8" cy="8" r="2.2" /><circle cx="8" cy="8" r="5.8" /></>,
  vignette: <><rect x="1.8" y="2.8" width="12.4" height="10.4" rx="1.4" /><ellipse cx="8" cy="8" rx="4.2" ry="3.2" /></>,

  erase: <path d="M9.2 2.6 13.6 7l-6.2 6.2H4.6L2.4 11 9.2 2.6ZM5.8 6.8l4.4 4.2M7.4 13.2h6" />,
  blur: <>{DROP}<path d="M8 4.8v6.8M10.2 7.6v3.2M5.8 7.6v3.2" strokeDasharray="1 1.4" /></>,
  mosaic: <><rect x="2" y="2" width="12" height="12" rx="1.4" /><path d="M2 2h4v4H2zM10 2h4v4h-4zM6 6h4v4H6zM2 10h4v4H2zM10 10h4v4h-4z" {...solid} /></>,
  sticker: <><path d="M14 8.6A6 6 0 1 1 7.4 2C8 5.8 10.2 8 14 8.6Z" /><path d="M7.4 2 14 8.6M5.6 10.2c1 1 2.2 1.2 3.4.8" /></>,
  pen: <path d="M10.6 2.4 13.6 5.4 5.6 13.4l-3.4.4.4-3.4 8-8ZM8.8 4.2l3 3" />,
  photo: <><rect x="1.8" y="2.8" width="12.4" height="10.4" rx="1.6" /><path d="m2.4 11.6 3.4-3.6 2.4 2.4 2-2 3.4 3.2" /><circle cx="10.8" cy="5.8" r="1" /></>,
  video: <><rect x="1.6" y="3.8" width="8.6" height="8.4" rx="1.6" /><path d="m10.2 7 4.2-2.2v6.4L10.2 9V7Z" /></>,
  collage: <><rect x="2" y="2" width="12" height="12" rx="1.6" /><path d="M7.6 2v12M7.6 7.4H14" /></>,
  back: <path d="M9.8 2.8 4.6 8l5.2 5.2" />,
} satisfies Record<string, ReactNode>

export type GlyphName = keyof typeof GLYPHS

export function Glyph({ name, size = 16 }: { name: GlyphName; size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth={1.2} strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      {GLYPHS[name]}
    </svg>
  )
}
