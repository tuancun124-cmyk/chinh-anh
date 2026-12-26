import { create } from 'zustand'
import type { ComponentType } from 'react'
import { BEAUTY_KEYS, NO_BEAUTY } from '../../beauty/amounts'
import { useDecorUi, type DecorTab } from '../../decor/ui'
import { useEditor } from '../../editor/edit-stack/store'
import type { EditState } from '../../editor/edit-stack/types'
import { AiDenoise } from '../../editor/tools/AiDenoise'
import { CONTROLS, useBeautyUi, type Group } from '../../editor/tools/BeautyTool'
import { getTool, type ToolId } from '../../editor/tools/registry'
import { pickReshape } from '../../editor/tools/ReshapeTool'
import { useReshapeUi } from '../../reshape/ui'
import type { GlyphName } from '../ui/glyphs'
import { BeautyPicker, DetailPicker, FilmPicker, LightPicker } from './pickers'
import { LooksStrip } from './LooksStrip'

/**
 * Bảng công cụ của điện thoại, xếp theo thói quen EPIK / Wink: gọi tên việc
 * muốn làm ("Xóa vật", "Trang điểm") thay vì tên công cụ. Nhiều mục có thể
 * cùng mở một công cụ, mỗi mục vào một góc của nó.
 */
export interface Entry {
  id: string
  label: string
  tool: ToolId
  glyph?: GlyphName
  /** Đặt công cụ vào đúng góc sau khi mở. */
  enter?: () => void
  /** Bảng riêng cho điện thoại, thấp vừa đủ. Không có thì dùng bảng gốc. */
  Body?: ComponentType
  isDirty?: (e: EditState) => boolean
  reset?: (e: EditState) => Partial<EditState>
}

const beauty = (group: Group, label: string, glyph: GlyphName): Entry => {
  const keys = BEAUTY_KEYS.filter((k) => CONTROLS.some((c) => c.key === k && c.group === group))
  return {
    id: group, label, glyph, tool: 'beauty', Body: BeautyPicker,
    enter: () => useBeautyUi.getState().setGroup(group),
    isDirty: (e) => keys.some((k) => e.beauty[k] !== 0),
    reset: (e) => ({ beauty: { ...e.beauty, ...Object.fromEntries(keys.map((k) => [k, NO_BEAUTY[k]])) } }),
  }
}

type Brush = 'heal' | 'blur' | 'mosaic'
const brush = (id: Brush, label: string, glyph: GlyphName): Entry => {
  const mine = (mode: string) => (id === 'heal' ? mode !== 'blur' && mode !== 'mosaic' : mode === id)
  return {
    id, label, glyph, tool: 'retouch',
    enter: () => useEditor.getState().setRetouchBrush({ mode: id }),
    isDirty: (e) => e.retouch.some((s) => mine(s.mode)),
    reset: (e) => ({ retouch: e.retouch.filter((s) => !mine(s.mode)) }),
  }
}

const decor = (kind: DecorTab, label: string, glyph?: GlyphName): Entry => ({
  id: kind, label, glyph, tool: 'decor',
  enter: () => useDecorUi.getState().set({ tab: kind, selected: null }),
  isDirty: (e) => e.decor.items.some((i) => i.kind === kind),
  reset: (e) => ({ decor: { ...e.decor, items: e.decor.items.filter((i) => i.kind !== kind) } }),
})

const DETAIL_ZERO = { clarity: 0, texture: 0, dehaze: 0, sharpen: 0, denoiseLuma: 0, denoiseChroma: 0 }

export type TabId = 'edit' | 'beauty' | 'design' | 'quality'

