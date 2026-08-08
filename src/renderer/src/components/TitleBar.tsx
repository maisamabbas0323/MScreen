import { useEffect, useState } from 'react'
import { BrandMark } from './BrandMark'
import { Icon } from './icons'

export function TitleBar(): React.ReactElement {
  const [maximized, setMaximized] = useState(false)
  const isMac = window.mscreen?.platform === 'darwin'

  useEffect(() => {
    let mounted = true
    void window.mscreen.window.isMaximized().then((value) => {
      if (mounted) setMaximized(value)
    })
    const unsubscribe = window.mscreen.window.onMaximizedChanged(setMaximized)
    return () => {
      mounted = false
      unsubscribe()
    }
  }, [])

  return (
    <header className="titlebar" onDoubleClick={() => window.mscreen.window.toggleMaximize()}>
      <div className="titlebar__brand">
        <BrandMark size={18} />
        <span className="titlebar__name">MScreen</span>
      </div>
      <div className="titlebar__drag" />
      {!isMac && (
        <div className="titlebar__controls" onDoubleClick={(event) => event.stopPropagation()}>
          <button
            type="button"
            className="win-btn"
            title="Minimize"
            onClick={() => window.mscreen.window.minimize()}
          >
            <Icon name="minimize" size={15} />
          </button>
          <button
            type="button"
            className="win-btn"
            title={maximized ? 'Restore' : 'Maximize'}
            onClick={() => window.mscreen.window.toggleMaximize()}
          >
            <Icon name={maximized ? 'restore' : 'maximize'} size={13} />
          </button>
          <button
            type="button"
            className="win-btn win-btn--close"
            title="Close"
            onClick={() => window.mscreen.window.close()}
          >
            <Icon name="close" size={15} />
          </button>
        </div>
      )}
    </header>
  )
}
