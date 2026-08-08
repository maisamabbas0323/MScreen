import { useRecorder } from '../stores/recorder'
import { useSettings } from '../stores/settings'
import { Icon, type IconName } from './icons'
import { formatDuration } from '../utils/format'

function shortcutFor(accelerator: string): string {
  return accelerator
    .replace(/CommandOrControl/g, window.mscreen.platform === 'darwin' ? '⌘' : 'Ctrl')
    .replace(/\+/g, ' + ')
}

export function FloatingToolbar(): React.ReactElement {
  const phase = useRecorder((state) => state.phase)
  const elapsedMs = useRecorder((state) => state.elapsedMs)
  const start = useRecorder((state) => state.start)
  const pause = useRecorder((state) => state.pause)
  const resume = useRecorder((state) => state.resume)
  const stop = useRecorder((state) => state.stop)
  const shortcuts = useSettings((state) => state.settings?.shortcuts)

  const preparing = phase === 'preparing'
  const finishing = phase === 'stopping' || phase === 'processing'
  const recording = phase === 'recording'
  const paused = phase === 'paused'
  const active = recording || paused
  const busy = preparing || finishing

  const primaryLabel = preparing
    ? 'Preparing…'
    : finishing
      ? 'Finishing…'
      : recording || paused
        ? 'Stop'
        : 'Record'
  const primaryIcon: IconName = recording || paused ? 'stop' : 'record'
  const primaryClass = recording || paused ? 'is-recording' : busy ? 'is-busy' : 'is-idle'

  const pauseTip =
    (paused ? 'Resume' : 'Pause') +
    (shortcuts?.pauseResume ? ` (${shortcutFor(shortcuts.pauseResume)})` : '')

  const recordTip =
    (recording || paused ? 'Stop recording' : 'Start recording') +
    (shortcuts?.toggleRecording ? ` (${shortcutFor(shortcuts.toggleRecording)})` : '')

  return (
    <div className="toolbar" role="toolbar" aria-label="Recording controls">
      <div className="toolbar__center">
        {active && (
          <span className="tooltip-wrap tooltip-wrap--up" data-tooltip={pauseTip}>
            <button
              type="button"
              className="toolbar-round"
              aria-label={paused ? 'Resume' : 'Pause'}
              onClick={paused ? resume : pause}
            >
              <Icon name={paused ? 'play' : 'pause'} size={17} />
            </button>
          </span>
        )}

        <span className="tooltip-wrap tooltip-wrap--up" data-tooltip={recordTip}>
          <button
            type="button"
            className={`record-btn ${primaryClass}`}
            aria-label={primaryLabel}
            disabled={busy}
            onClick={() => {
              if (recording || paused) stop()
              else void start()
            }}
          >
            {busy ? <span className="spinner" /> : <Icon name={primaryIcon} size={primaryIcon === 'stop' ? 16 : 19} />}
          </button>
        </span>

        {active && (
          <span className={`toolbar-timer${paused ? ' is-paused' : ''}`}>
            {paused ? `Paused · ${formatDuration(elapsedMs)}` : formatDuration(elapsedMs)}
          </span>
        )}
      </div>
    </div>
  )
}
