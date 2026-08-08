import { useSources } from '../../hooks/useDevices'
import { useCapture } from '../../stores/capture'
import { Icon, type IconName } from '../icons'
import { SourceCard } from './SourceCard'

const MODES: { value: 'screen' | 'window'; icon: IconName; label: string }[] = [
  { value: 'screen', icon: 'monitor', label: 'Screen' },
  { value: 'window', icon: 'window', label: 'Window' }
]

function SkeletonCards(): React.ReactElement {
  return (
    <div className="source-grid" aria-hidden="true">
      {[0, 1, 2].map((index) => (
        <div key={index} className="source-card">
          <span className="source-card__thumb skeleton" />
          <span className="source-card__body">
            <span className="skeleton skeleton--text" style={{ width: '70%' }} />
            <span className="skeleton skeleton--text skeleton--short" />
          </span>
        </div>
      ))}
    </div>
  )
}

function ScreenPanel(): React.ReactElement {
  const { sources, loading } = useSources()
  const screenSource = useCapture((state) => state.screenSource)
  const setScreenSource = useCapture((state) => state.setScreenSource)
  const setMode = useCapture((state) => state.setMode)
  const screens = sources.filter((source) => source.kind === 'screen')

  return (
    <div>
      {loading ? (
        <SkeletonCards />
      ) : screens.length === 0 ? (
        <p className="empty-inline">No displays found.</p>
      ) : (
        <div className="source-grid">
          {screens.map((screen) => (
            <SourceCard
              key={screen.id}
              source={screen}
              selected={screenSource?.id === screen.id}
              onClick={() => {
                setScreenSource(screen)
                setMode('screen')
              }}
            />
          ))}
        </div>
      )}
    </div>
  )
}

function WindowPanel(): React.ReactElement {
  const { sources, loading } = useSources()
  const windowSource = useCapture((state) => state.windowSource)
  const setWindowSource = useCapture((state) => state.setWindowSource)
  const setMode = useCapture((state) => state.setMode)
  const windows = sources.filter((source) => source.kind === 'window' && source.name.trim().length > 0)

  return (
    <div>
      {loading ? (
        <SkeletonCards />
      ) : windows.length === 0 ? (
        <p className="empty-inline">
          No windows available. Open the app you want to record and it will show up here.
        </p>
      ) : (
        <div className="source-grid">
          {windows.map((win) => (
            <SourceCard
              key={win.id}
              source={win}
              compact
              selected={windowSource?.id === win.id}
              onClick={() => {
                setWindowSource(win)
                setMode('window')
              }}
            />
          ))}
        </div>
      )}
    </div>
  )
}

export function CapturePanels(): React.ReactElement {
  const mode = useCapture((state) => state.mode)
  const setMode = useCapture((state) => state.setMode)

  const activeMode = mode === 'window' ? 'window' : 'screen'

  return (
    <section className="panel">
      <div className="segmented" role="tablist" aria-label="Capture type">
        {MODES.map((item) => (
          <button
            key={item.value}
            type="button"
            role="tab"
            aria-selected={activeMode === item.value}
            className={`segmented__btn${activeMode === item.value ? ' is-active' : ''}`}
            onClick={() => setMode(item.value)}
          >
            <Icon name={item.icon} size={15} />
            {item.label}
          </button>
        ))}
      </div>
      {activeMode === 'screen' && <ScreenPanel />}
      {activeMode === 'window' && <WindowPanel />}
    </section>
  )
}
