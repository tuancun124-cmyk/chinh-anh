import source from './dictionary.txt?raw'

/**
 * Lớp tiếng Việt: đổi chữ lúc hiển thị, không sửa các file gốc, để còn lấy
 * được bản cập nhật của tác giả. Chữ chưa có trong từ điển thì giữ tiếng Anh.
 */

const exact = new Map<string, string>()
const patterns: { regex: RegExp; vi: string }[] = []

const escape = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')

for (const line of source.split(/\r?\n/)) {
  const cut = line.indexOf('=')
  if (cut < 1) continue
  const en = line.slice(0, cut)
  const vi = line.slice(cut + 1)
  if (/\{\d\}/.test(en)) {
    const body = en.split(/\{\d\}/).map(escape).join('(.+?)')
    patterns.push({ regex: new RegExp(`^${body}$`), vi })
  } else {
    exact.set(en, vi)
  }
}
// Mẫu nhiều chữ cố định hơn được thử trước.
patterns.sort((a, b) => b.regex.source.length - a.regex.source.length)

const cache = new Map<string, string>()
/** Chữ tiếng Anh chưa dịch, chỉ gom khi chạy thử để biết còn sót gì. */
export const missing = new Set<string>()

function lookup(text: string): string | null {
  const direct = exact.get(text)
  if (direct !== undefined) return direct
  for (const { regex, vi } of patterns) {
    const m = regex.exec(text)
    if (m) return vi.replace(/\{(\d)\}/g, (_, i) => exact.get(m[Number(i) + 1]) ?? m[Number(i) + 1] ?? '')
  }
  return null
}

export function translate(text: string): string {
  const known = cache.get(text)
  if (known !== undefined) return known
  const core = text.replace(/\s+/g, ' ').trim()
  if (!/[A-Za-z]/.test(core)) return text
  const found = lookup(core)
  if (found === null && import.meta.env?.DEV) missing.add(core)
  const lead = /^\s/.test(text) ? ' ' : ''
  const tail = /\s$/.test(text) ? ' ' : ''
  const out = found === null ? text : lead + found + tail
  if (cache.size > 4000) cache.clear()
  cache.set(text, out)
  return out
}

const TEXT_PROPS = ['title', 'aria-label', 'placeholder', 'alt'] as const

/** Chỉ đụng thẻ HTML thật; thuộc tính của component giữ nguyên vì logic dùng tới. */
export function translateProps<P>(type: unknown, props: P): P {
  if (typeof type !== 'string' || type === 'style' || type === 'script' || !props) return props
  const next = { ...props } as Record<string, unknown>
  for (const key of TEXT_PROPS) if (typeof next[key] === 'string') next[key] = translate(next[key] as string)
  if (typeof next.children === 'string') next.children = translate(next.children)
  else if (Array.isArray(next.children)) next.children = next.children.map((c) => (typeof c === 'string' ? translate(c) : c))
  return next as P
}
