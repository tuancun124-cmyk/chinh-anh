import { create } from 'zustand'

/** Hai màn hình phủ kín app: ghép ảnh và chỉnh video. */
export const useStudio = create<{ open: 'collage' | 'video' | null; show: (open: 'collage' | 'video' | null) => void }>((set) => ({
  open: null, show: (open) => set({ open }),
}))
