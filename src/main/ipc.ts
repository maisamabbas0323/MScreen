import { app, dialog, ipcMain, shell } from 'electron'
import { IPC } from '../shared/ipc'
import type { StartRecordingOptions } from '../shared/types'
import { getCaptureSources } from './displays'
import { getStorageInfo, recorder } from './recorder'
import { deleteRecording, listRecordings, renameRecording } from './storage'
import { loadSettings, updateSettings } from './settings'
import { registerShortcuts } from './shortcuts'
import { getMainWindow, sendToRenderer, setForceQuit } from './windows'

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function isString(value: unknown): value is string {
  return typeof value === 'string'
}

function isNumber(value: unknown): value is number {
  return typeof value === 'number' && Number.isFinite(value)
}

function isBoolean(value: unknown): value is boolean {
  return typeof value === 'boolean'
}

function assertString(value: unknown, name: string): string {
  if (!isString(value) || value.length === 0) {
    throw new Error(`${name} must be a non-empty string`)
  }
  return value
}

function validateStartOptions(value: unknown): StartRecordingOptions {
  if (!isPlainObject(value)) throw new Error('Invalid recording options')
  const options = value as Record<string, unknown>

  const mode = options.mode
  const audio = options.audio
  if (!['screen', 'window', 'region'].includes(mode as string)) throw new Error('Invalid capture mode')
  if (!['none', 'microphone', 'system', 'microphone-system'].includes(audio as string)) {
    throw new Error('Invalid audio selection')
  }

  return {
    sourceId: assertString(options.sourceId, 'sourceId'),
    sourceName: isString(options.sourceName) ? options.sourceName : 'Recording',
    mode: mode as StartRecordingOptions['mode'],
    audio: audio as StartRecordingOptions['audio'],
    micDeviceId: isString(options.micDeviceId) ? options.micDeviceId : undefined,
    region: isPlainObject(options.region)
      ? {
          x: Number(options.region.x) || 0,
          y: Number(options.region.y) || 0,
          width: Number(options.region.width) || 0,
          height: Number(options.region.height) || 0
        }
      : undefined,
    format: options.format === 'webm' ? 'webm' : 'mp4',
    mimeType: assertString(options.mimeType, 'mimeType'),
    fps: isNumber(options.fps) ? options.fps : 30,
    videoBitrate: isNumber(options.videoBitrate) ? options.videoBitrate : 8_000_000,
    audioBitrate: isNumber(options.audioBitrate) ? options.audioBitrate : 256_000,
    videoWidth: isNumber(options.videoWidth) ? options.videoWidth : undefined,
    videoHeight: isNumber(options.videoHeight) ? options.videoHeight : undefined
  }
}

function sendToast(kind: 'info' | 'success' | 'error', text: string): void {
  sendToRenderer(IPC.appToast, { id: Date.now(), kind, text })
}

function broadcastRecordingsChanged(): void {
  sendToRenderer(IPC.recordingsChanged)
}

export function registerIpc(): void {
  // --- window controls -------------------------------------------------

  ipcMain.on(IPC.windowMinimize, () => getMainWindow()?.minimize())

  ipcMain.on(IPC.windowToggleMaximize, () => {
    const win = getMainWindow()
    if (!win) return
    if (win.isMaximized()) win.unmaximize()
    else win.maximize()
  })

  ipcMain.on(IPC.windowClose, () => getMainWindow()?.close())

  ipcMain.handle(IPC.windowIsMaximized, () => getMainWindow()?.isMaximized() ?? false)

  // --- capture sources ---------------------------------------------------

  ipcMain.handle(IPC.captureGetSources, () => getCaptureSources())

  // --- recorder ----------------------------------------------------------

  ipcMain.handle(IPC.recorderPrepare, (_event, options: unknown) =>
    recorder.prepare(validateStartOptions(options))
  )

  ipcMain.on(IPC.recorderChunk, (_event, buffer: unknown) => {
    if (buffer instanceof ArrayBuffer) {
      recorder.writeChunk(Buffer.from(new Uint8Array(buffer)))
    }
  })

  ipcMain.handle(IPC.recorderFinalize, async (_event, durationMs: unknown) => {
    if (!isNumber(durationMs) || durationMs < 0) throw new Error('Invalid duration')
    const file = await recorder.finalize(durationMs)
    broadcastRecordingsChanged()
    return file
  })

  ipcMain.handle(IPC.recorderCancel, () => recorder.cancel())

  ipcMain.handle(IPC.recorderGetState, () => recorder.getSnapshot())

  ipcMain.on(IPC.recorderSetRecording, (_event, value: unknown) => {
    if (isBoolean(value)) recorder.setRecording(value)
  })

  ipcMain.on(IPC.recorderSetPaused, (_event, value: unknown) => {
    if (isBoolean(value)) recorder.setPaused(value)
  })

  ipcMain.handle(IPC.recorderError, (_event, payload: unknown) => {
    if (isPlainObject(payload) && isString(payload.message)) {
      sendToast('error', payload.message)
    }
  })

  // --- recordings --------------------------------------------------------

  ipcMain.handle(IPC.recordingsList, () => listRecordings())

  ipcMain.handle(IPC.recordingsRename, (_event, id: unknown, newName: unknown) =>
    renameRecording(assertString(id, 'id'), assertString(newName, 'name'))
  )

  ipcMain.handle(IPC.recordingsDelete, async (_event, id: unknown) => {
    await deleteRecording(assertString(id, 'id'))
    broadcastRecordingsChanged()
  })

  ipcMain.handle(IPC.recordingsReveal, (_event, path: unknown) => {
    shell.showItemInFolder(assertString(path, 'path'))
  })

  ipcMain.handle(IPC.recordingsOpen, (_event, path: unknown) => shell.openPath(assertString(path, 'path')))

  // --- settings ----------------------------------------------------------

  ipcMain.handle(IPC.settingsGet, () => loadSettings())

  ipcMain.handle(IPC.settingsUpdate, async (_event, patch: unknown) => {
    if (!isPlainObject(patch)) throw new Error('Invalid settings patch')
    const settings = await updateSettings(patch)
    registerShortcuts(settings)
    return settings
  })

  ipcMain.handle(IPC.settingsStorageInfo, () => getStorageInfo())

  ipcMain.handle(IPC.settingsChooseDirectory, async () => {
    const win = getMainWindow()
    const options: Electron.OpenDialogOptions = {
      title: 'Choose where to save recordings',
      properties: ['openDirectory', 'createDirectory']
    }
    const result = win
      ? await dialog.showOpenDialog(win, options)
      : await dialog.showOpenDialog(options)
    if (result.canceled || result.filePaths.length === 0) return null
    return result.filePaths[0]
  })

  ipcMain.handle(IPC.settingsOpenDirectory, (_event, path: unknown) => shell.openPath(assertString(path, 'path')))

  // --- app ---------------------------------------------------------------

  ipcMain.handle(IPC.appVersion, () => app.getVersion())

  ipcMain.handle(IPC.appPlatform, () => process.platform)

  ipcMain.on(IPC.appQuit, () => {
    setForceQuit(true)
  })
}
export { sendToast }
