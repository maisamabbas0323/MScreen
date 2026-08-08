import { create } from 'zustand'

export type Page = 'record' | 'recordings' | 'settings'

interface UiStore {
  page: Page
  playerPath: string | null
  playerDurationMs: number | null
  setPage: (page: Page) => void
  openPlayer: (path: string, durationMs?: number | null) => void
  closePlayer: () => void
}

export const useUi = create<UiStore>((set) => ({
  page: 'record',
  playerPath: null,
  playerDurationMs: null,
  setPage: (page) => set({ page }),
  openPlayer: (playerPath, playerDurationMs = null) => set({ playerPath, playerDurationMs }),
  closePlayer: () => set({ playerPath: null, playerDurationMs: null })
}))
