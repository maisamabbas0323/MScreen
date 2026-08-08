import { BrandMark } from '../components/BrandMark'
import { CapturePanels } from '../components/capture/CapturePanels'
import { AudioPanel } from '../components/audio/AudioPanel'
import { RecordingSettings } from '../components/recording/RecordingSettings'
import { FloatingToolbar } from '../components/FloatingToolbar'
import { Icon } from '../components/icons'
import { useCapture } from '../stores/capture'
import type { AudioSelection } from '@shared/types'

function audioLabel(audio: AudioSelection): string {
  if (audio === 'microphone-system') return 'System + Mic'
  if (audio === 'system') return 'System audio'
  if (audio === 'microphone') return 'Microphone'
  return 'No audio'
}

export function RecordPage(): React.ReactElement {
  const audio = useCapture((state) => state.audio)

  return (
    <div className="page record-page">
      <header className="page-header record-header">
        <div className="record-heading">
          <BrandMark size={34} className="record-heading__mark" />
          <div>
            <h1 className="page-title">New recording</h1>
            <p className="page-subtitle">Pick what to capture, choose your audio, then hit record.</p>
          </div>
        </div>
        <span className="record-audio-pill" title={audioLabel(audio)}>
          <Icon name={audio === 'none' ? 'speaker-off' : 'speaker'} size={14} />
          {audioLabel(audio)}
        </span>
      </header>

      <div className="record-layout">
        <div className="record-layout__main">
          <CapturePanels />
        </div>
        <div className="record-layout__side">
          <AudioPanel />
          <RecordingSettings />
        </div>
      </div>

      <FloatingToolbar />
    </div>
  )
}
