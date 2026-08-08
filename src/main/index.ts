import { app } from 'electron'
import { IPC } from '../shared/ipc'
import { installDisplayMediaHandler } from './media-handler'
import { registerIpc } from './ipc'
import { registerRegionIpc } from './region'
import { installMediaProtocol, registerMediaScheme } from './media-protocol'
import { createMainWindow, getMainWindow, setForceQuit, showMainWindow } from './windows'
import { createTray } from './tray'
import { registerShortcuts } from './shortcuts'
import { applySettingsSideEffects, loadSettings } from './settings'
import { recorder } from './recorder'
import { recorderEvents } from './events'

const gotLock = app.requestSingleInstanceLock()
if (!gotLock) {
  app.quit()
} else {
  registerMediaScheme()
  app.setAppUserModelId('com.mscreen.app')

  app.on('second-instance', () => {
    showMainWindow()
  })

  app.whenReady().then(async () => {
    installMediaProtocol()
    installDisplayMediaHandler()
    registerIpc()
    registerRegionIpc()

    const settings = await loadSettings()
    applySettingsSideEffects(settings)
    registerShortcuts(settings)

    createMainWindow()
    createTray()

    recorderEvents.on('progress', (sizeBytes) => {
      const win = getMainWindow()
      if (win && !win.isDestroyed()) {
        win.webContents.send(IPC.recorderProgress, { sizeBytes })
      }
    })

    app.on('activate', () => {
      if (!getMainWindow()) createMainWindow()
    })
  })

  app.on('window-all-closed', () => {
    if (process.platform !== 'darwin' && !recorder.isRecording()) {
      app.quit()
    }
  })

  app.on('before-quit', () => {
    setForceQuit(true)
  })

  app.on('will-quit', () => {
    setForceQuit(true)
  })
}
