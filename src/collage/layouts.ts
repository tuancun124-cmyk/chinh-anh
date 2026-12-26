/** Các khung ghép. Mỗi ô là một hình chữ nhật theo tỉ lệ 0..1 của cả tấm. */
export interface Cell { x: number; y: number; w: number; h: number }
export interface Layout { id: string; cells: Cell[] }

/** Hàng nào mấy ô, và hàng nào cao hơn. */
type Spec = [rows: number[], heights?: number[]]

const SPECS: Record<number, Spec[]> = {
  2: [[[2]], [[1, 1], [2, 1]], [[1, 1], [1, 2]]],
  3: [[[1, 2]], [[2, 1]], [[1, 2], [2, 1]], [[3]]],
  4: [[[2, 2]], [[1, 3], [2, 1]], [[3, 1], [1, 2]], [[4]], [[1, 2, 1]]],
  5: [[[2, 3]], [[3, 2]], [[1, 4], [3, 1]], [[1, 2, 2]], [[2, 1, 2]]],
  6: [[[3, 3]], [[2, 2, 2]], [[1, 2, 3]], [[2, 4], [2, 1]], [[1, 5], [4, 1]]],
  7: [[[3, 4]], [[2, 3, 2]], [[1, 3, 3], [2, 1, 1]], [[4, 3]]],
  8: [[[4, 4]], [[2, 3, 3]], [[3, 2, 3]], [[2, 2, 2, 2]], [[1, 3, 4], [2, 1, 1]]],
  9: [[[3, 3, 3]], [[2, 3, 4]], [[4, 1, 4], [1, 2, 1]], [[1, 4, 4], [2, 1, 1]]],
}

function fromRows([rows, heights]: Spec): Cell[] {
  const weights = heights ?? rows.map(() => 1)
  const total = weights.reduce((a, b) => a + b, 0)
  let y = 0
  return rows.flatMap((count, r) => {
    const h = weights[r] / total
    const cells = Array.from({ length: count }, (_, i) => ({ x: i / count, y, w: 1 / count, h }))
    y += h
    return cells
  })
}

const flip = (cells: Cell[]): Cell[] => cells.map(({ x, y, w, h }) => ({ x: y, y: x, w: h, h: w }))
const sign = (cells: Cell[]) => cells.map((c) => [c.x, c.y, c.w, c.h].map((v) => v.toFixed(3)).join()).sort().join('|')

export const MIN_PHOTOS = 2
export const MAX_PHOTOS = 9

export function layoutsFor(count: number): Layout[] {
  const seen = new Set<string>()
  const out: Layout[] = []
  for (const spec of SPECS[count] ?? [])
    for (const [way, cells] of [['h', fromRows(spec)], ['v', flip(fromRows(spec))]] as const) {
      const key = sign(cells)
      if (seen.has(key)) continue
      seen.add(key)
      out.push({ id: `${way}-${spec[0].join('')}${spec[1] ? `-${spec[1].join('')}` : ''}`, cells })
    }
  return out
}

export type Flow = 'grid' | 'down' | 'across'

/** Nối liền thành dải: ảnh giữ nguyên hình, cùng bề ngang (hoặc cùng chiều cao). */
export function stripLayout(sizes: { w: number; h: number }[], flow: 'down' | 'across'): { cells: Cell[]; ratio: number } {
  const spans = sizes.map((s) => (flow === 'down' ? s.h / s.w : s.w / s.h))
  const total = spans.reduce((a, b) => a + b, 0)
  let at = 0
  const cells = spans.map((span) => {
    const from = at / total
    at += span
    return flow === 'down' ? { x: 0, y: from, w: 1, h: span / total } : { x: from, y: 0, w: span / total, h: 1 }
  })
  return { cells, ratio: flow === 'down' ? 1 / total : total }
}
