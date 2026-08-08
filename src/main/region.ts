import { join } from 'node:path'
import { BrowserWindow, desktopCapturer, ipcMain, screen } from 'electron'
import { IPC } from '../shared/ipc'
import type { RegionRect } from '../shared/types'
import { recorder } from './recorder'

const PRELOAD = join(__dirname, '../preload/index.js')

let pickerWindow: BrowserWindow | null = null
let pendingResolve: ((rect: RegionRect | null) => void) | null = null

function isRegionRect(value: unknown): value is RegionRect {
  if (typeof value !== 'object' || value === null) return false
  const rect = value as Record<string, unknown>
  return (
    Number.isFinite(rect.x) &&
    Number.isFinite(rect.y) &&
    Number.isFinite(rect.width) &&
    Number.isFinite(rect.height) &&
    Number(rect.width) > 0 &&
    Number(rect.height) > 0
  )
}

function finishPicker(rect: RegionRect | null): void {
  const win = pickerWindow
  pickerWindow = null
  if (win && !win.isDestroyed()) win.close()
  const resolve = pendingResolve
  pendingResolve = null
  if (resolve) resolve(rect)
}

async function openPicker(display: Electron.Display): Promise<RegionRect | null> {
  const sources = await desktopCapturer.getSources({ types: ['screen'] })
  const source =
    sources.find((candidate) => {
      const match = /:(\d+)$/.exec(candidate.id)
      return match !== null && Number(match[1]) === display.id
    }) ?? sources[0]
  if (!source) return null
  recorder.setPendingSourceId(source.id)

  const { bounds } = display

  const win = new BrowserWindow({
    x: bounds.x,
    y: bounds.y,
    width: bounds.width,
    height: bounds.height,
    frame: false,
    show: false,
    alwaysOnTop: true,
    skipTaskbar: true,
    resizable: false,
    movable: false,
    minimizable: false,
    maximizable: false,
    fullscreenable: false,
    backgroundColor: '#000000',
    webPreferences: {
      preload: PRELOAD,
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: false,
      backgroundThrottling: false
    }
  })
  pickerWindow = win

  win.setAlwaysOnTop(true, 'pop-up-menu')

  win.on('closed', () => {
    if (pickerWindow === win) finishPicker(null)
  })

  win.on('ready-to-show', () => {
    win.show()
    win.focus()
  })

  const url = process.env['ELECTRON_RENDERER_URL']
  if (url) {
    void win.loadURL(`${url}/region.html`)
  } else {
    void win.loadFile(join(__dirname, '../renderer/region.html'))
  }

  return new Promise<RegionRect | null>((resolve) => {
    pendingResolve = resolve
  })
}

export function registerRegionIpc(): void {
  ipcMain.handle(IPC.regionOpen, async (_event, displayId: unknown) => {
    if (pickerWindow) return null
    if (typeof displayId !== 'number' || !Number.isFinite(displayId)) return null
    const display = screen.getAllDisplays().find((candidate) => candidate.id === displayId)
    if (!display) return null
    return openPicker(display)
  })

  ipcMain.on(IPC.regionSelect, (_event, rect: unknown) => {
    if (pickerWindow) finishPicker(isRegionRect(rect) ? rect : null)
  })

  ipcMain.on(IPC.regionCancel, () => {
    if (pickerWindow) finishPicker(null)
  })
}
