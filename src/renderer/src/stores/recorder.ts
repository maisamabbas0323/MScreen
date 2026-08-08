import { create } from 'zustand'
import type { RecordingFile, RecordingPhase, ResolutionPreset, StartRecordingOptions } from '@shared/types'
import { recorderEngine } from '../services/recorderEngine'
import { useCapture } from './capture'
import { useSettings } from './settings'
import { audioBitrateFor, resolveRecordingFormat, videoBitrateFor } from '../services/recordingFormat'
import { useToasts } from './toasts'

const RESOLUTION_PRESETS: Record<ResolutionPreset, { width: number; height: number } | null> = {
  source: null,
  '720p': { width: 1280, height: 720 },
  '1080p': { width: 1920, height: 1080 },
  '1440p': { width: 2560, height: 1440 }
}

/** Fits w×h inside maxW×maxH without upscaling, preserving aspect ratio. */
function fitPreset(width: number, height: number, maxWidth: number, maxHeight: number): { width: number; height: number } {
  const scale = Math.min(maxWidth / width, maxHeight / height, 1)
  return {
    width: Math.max(2, Math.round(width * scale)),
    height: Math.max(2, Math.round(height * scale))
  }
}

interface RecorderStore {
  phase: RecordingPhase
  elapsedMs: number
  sizeBytes: number
  micLevel: number
  sourceName: string | null
  outputPath: string | null
  error: string | null
  lastRecording: RecordingFile | null
  start: (options?: StartRecordingOptions) => Promise<void>
  pause: () => void
  resume: () => void
  stop: () => void
  cancel: () => void
  reset: () => void
}

async function buildOptions(): Promise<StartRecordingOptions> {
  const { settings } = useSettings.getState()
  const capture = useCapture.getState()
  if (!settings) throw new Error('Settings are not ready yet.')

  let mode = capture.mode
  let source = mode === 'window' ? capture.windowSource : capture.screenSource

  if (!source) {
    const sources = await window.mscreen.capture.getSources()
    const screens = sources.filter((candidate) => candidate.kind === 'screen')
    source = screens[0] ?? sources[0] ?? null
    if (!source) throw new Error('No display is available to record.')
    if (mode === 'region') mode = 'screen'
  }

  let region: StartRecordingOptions['region']
  if (mode === 'region') {
    const fallback = source.bounds
      ? {
          x: 0,
          y: 0,
          width: Math.round(source.bounds.width * (source.scaleFactor ?? 1)),
          height: Math.round(source.bounds.height * (source.scaleFactor ?? 1))
        }
      : undefined
    region = capture.region ?? fallback
    if (!region) mode = 'screen'
  }

  const wantsMic = capture.audio === 'microphone' || capture.audio === 'microphone-system'
  const { format, mimeType } = resolveRecordingFormat(settings.outputFormat)

  const preset = RESOLUTION_PRESETS[settings.resolution]
  let render: StartRecordingOptions['render']
  let videoWidth: number | undefined
  let videoHeight: number | undefined

  if (mode === 'region' && region) {
    render = preset
      ? fitPreset(region.width, region.height, preset.width, preset.height)
      : { width: region.width, height: region.height }
  } else if (mode === 'screen' && source.bounds && source.scaleFactor) {
    const physicalWidth = Math.round(source.bounds.width * source.scaleFactor)
    const physicalHeight = Math.round(source.bounds.height * source.scaleFactor)
    if (preset) {
      render = fitPreset(physicalWidth, physicalHeight, preset.width, preset.height)
      videoWidth = render.width
      videoHeight = render.height
    } else {
      videoWidth = physicalWidth
      videoHeight = physicalHeight
    }
  } else if (preset) {
    render = { width: preset.width, height: preset.height }
  }

  return {
    sourceId: source.id,
    sourceName: source.name,
    mode,
    audio: capture.audio,
    micDeviceId: wantsMic && capture.micDeviceId ? capture.micDeviceId : undefined,
    region,
    format,
    mimeType,
    fps: settings.frameRate,
    videoBitrate: videoBitrateFor(settings.quality),
    audioBitrate: capture.audio === 'none' ? 0 : audioBitrateFor(settings.audioQuality),
    render,
    videoWidth,
    videoHeight
  }
}

export const useRecorder = create<RecorderStore>((set, get) => ({
  phase: 'idle',
  elapsedMs: 0,
  sizeBytes: 0,
  micLevel: 0,
  sourceName: null,
  outputPath: null,
  error: null,
  lastRecording: null,

  start: async (options) => {
    const { phase } = get()
    if (phase === 'recording' || phase === 'preparing' || phase === 'paused') return
    set({ error: null, lastRecording: null, sizeBytes: 0, elapsedMs: 0, micLevel: 0 })
    try {
      const resolved = options ?? (await buildOptions())
      set({ sourceName: resolved.sourceName })
      await recorderEngine.start(resolved)
    } catch (error) {
      set({ phase: 'error', error: (error as Error).message })
    }
  },

  pause: () => recorderEngine.pause(),
  resume: () => recorderEngine.resume(),
  stop: () => recorderEngine.stop(),
  cancel: () => {
    void recorderEngine.cancel()
  },
  reset: () => {
    set({
      phase: 'idle',
      elapsedMs: 0,
      sizeBytes: 0,
      micLevel: 0,
      sourceName: null,
      outputPath: null,
      error: null,
      lastRecording: null
    })
  }
}))

recorderEngine.setListeners({
  onPhase: (phase, error) =>
    useRecorder.setState({ phase, error: error ?? null }),
  onElapsed: (elapsedMs) => useRecorder.setState({ elapsedMs }),
  onSize: (sizeBytes) => useRecorder.setState({ sizeBytes }),
  onMicLevel: (micLevel) => useRecorder.setState({ micLevel }),
  onSaved: (file) => {
    useRecorder.setState({ lastRecording: file, sizeBytes: file.size })
    useToasts.getState().push('success', 'Recording saved.')
  }
})
