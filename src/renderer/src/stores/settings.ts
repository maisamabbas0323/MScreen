import { create } from 'zustand'
import type { AppSettings } from '@shared/types'

interface SettingsStore {
  settings: AppSettings | null
  loading: boolean
  load: () => Promise<void>
  update: (patch: Partial<AppSettings>) => Promise<void>
}

export const useSettings = create<SettingsStore>((set) => ({
  settings: null,
  loading: true,
  load: async () => {
    const settings = await window.mscreen.settings.get()
    set({ settings, loading: false })
  },
  update: async (patch) => {
    const settings = await window.mscreen.settings.update(patch)
    set({ settings })
  }
}))
