import type {
  AppSettings,
  CaptureSource,
  PlatformInfo,
  RecorderProgress,
  RecorderSnapshot,
  RecordingCommand,
  RecordingFile,
  RegionRect,
  StartRecordingOptions,
  StorageInfo,
  ToastMessage
} from './types'

export const IPC = {
  windowMinimize: 'window:minimize',
  windowToggleMaximize: 'window:toggle-maximize',
  windowClose: 'window:close',
  windowIsMaximized: 'window:is-maximized',
  windowMaximizedChanged: 'window:maximized-changed',
  windowFocusChanged: 'window:focus-changed',

  captureGetSources: 'capture:get-sources',

  regionOpen: 'region:open',
  regionSelect: 'region:select',
  regionCancel: 'region:cancel',

  recorderPrepare: 'recorder:prepare',
  recorderChunk: 'recorder:chunk',
  recorderFinalize: 'recorder:finalize',
  recorderCancel: 'recorder:cancel',
  recorderGetState: 'recorder:get-state',
  recorderSetRecording: 'recorder:set-recording',
  recorderSetPaused: 'recorder:set-paused',
  recorderStateChanged: 'recorder:state-changed',
  recorderProgress: 'recorder:progress',
  recorderCommand: 'recorder:command',
  recorderError: 'recorder:error',

  recordingsList: 'recordings:list',
  recordingsRename: 'recordings:rename',
  recordingsDelete: 'recordings:delete',
  recordingsReveal: 'recordings:reveal',
  recordingsOpen: 'recordings:open',
  recordingsChanged: 'recordings:changed',

  settingsGet: 'settings:get',
  settingsUpdate: 'settings:update',
  settingsStorageInfo: 'settings:storage-info',
  settingsChooseDirectory: 'settings:choose-directory',
  settingsOpenDirectory: 'settings:open-directory',

  appVersion: 'app:version',
  appPlatform: 'app:platform',
  appQuit: 'app:quit',
  appToast: 'app:toast'
} as const

export interface RecorderPrepareResult {
  outputPath: string
}

export interface MScreenApi {
  platform: NodeJS.Platform
  window: {
    minimize: () => void
    toggleMaximize: () => void
    close: () => void
    isMaximized: () => Promise<boolean>
    onMaximizedChanged: (cb: (maximized: boolean) => void) => () => void
    onFocusChanged: (cb: (focused: boolean) => void) => () => void
  }
  capture: {
    getSources: () => Promise<CaptureSource[]>
  }
  region: {
    open: (displayId: number) => Promise<RegionRect | null>
    select: (rect: RegionRect) => void
    cancel: () => void
  }
  recorder: {
    prepare: (options: StartRecordingOptions) => Promise<RecorderPrepareResult>
    sendChunk: (buffer: ArrayBuffer) => void
    finalize: (durationMs: number) => Promise<RecordingFile>
    cancel: () => Promise<void>
    getState: () => Promise<RecorderSnapshot>
    setRecording: (recording: boolean) => void
    setPaused: (paused: boolean) => void
    onStateChanged: (cb: (state: RecorderSnapshot) => void) => () => void
    onProgress: (cb: (progress: RecorderProgress) => void) => () => void
    onCommand: (cb: (command: RecordingCommand) => void) => () => void
    reportError: (code: string, message: string) => Promise<void>
  }
  recordings: {
    list: () => Promise<RecordingFile[]>
    rename: (id: string, newName: string) => Promise<RecordingFile>
    remove: (id: string) => Promise<void>
    reveal: (path: string) => Promise<void>
    open: (path: string) => Promise<void>
    fileURL: (path: string) => string
    onChanged: (cb: () => void) => () => void
  }
  settings: {
    get: () => Promise<AppSettings>
    update: (patch: Partial<AppSettings>) => Promise<AppSettings>
    getStorageInfo: () => Promise<StorageInfo>
    chooseDirectory: () => Promise<string | null>
    openDirectory: (path: string) => Promise<void>
  }
  app: {
    info: () => Promise<PlatformInfo>
    quit: () => void
    onToast: (cb: (toast: ToastMessage) => void) => () => void
  }
}
