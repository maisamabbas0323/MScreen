import { useEffect } from 'react'
import { useAppearance } from './hooks/useAppearance'
import { useSettings } from './stores/settings'
import { useUi } from './stores/ui'
import { useRecorder } from './stores/recorder'
import { useCapture } from './stores/capture'
import { useToasts } from './stores/toasts'
import { TitleBar } from './components/TitleBar'
import { NavRail } from './components/NavRail'
import { RecordPage } from './pages/RecordPage'
import { RecordingsPage } from './pages/RecordingsPage'
import { SettingsPage } from './pages/SettingsPage'
import { PlayerOverlay } from './components/PlayerOverlay'
import { Toasts } from './components/Toasts'

export default function App(): React.ReactElement {
  useAppearance()
  const page = useUi((state) => state.page)

  useEffect(() => {
    void useSettings.getState().load().then(() => {
      const settings = useSettings.getState().settings
      if (!settings) return
      const capture = useCapture.getState()
      if (capture.audio === 'system' && !settings.systemAudioEnabled) {
        capture.setAudio('none')
      }
      if (settings.microphoneDeviceId) {
        capture.setMic(settings.microphoneDeviceId, null)
      }
    })
  }, [])

  useEffect(() => {
    return window.mscreen.app.onToast((toast) => {
      useToasts.getState().push(toast.kind, toast.text)
    })
  }, [])

  useEffect(() => {
    return window.mscreen.recorder.onCommand((command) => {
      const store = useRecorder.getState()
      if (command.type === 'start') void store.start()
      else if (command.type === 'pause') store.pause()
      else if (command.type === 'resume') store.resume()
      else if (command.type === 'stop') store.stop()
    })
  }, [])

  return (
    <div className="app">
      <TitleBar />
      <div className="app-body">
        <NavRail />
        <main className="app-main">
          {page === 'record' && <RecordPage />}
          {page === 'recordings' && <RecordingsPage />}
          {page === 'settings' && <SettingsPage />}
        </main>
      </div>
      <PlayerOverlay />
      <Toasts />
    </div>
  )
}
