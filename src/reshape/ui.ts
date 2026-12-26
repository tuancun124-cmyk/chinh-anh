import { create } from 'zustand'
import type { WarpMode } from './warp'

/** Cọ đang cầm. Không phải chỉnh sửa, nên không nằm trong edits. */
export const useReshapeUi = create<{
  mode: WarpMode | 'stretch'
  size: number
  strength: number
  set: (patch: Partial<{ mode: WarpMode | 'stretch'; size: number; strength: number }>) => void
}>((set) => ({ mode: 'push', size: 0.12, strength: 60, set }))
