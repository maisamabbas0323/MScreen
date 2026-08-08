export type CaptureMode = 'screen' | 'window' | 'region'

export type AudioSelection = 'none' | 'microphone' | 'system' | 'microphone-system'

export type Quality = 'good' | 'better' | 'best'

export type ResolutionPreset = 'source' | '720p' | '1080p' | '1440p'

export type RecordingPhase =
  | 'idle'
  | 'preparing'
  | 'recording'
  | 'paused'
  | 'stopping'
  | 'processing'
  | 'completed'
  | 'error'

export interface Size {
  width: number
  height: number
}

export interface RegionRect extends Size {
  x: number
  y: number
}

export interface CaptureSource {
  id: string
  name: string
  kind: 'screen' | 'window'
  displayId?: number
  scaleFactor?: number
  bounds?: RegionRect
  thumbnail?: string
  appName?: string
}

export interface AudioDevice {
  deviceId: string
  label: string
  isDefault: boolean
}

export interface StartRecordingOptions {
  sourceId: string
  sourceName: string
  mode: CaptureMode
  audio: AudioSelection
  micDeviceId?: string
  region?: RegionRect
  format: 'mp4' | 'webm'
  mimeType: string
  fps: number
  videoBitrate: number
  audioBitrate: number
  videoWidth?: number
  videoHeight?: number
  /** When set, the captured stream is re-rendered onto a canvas at this
   *  exact size — the one place resolution presets are truly enforced. */
  render?: Size
}

export interface RecordingFile {
  id: string
  name: string
  path: string
  size: number
  createdAt: number
  durationMs: number | null
  format: 'mp4' | 'webm'
}

export interface RecorderSnapshot {
  phase: RecordingPhase
  elapsedMs: number
  sourceName: string | null
  outputPath: string | null
  error: string | null
}

export interface RecorderProgress {
  elapsedMs: number
  sizeBytes: number
}

export interface RecordingCommand {
  type: 'start' | 'pause' | 'resume' | 'stop'
}

export interface ShortcutConfig {
  toggleRecording: string
  pauseResume: string
  openMScreen: string
}

export interface AppSettings {
  outputFormat: 'mp4' | 'webm'
  frameRate: 30 | 60
  quality: Quality
  resolution: ResolutionPreset
  outputDirectory: string
  defaultCaptureMode: CaptureMode
  microphoneDeviceId: string | null
  systemAudioEnabled: boolean
  audioQuality: 'medium' | 'high'
  appearance: 'dark' | 'light' | 'system'
  startWithSystem: boolean
  minimizeToTray: boolean
  showRecordingIndicator: boolean
  confirmBeforeDelete: boolean
  shortcuts: ShortcutConfig
}

export interface StorageInfo {
  directory: string
  freeBytes: number
  totalBytes: number
}

export interface ToastMessage {
  id: number
  kind: 'info' | 'success' | 'error'
  text: string
}

export interface PlatformInfo {
  platform: 'win32' | 'darwin' | 'linux'
  version: string
}
