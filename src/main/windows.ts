import { join } from 'node:path'
import { BrowserWindow } from 'electron'
import { IPC } from '../shared/ipc'
import { createMarkImage } from './icon'
import { getCachedSettings } from './settings'

let mainWindow: BrowserWindow | null = null
let forceQuit = false

export function setForceQuit(value: boolean): void {
  forceQuit = value
}

export function getMainWindow(): BrowserWindow | null {
  return mainWindow
}

export function sendToRenderer(channel: string, payload?: unknown): void {
  if (mainWindow && !mainWindow.isDestroyed()) {
    mainWindow.webContents.send(channel, payload)
  }
}

export function showMainWindow(): void {
  if (!mainWindow) return
  if (mainWindow.isMinimized()) mainWindow.restore()
  mainWindow.show()
  mainWindow.focus()
}

export function createMainWindow(): BrowserWindow {
  const win = new BrowserWindow({
    width: 1120,
    height: 740,
    minWidth: 900,
    minHeight: 600,
    show: false,
    frame: false,
    titleBarStyle: process.platform === 'darwin' ? 'hiddenInset' : 'default',
    backgroundColor: '#0a0a0a',
    icon: process.platform === 'win32' ? createMarkImage(32, false) : undefined,
    webPreferences: {
      preload: join(__dirname, '../preload/index.js'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: false,
      backgroundThrottling: false,
      spellcheck: false
    }
  })

  win.on('maximize', () => sendToRenderer(IPC.windowMaximizedChanged, true))
  win.on('unmaximize', () => sendToRenderer(IPC.windowMaximizedChanged, false))
  win.on('focus', () => sendToRenderer(IPC.windowFocusChanged, true))
  win.on('blur', () => sendToRenderer(IPC.windowFocusChanged, false))

  // Closing the window while a recording is running should hand off to
  // the tray instead of silently killing the capture.
  win.on('close', (event) => {
    if (forceQuit) return
    if (getCachedSettings().minimizeToTray) {
      event.preventDefault()
      win.hide()
    }
  })

  win.on('ready-to-show', () => {
    win.show()
  })

  win.webContents.setWindowOpenHandler(() => ({ action: 'deny' }))

  if (process.env['ELECTRON_RENDERER_URL']) {
    void win.loadURL(process.env['ELECTRON_RENDERER_URL'])
  } else {
    void win.loadFile(join(__dirname, '../renderer/index.html'))
  }

  mainWindow = win
  win.on('closed', () => {
    if (mainWindow === win) mainWindow = null
  })
  return win
}
