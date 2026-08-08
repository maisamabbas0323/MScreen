import { app, Menu, Tray, nativeImage } from 'electron'
import { IPC } from '../shared/ipc'
import { createMarkPNG } from './icon'
import { recorder } from './recorder'
import { recorderEvents } from './events'
import { setForceQuit, showMainWindow, sendToRenderer } from './windows'

let tray: Tray | null = null
let lastRecording = false
let lastPaused = false

function buildMenu(): Menu {
  const recording = recorder.isRecording()
  const paused = recorder.isPaused()

  return Menu.buildFromTemplate([
    {
      label: recording ? 'Stop Recording' : 'Start Recording',
      click: () => {
        sendToRenderer(IPC.recorderCommand, { type: recording ? 'stop' : 'start' })
        if (!recording) showMainWindow()
      }
    },
    {
      label: paused ? 'Resume Recording' : 'Pause Recording',
      enabled: recording,
      click: () => {
        sendToRenderer(IPC.recorderCommand, { type: paused ? 'resume' : 'pause' })
      }
    },
    { type: 'separator' },
    {
      label: 'Open MScreen',
      click: () => showMainWindow()
    },
    { type: 'separator' },
    {
      label: 'Quit MScreen',
      click: () => {
        setForceQuit(true)
        app.quit()
      }
    }
  ])
}

function refreshMenu(): void {
  if (!tray) return
  tray.setContextMenu(buildMenu())
  tray.setToolTip(recorder.isRecording() ? 'MScreen — recording' : 'MScreen')
}

export function createTray(): void {
  if (tray) return

  const image = nativeImage.createFromBuffer(createMarkPNG(process.platform === 'darwin' ? 18 : 32, process.platform === 'darwin'))
  tray = new Tray(image)
  tray.setToolTip('MScreen')
  tray.setContextMenu(buildMenu())
  tray.on('click', () => showMainWindow())

  recorderEvents.on('recording-state', ({ recording, paused }) => {
    if (recording !== lastRecording || paused !== lastPaused) {
      lastRecording = recording
      lastPaused = paused
      refreshMenu()
    }
  })
}
