import { contextBridge, ipcRenderer } from 'electron'
import { IPC } from '../shared/ipc'
import type { MScreenApi } from '../shared/ipc'
import type { CaptureSource, PlatformInfo, RecordingFile, RegionRect, StartRecordingOptions } from '../shared/types'

type Unsubscribe = () => void

function subscribe<T>(channel: string, callback: (payload: T) => void): Unsubscribe {
  const listener = (_event: Electron.IpcRendererEvent, payload: T): void => callback(payload)
  ipcRenderer.on(channel, listener)
  return () => {
    ipcRenderer.removeListener(channel, listener)
  }
}

const api: MScreenApi = {
  platform: process.platform,
  window: {
    minimize: () => ipcRenderer.send(IPC.windowMinimize),
    toggleMaximize: () => ipcRenderer.send(IPC.windowToggleMaximize),
    close: () => ipcRenderer.send(IPC.windowClose),
    isMaximized: () => ipcRenderer.invoke(IPC.windowIsMaximized),
    onMaximizedChanged: (callback) => subscribe(IPC.windowMaximizedChanged, callback),
    onFocusChanged: (callback) => subscribe(IPC.windowFocusChanged, callback)
  },
  capture: {
    getSources: () => ipcRenderer.invoke(IPC.captureGetSources) as Promise<CaptureSource[]>
  },
  region: {
    open: (displayId: number) => ipcRenderer.invoke(IPC.regionOpen, displayId),
    select: (rect: RegionRect) => ipcRenderer.send(IPC.regionSelect, rect),
    cancel: () => ipcRenderer.send(IPC.regionCancel)
  },
  recorder: {
    prepare: (options: StartRecordingOptions) => ipcRenderer.invoke(IPC.recorderPrepare, options),
    sendChunk: (buffer: ArrayBuffer) => ipcRenderer.send(IPC.recorderChunk, buffer),
    finalize: (durationMs: number) => ipcRenderer.invoke(IPC.recorderFinalize, durationMs),
    cancel: () => ipcRenderer.invoke(IPC.recorderCancel),
    getState: () => ipcRenderer.invoke(IPC.recorderGetState),
    setRecording: (recording: boolean) => ipcRenderer.send(IPC.recorderSetRecording, recording),
    setPaused: (paused: boolean) => ipcRenderer.send(IPC.recorderSetPaused, paused),
    onStateChanged: (callback) => subscribe(IPC.recorderStateChanged, callback),
    onProgress: (callback) => subscribe(IPC.recorderProgress, callback),
    onCommand: (callback) => subscribe(IPC.recorderCommand, callback),
    reportError: (code: string, message: string) => ipcRenderer.invoke(IPC.recorderError, { code, message })
  },
  recordings: {
    list: () => ipcRenderer.invoke(IPC.recordingsList) as Promise<RecordingFile[]>,
    rename: (id: string, newName: string) => ipcRenderer.invoke(IPC.recordingsRename, id, newName),
    remove: (id: string) => ipcRenderer.invoke(IPC.recordingsDelete, id),
    reveal: (path: string) => ipcRenderer.invoke(IPC.recordingsReveal, path),
    open: (path: string) => ipcRenderer.invoke(IPC.recordingsOpen, path),
    fileURL: (path: string) =>
      `mscreen://media/${path.replace(/\\/g, '/').split('/').map(encodeURIComponent).join('/')}`,
    onChanged: (callback) => subscribe(IPC.recordingsChanged, callback)
  },
  settings: {
    get: () => ipcRenderer.invoke(IPC.settingsGet),
    update: (patch) => ipcRenderer.invoke(IPC.settingsUpdate, patch),
    getStorageInfo: () => ipcRenderer.invoke(IPC.settingsStorageInfo),
    chooseDirectory: () => ipcRenderer.invoke(IPC.settingsChooseDirectory),
    openDirectory: (path: string) => ipcRenderer.invoke(IPC.settingsOpenDirectory, path)
  },
  app: {
    info: async () => {
      const [version, platform] = await Promise.all([
        ipcRenderer.invoke(IPC.appVersion) as Promise<string>,
        ipcRenderer.invoke(IPC.appPlatform) as Promise<PlatformInfo['platform']>
      ])
      return { version, platform }
    },
    quit: () => ipcRenderer.send(IPC.appQuit),
    onToast: (callback) => subscribe(IPC.appToast, callback)
  }
}

contextBridge.exposeInMainWorld('mscreen', api)