export const TABS: { id: TabId; label: string; entries: Entry[] }[] = [
  {
    id: 'edit',
    label: 'Chỉnh sửa',
    entries: [
      { id: 'looks', label: 'Bộ lọc', tool: 'looks', Body: LooksStrip },
      { id: 'light', label: 'Điều chỉnh', tool: 'light', Body: LightPicker },
      { id: 'crop', label: 'Cắt, xoay', tool: 'crop' },
      brush('heal', 'Xóa vật', 'erase'),
      { id: 'effect', label: 'Hiệu ứng', tool: 'effect' },
      brush('blur', 'Làm mờ', 'blur'),
      brush('mosaic', 'Che ô', 'mosaic'),
      { id: 'film', label: 'Phim', tool: 'grain', Body: FilmPicker },
      { id: 'masks', label: 'Vùng chọn', tool: 'masks' },
      { id: 'mixer', label: 'Từng màu', tool: 'mixer' },
      { id: 'curves', label: 'Đường cong', tool: 'curves' },
      { id: 'grade', label: 'Phối màu', tool: 'grade' },
      { id: 'lens', label: 'Chỉnh méo', tool: 'lens' },
      { id: 'raw', label: 'RAW', tool: 'raw' },
    ],
  },
  {
    id: 'beauty',
    label: 'Làm đẹp',
    entries: [
      beauty('skin', 'Da', 'smooth'),
      beauty('shape', 'Nét mặt', 'slim'),
      beauty('makeup', 'Trang điểm', 'lips'),
      {
        id: 'reshape', label: 'Nắn dáng', tool: 'reshape',
        enter: () => { if (useReshapeUi.getState().mode === 'stretch') pickReshape('push') },
        isDirty: (e) => e.reshape.strokes.length > 0,
        reset: (e) => ({ reshape: { ...e.reshape, strokes: [] } }),
      },
      {
        id: 'legs', label: 'Kéo chân', glyph: 'legs', tool: 'reshape',
        enter: () => pickReshape('stretch'),
        isDirty: (e) => Boolean(e.reshape.stretch?.amount),
        reset: (e) => ({ reshape: { ...e.reshape, stretch: e.reshape.stretch && { ...e.reshape.stretch, amount: 0 } } }),
      },
    ],
  },
  {
    id: 'design',
    label: 'Trang trí',
    entries: [
      decor('text', 'Chữ'),
      decor('sticker', 'Nhãn dán', 'sticker'),
      decor('draw', 'Vẽ tay', 'pen'),
      { id: 'frame', label: 'Khung viền', tool: 'frame' },
    ],
  },
  {
    id: 'quality',
    label: 'Làm nét',
    entries: [
      { id: 'upscale', label: 'Phóng nét', tool: 'upscale' },
      {
        id: 'denoise', label: 'Khử nhiễu AI', glyph: 'noise', tool: 'detail', Body: AiDenoise,
        isDirty: (e) => e.aiDenoise > 0,
        reset: () => ({ aiDenoise: 0 }),
      },
      {
        id: 'detail', label: 'Độ nét', tool: 'detail', Body: DetailPicker,
        isDirty: (e) => (Object.keys(DETAIL_ZERO) as (keyof typeof DETAIL_ZERO)[]).some((k) => e[k] !== 0),
        reset: () => DETAIL_ZERO,
      },
    ],
  },
]

const ALL = TABS.flatMap((t) => t.entries)

/** Mục đang mở. Công cụ mở bằng đường khác (phím tắt) thì lấy mục đầu tiên của nó. */
export function entryFor(id: string | null, tool: ToolId | null): Entry | null {
  if (!tool) return null
  return ALL.find((e) => e.id === id && e.tool === tool) ?? ALL.find((e) => e.tool === tool) ?? null
}

export function isEntryDirty(entry: Entry, edits: EditState): boolean {
  return (entry.isDirty ?? getTool(entry.tool)!.isDirty)(edits)
}

export function resetEntry(entry: Entry, edits: EditState): Partial<EditState> {
  return (entry.reset ?? getTool(entry.tool)!.reset)(edits)
}

export const ONE_TAP = 'one-tap'

export const useMenu = create<{
  tab: TabId
  entry: string | null
  /** Công cụ chọn ở trang chủ, mở ngay khi ảnh hiện lên. */
  pending: string | null
}>(() => ({ tab: 'edit', entry: null, pending: null }))

export function launch(id: string) {
  const editor = useEditor.getState()
  if (id === ONE_TAP) {
    useMenu.setState({ tab: 'beauty' })
    void editor.beautifyOneTap()
    return
  }
  const entry = ALL.find((e) => e.id === id)
  if (!entry) return
  useMenu.setState({ tab: TABS.find((t) => t.entries.includes(entry))!.id, entry: id })
  if (editor.activeTool !== entry.tool) editor.openTool(entry.tool)
  // Sau khi mở: bấm ✗ thì cả bước chuẩn bị này cũng được trả lại.
  entry.enter?.()
}
