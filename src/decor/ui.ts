import { create } from 'zustand'
import type { PenStyle } from './types'

export type DecorTab = 'text' | 'sticker' | 'draw'

interface DecorUi {
  tab: DecorTab
  selected: string | null
  pen: { size: number; color: string; style: PenStyle }
  set: (patch: Partial<Pick<DecorUi, 'tab' | 'selected' | 'pen'>>) => void
}

export const useDecorUi = create<DecorUi>((set) => ({
  tab: 'text', selected: null, pen: { size: 0.012, color: '#ffffff', style: 'pen' }, set,
}))
