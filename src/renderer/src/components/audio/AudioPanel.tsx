import { useMicrophones } from '../../hooks/useDevices'
import { useCapture } from '../../stores/capture'
import { useRecorder } from '../../stores/recorder'
import { Toggle } from '../Toggle'
import { Icon } from '../icons'

function meterStyle(level: number): React.CSSProperties {
  return { width: `${Math.round(Math.min(level, 1) * 100)}%` }
}

export function AudioPanel(): React.ReactElement {
  const audio = useCapture((state) => state.audio)
  const setAudio = useCapture((state) => state.setAudio)
  const micDeviceId = useCapture((state) => state.micDeviceId)
  const micLabel = useCapture((state) => state.micLabel)
  const setMic = useCapture((state) => state.setMic)
  const { devices } = useMicrophones()
  const micLevel = useRecorder((state) => state.micLevel)
  const phase = useRecorder((state) => state.phase)

  const systemOn = audio === 'system' || audio === 'microphone-system'
  const micOn = audio === 'microphone' || audio === 'microphone-system'
  const recording = phase === 'recording' || phase === 'paused'
  const systemUnsupported = window.mscreen.platform === 'linux'

  const toggleSystem = (): void => {
    if (systemOn) setAudio(micOn ? 'microphone' : 'none')
    else setAudio(micOn ? 'microphone-system' : 'system')
  }

  const toggleMic = (): void => {
    if (micOn) {
      setAudio(systemOn ? 'system' : 'none')
    } else {
      if (!micDeviceId) {
        const defaultDevice = devices.find((device) => device.deviceId === 'default') ?? devices[0]
        if (defaultDevice) setMic(defaultDevice.deviceId, defaultDevice.label)
      }
      setAudio(systemOn ? 'microphone-system' : 'microphone')
    }
  }

  return (
    <section className="panel audio-panel">
      <h2 className="panel-title">Audio</h2>

      <div className="setting-row">
        <div className="setting-row__text">
          <span className="setting-row__title">
            <span className="setting-row__icon">
              <Icon name={systemOn ? 'speaker' : 'speaker-off'} size={15} />
            </span>
            System sound
          </span>
          <span className="setting-row__desc">
            {systemUnsupported
              ? 'Not supported on this platform.'
              : 'Everything your computer plays — music, calls, videos.'}
          </span>
        </div>
        <div className="setting-row__control">
          <Toggle checked={systemOn} onChange={toggleSystem} label="System sound" />
        </div>
      </div>

      <div className="setting-row">
        <div className="setting-row__text">
          <span className="setting-row__title">
            <span className="setting-row__icon">
              <Icon name={micOn ? 'mic' : 'mic-off'} size={15} />
            </span>
            Microphone
          </span>
          <span className="setting-row__desc">Your voice, layered over the capture.</span>
        </div>
        <div className="setting-row__control">
          <Toggle checked={micOn} onChange={toggleMic} label="Microphone" />
        </div>
      </div>

      {micOn && (
        <div className="audio-mic">
          <div className="audio-mic__head">
            <span className="audio-mic__label">Microphone</span>
            {recording && <span className="audio-mic__live">LIVE</span>}
          </div>
          <select
            className="select"
            aria-label="Microphone"
            value={micDeviceId ?? ''}
            onChange={(event) => {
              const device = devices.find((candidate) => candidate.deviceId === event.target.value)
              setMic(device?.deviceId ?? null, device?.label ?? null)
            }}
          >
            {devices.length === 0 && <option value="">No microphone found</option>}
            {devices.map((device) => (
              <option key={device.deviceId} value={device.deviceId}>
                {device.label || 'Microphone'}
              </option>
            ))}
          </select>

          <div className="mic-level" aria-hidden="true">
            <span
              className={`mic-level__fill${recording ? ' is-live' : ''}`}
              style={meterStyle(recording ? micLevel : 0)}
            />
          </div>

          <p className="mic-hint">
            {recording
              ? 'Listening…'
              : micLabel
                ? `Using ${micLabel}`
                : devices.length === 0
                  ? 'No microphone found — plug one in or allow permission.'
                  : 'Microphone is ready'}
          </p>
        </div>
      )}
    </section>
  )
}
