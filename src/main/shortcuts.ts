import { globalShortcut } from 'electron'
import { IPC } from '../shared/ipc'
import type { AppSettings } from '../shared/types'
import { recorder } from './recorder'
import { sendToRenderer, showMainWindow } from './windows'

/**
 * Global hotkeys. Re-registered whenever the user edits shortcuts in
 * settings. Each binding only relays a command to the renderer — the
 * renderer is the single source of truth for recording state.
 */
export function registerShortcuts(settings: AppSettings): void {
  globalShortcut.unregisterAll()

  const bindings: Array<[string, () => void]> = [
    [
      settings.shortcuts.toggleRecording,
      () => {
        sendToRenderer(IPC.recorderCommand, { type: recorder.isRecording() ? 'stop' : 'start' })
      }
    ],
    [
      settings.shortcuts.pauseResume,
      () => {
        if (!recorder.isRecording()) return
        sendToRenderer(IPC.recorderCommand, { type: recorder.isPaused() ? 'resume' : 'pause' })
      }
    ],
    [
      settings.shortcuts.openMScreen,
      () => {
        showMainWindow()
      }
    ]
  ]

  for (const [accelerator, callback] of bindings) {
    try {
      globalShortcut.register(accelerator, callback)
    } catch {
      // A shortcut that is already owned by another application cannot
      // be registered; the setting stays but silently falls back.
    }
  }
}
