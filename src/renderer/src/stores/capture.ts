import { create } from 'zustand'
import type { AudioSelection, CaptureMode, CaptureSource, RegionRect } from '@shared/types'

export interface CaptureSelection {
  mode: CaptureMode
  screenSource: CaptureSource | null
  windowSource: CaptureSource | null
  region: RegionRect | null
  audio: AudioSelection
  micDeviceId: string | null
  micLabel: string | null
}

interface CaptureStore extends CaptureSelection {
  setMode: (mode: CaptureMode) => void
  setScreenSource: (source: CaptureSource | null) => void
  setWindowSource: (source: CaptureSource | null) => void
  setRegion: (region: RegionRect | null) => void
  setAudio: (audio: AudioSelection) => void
  setMic: (deviceId: string | null, label: string | null) => void
  reset: () => void
}

const initialState: CaptureSelection = {
  mode: 'screen',
  screenSource: null,
  windowSource: null,
  region: null,
  audio: 'system',
  micDeviceId: null,
  micLabel: null
}

export const useCapture = create<CaptureStore>((set) => ({
  ...initialState,
  setMode: (mode) => set({ mode }),
  setScreenSource: (screenSource) => set({ screenSource }),
  setWindowSource: (windowSource) => set({ windowSource }),
  setRegion: (region) => set({ region }),
  setAudio: (audio) => set({ audio }),
  setMic: (micDeviceId, micLabel) => set({ micDeviceId, micLabel }),
  reset: () => set(initialState)
}))
