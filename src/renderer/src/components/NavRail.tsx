import { useEffect } from 'react'
import { useUi, type Page } from '../stores/ui'
import { Icon, type IconName } from './icons'

interface NavItem {
  page: Page
  icon: IconName
  label: string
  shortcut: string
}

const PRIMARY_ITEMS: NavItem[] = [
  { page: 'record', icon: 'record', label: 'Record', shortcut: 'Ctrl 1' },
  { page: 'recordings', icon: 'grid', label: 'Recordings', shortcut: 'Ctrl 2' }
]

const SECONDARY_ITEMS: NavItem[] = [
  { page: 'settings', icon: 'settings', label: 'Settings', shortcut: 'Ctrl 3' }
]

const ALL_ITEMS = [...PRIMARY_ITEMS, ...SECONDARY_ITEMS]

function NavButton({ item, page, onNavigate }: { item: NavItem; page: Page; onNavigate: (page: Page) => void }): React.ReactElement {
  return (
    <button
      type="button"
      className={`nav-btn${page === item.page ? ' is-active' : ''}`}
      aria-current={page === item.page ? 'page' : undefined}
      aria-label={item.label}
      onClick={() => onNavigate(item.page)}
    >
      <Icon name={item.icon} size={19} />
    </button>
  )
}

export function NavRail(): React.ReactElement {
  const page = useUi((state) => state.page)
  const setPage = useUi((state) => state.setPage)

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent): void => {
      if (event.ctrlKey && !event.shiftKey && !event.altKey && !event.metaKey) {
        const index = Number(event.key)
        const item = ALL_ITEMS[index - 1]
        if (item) {
          event.preventDefault()
          setPage(item.page)
        }
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [setPage])

  return (
    <nav className="nav-rail" aria-label="Main navigation">
      <div className="nav-rail__group">
        {PRIMARY_ITEMS.map((item) => (
          <NavButton key={item.page} item={item} page={page} onNavigate={setPage} />
        ))}
      </div>
      <div className="nav-rail__spacer" aria-hidden="true" />
      <div className="nav-rail__group nav-rail__group--end">
        {SECONDARY_ITEMS.map((item) => (
          <NavButton key={item.page} item={item} page={page} onNavigate={setPage} />
        ))}
      </div>
    </nav>
  )
}
