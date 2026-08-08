import { createPortal } from 'react-dom'
import { useEffect, useMemo, useRef, useState } from 'react'
import type { RecordingFile } from '@shared/types'
import { useMediaThumbnail } from '../hooks/useMediaThumbnail'
import { useUi } from '../stores/ui'
import { useToasts } from '../stores/toasts'
import { useRecorder } from '../stores/recorder'
import { Icon } from '../components/icons'
import { BrandMark } from '../components/BrandMark'
import { ConfirmDialog, Modal } from '../components/Modal'
import { clamp, formatBytes, formatDate, formatDuration } from '../utils/format'

type SortKey = 'newest' | 'oldest' | 'largest' | 'smallest' | 'longest' | 'shortest'
type ViewMode = 'grid' | 'list'

const SORT_LABELS: Record<SortKey, string> = {
  newest: 'Newest',
  oldest: 'Oldest',
  largest: 'Largest',
  smallest: 'Smallest',
  longest: 'Longest',
  shortest: 'Shortest'
}

const SORT_KEYS = Object.keys(SORT_LABELS) as SortKey[]

function useMenuClose<T extends HTMLElement>(
  open: boolean,
  setOpen: (value: boolean) => void
): React.RefObject<T | null> {
  const ref = useRef<T>(null)

  useEffect(() => {
    if (!open) return
    const onPointerDown = (event: PointerEvent): void => {
      if (ref.current && !ref.current.contains(event.target as Node)) setOpen(false)
    }
    const onBlur = (): void => setOpen(false)
    const onEscape = (event: KeyboardEvent): void => {
      if (event.key === 'Escape') setOpen(false)
    }
    window.addEventListener('pointerdown', onPointerDown, true)
    window.addEventListener('blur', onBlur)
    window.addEventListener('keydown', onEscape)
    return () => {
      window.removeEventListener('pointerdown', onPointerDown, true)
      window.removeEventListener('blur', onBlur)
      window.removeEventListener('keydown', onEscape)
    }
  }, [open, setOpen])

  return ref
}

interface CardMenuProps {
  onPlay: () => void
  onReveal: () => void
  onRename: () => void
  onDelete: () => void
}

function CardMenu({ onPlay, onReveal, onRename, onDelete }: CardMenuProps): React.ReactElement {
  const [open, setOpen] = useState(false)
  const wrapRef = useRef<HTMLDivElement>(null)
  const buttonRef = useRef<HTMLButtonElement>(null)
  const panelRef = useRef<HTMLDivElement>(null)

  // Outside-click handling that also treats the portaled panel as "inside",
  // so interacting with the floating menu never closes it.
  useEffect(() => {
    if (!open) return
    const onPointerDown = (event: PointerEvent): void => {
      const target = event.target as Node
      const inside = wrapRef.current?.contains(target) || panelRef.current?.contains(target)
      if (!inside) setOpen(false)
    }
    const onBlur = (): void => setOpen(false)
    const onEscape = (event: KeyboardEvent): void => {
      if (event.key === 'Escape') setOpen(false)
    }
    window.addEventListener('pointerdown', onPointerDown, true)
    window.addEventListener('blur', onBlur)
    window.addEventListener('keydown', onEscape)
    return () => {
      window.removeEventListener('pointerdown', onPointerDown, true)
      window.removeEventListener('blur', onBlur)
      window.removeEventListener('keydown', onEscape)
    }
  }, [open])

  // Anchor the dropdown to the trigger with fixed positioning so it is
  // never clipped by the card, and render it through a portal so ancestor
  // transforms or filters can never reposition it.
  useEffect(() => {
    if (!open) return
    const button = buttonRef.current
    const panel = panelRef.current
    if (!button || !panel) return
    const rect = button.getBoundingClientRect()
    const panelWidth = panel.offsetWidth
    const panelHeight = panel.offsetHeight
    const left = clamp(rect.right - panelWidth, 8, Math.max(8, window.innerWidth - panelWidth - 8))
    let top = rect.bottom + 6
    if (top + panelHeight > window.innerHeight - 8) top = Math.max(8, rect.top - panelHeight - 6)
    panel.style.left = `${left}px`
    panel.style.top = `${top}px`
  }, [open])

  return (
    <div className="menu" ref={wrapRef}>
      <button
        type="button"
        ref={buttonRef}
        className="icon-btn"
        title="More actions"
        aria-label="More actions"
        aria-expanded={open}
        onClick={(event) => {
          event.stopPropagation()
          setOpen((value) => !value)
        }}
      >
        <Icon name="more" size={15} />
      </button>
      {open &&
        createPortal(
          <div className="menu__panel menu__panel--floating" ref={panelRef} role="menu">
          <button
            type="button"
            role="menuitem"
            onClick={() => {
              setOpen(false)
              onPlay()
            }}
          >
            <Icon name="play" size={15} />
            Play
          </button>
          <button
            type="button"
            role="menuitem"
            onClick={() => {
              setOpen(false)
              onReveal()
            }}
          >
            <Icon name="folder" size={15} />
            Open in folder
          </button>
          <button
            type="button"
            role="menuitem"
            onClick={() => {
              setOpen(false)
              onRename()
            }}
          >
            <Icon name="pencil" size={15} />
            Rename
          </button>
          <div className="menu__sep" />
          <button
            type="button"
            role="menuitem"
            className="is-danger"
            onClick={() => {
              setOpen(false)
              onDelete()
            }}
          >
            <Icon name="trash" size={15} />
            Delete
          </button>
        </div>,
          document.body
        )}
    </div>
  )
}

interface RecordingCardProps {
  file: RecordingFile
  refreshKey: number
  view: ViewMode
  onPlay: (file: RecordingFile) => void
  onRename: (file: RecordingFile) => void
  onDelete: (file: RecordingFile) => void
}

function RecordingCard({ file, refreshKey, view, onPlay, onRename, onDelete }: RecordingCardProps): React.ReactElement {
  const thumbnail = useMediaThumbnail(file.path, refreshKey)
  const reveal = (): void => {
    void window.mscreen.recordings.reveal(file.path)
  }
  const menu = (
    <CardMenu
      onPlay={() => onPlay(file)}
      onReveal={reveal}
      onRename={() => onRename(file)}
      onDelete={() => onDelete(file)}
    />
  )

  if (view === 'list') {
    return (
      <article className="rec-row" aria-label={file.name}>
        <button type="button" className="rec-row__thumb" onClick={() => onPlay(file)} title="Play">
          {thumbnail ? (
            <img src={thumbnail} alt="" draggable={false} />
          ) : (
            <span className="rec-row__placeholder">
              <Icon name="film" size={18} />
            </span>
          )}
        </button>
        <button type="button" className="rec-row__name" onClick={() => onPlay(file)} title={file.name}>
          {file.name}
          <span className="rec-row__date">{formatDate(file.createdAt)}</span>
        </button>
        <span className="rec-row__meta">{formatDuration(file.durationMs ?? 0)}</span>
        <span className="rec-row__meta">{formatBytes(file.size)}</span>
        <span className="rec-row__format">{file.format.toUpperCase()}</span>
        <div className="rec-row__actions">{menu}</div>
      </article>
    )
  }

  return (
    <article className="rec-card" aria-label={file.name}>
      <button type="button" className="rec-card__thumb" onClick={() => onPlay(file)} title="Play">
        {thumbnail ? (
          <img src={thumbnail} alt="" draggable={false} />
        ) : (
          <span className="rec-card__placeholder">
            <Icon name="film" size={26} />
          </span>
        )}
        <span className="rec-card__duration">{formatDuration(file.durationMs ?? 0)}</span>
        <span className="rec-card__play">
          <Icon name="play" size={16} />
        </span>
      </button>
      <div className="rec-card__body">
        <div className="rec-card__meta">
          <span className="rec-card__name" title={file.name}>
            {file.name}
          </span>
          <span className="rec-card__sub">
            {formatDate(file.createdAt)} · {formatBytes(file.size)}
          </span>
        </div>
        <div className="rec-card__actions">{menu}</div>
      </div>
    </article>
  )
}

function SortMenu({
  value,
  onChange
}: {
  value: SortKey
  onChange: (value: SortKey) => void
}): React.ReactElement {
  const [open, setOpen] = useState(false)
  const wrap = useMenuClose<HTMLDivElement>(open, setOpen)

  return (
    <div className="menu" ref={wrap}>
      <button
        type="button"
        className="btn btn--ghost btn--sm sort-btn"
        aria-label="Sort recordings"
        aria-expanded={open}
        onClick={(event) => {
          event.stopPropagation()
          setOpen((value) => !value)
        }}
      >
        {SORT_LABELS[value]}
        <Icon name="chevron-down" size={13} />
      </button>
      {open && (
        <div className="menu__panel menu__panel--sort" role="menu">
          {SORT_KEYS.map((key) => (
            <button
              key={key}
              type="button"
              role="menuitemradio"
              aria-checked={value === key}
              className={value === key ? 'is-selected' : ''}
              onClick={() => {
                setOpen(false)
                onChange(key)
              }}
            >
              {SORT_LABELS[key]}
              {value === key && <Icon name="check" size={14} />}
            </button>
          ))}
        </div>
      )}
    </div>
  )
}

export function RecordingsPage(): React.ReactElement {
  const [files, setFiles] = useState<RecordingFile[] | null>(null)
  const [query, setQuery] = useState('')
  const [sortKey, setSortKey] = useState<SortKey>('newest')
  const [view, setView] = useState<ViewMode>('grid')
  const [refreshKey, setRefreshKey] = useState(0)
  const [renameTarget, setRenameTarget] = useState<RecordingFile | null>(null)
  const [renameValue, setRenameValue] = useState('')
  const [deleteTarget, setDeleteTarget] = useState<RecordingFile | null>(null)
  const openPlayer = useUi((state) => state.openPlayer)
  const push = useToasts((state) => state.push)
  const phase = useRecorder((state) => state.phase)
  const recording = phase === 'recording' || phase === 'paused' || phase === 'preparing'

  const refresh = (): void => {
    setRefreshKey((key) => key + 1)
    void window.mscreen.recordings
      .list()
      .then(setFiles)
      .catch(() => setFiles([]))
  }

  useEffect(() => {
    refresh()
    return window.mscreen.recordings.onChanged(() => refresh())
  }, [])

  const filtered = useMemo(() => {
    if (!files) return null
    const needle = query.trim().toLowerCase()
    const list = needle.length === 0 ? files : files.filter((file) => file.name.toLowerCase().includes(needle))
    const sorted = [...list]
    switch (sortKey) {
      case 'oldest':
        sorted.sort((a, b) => a.createdAt - b.createdAt)
        break
      case 'largest':
        sorted.sort((a, b) => b.size - a.size)
        break
      case 'smallest':
        sorted.sort((a, b) => a.size - b.size)
        break
      case 'longest':
        sorted.sort((a, b) => (b.durationMs ?? 0) - (a.durationMs ?? 0))
        break
      case 'shortest':
        sorted.sort((a, b) => (a.durationMs ?? 0) - (b.durationMs ?? 0))
        break
      default:
        sorted.sort((a, b) => b.createdAt - a.createdAt)
    }
    return sorted
  }, [files, query, sortKey])

  const totalSize = useMemo(() => (files ?? []).reduce((sum, file) => sum + file.size, 0), [files])
  const totalDurationMs = useMemo(
    () => (files ?? []).reduce((sum, file) => sum + (file.durationMs ?? 0), 0),
    [files]
  )

  const doRename = async (): Promise<void> => {
    if (!renameTarget) return
    const trimmed = renameValue.trim()
    if (trimmed.length === 0) {
      setRenameTarget(null)
      return
    }
    try {
      await window.mscreen.recordings.rename(renameTarget.id, trimmed)
      push('success', 'Recording renamed.')
      setRenameTarget(null)
      refresh()
    } catch {
      push('error', 'Couldn\'t rename the recording.')
      setRenameTarget(null)
    }
  }

  const doDelete = async (): Promise<void> => {
    if (!deleteTarget) return
    try {
      await window.mscreen.recordings.remove(deleteTarget.id)
      push('success', 'Recording deleted.')
    } catch {
      push('error', 'Couldn\'t delete the recording.')
    }
    setDeleteTarget(null)
  }

  const subtitle = recording
    ? 'A recording is in progress — new files appear here when it finishes.'
    : files && files.length > 0
      ? `${files.length} saved ${files.length === 1 ? 'recording' : 'recordings'} · ${formatBytes(totalSize)} on this device`
      : 'Your recordings live on this device. Nothing is uploaded anywhere.'

  return (
    <div className="page recordings-page">
      <header className="page-header">
        <div>
          <h1 className="page-title">Recordings</h1>
          <p className="page-subtitle">{subtitle}</p>
        </div>
        <div className="page-header__actions">
          <div className="search">
            <Icon name="search" size={15} />
            <input
              className="input search__input"
              type="search"
              placeholder="Search recordings"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              aria-label="Search recordings"
            />
          </div>
          <SortMenu value={sortKey} onChange={setSortKey} />
          <div className="view-toggle" role="group" aria-label="View">
            <button
              type="button"
              className={`view-toggle__btn${view === 'grid' ? ' is-active' : ''}`}
              title="Grid view"
              aria-label="Grid view"
              onClick={() => setView('grid')}
            >
              <Icon name="grid" size={15} />
            </button>
            <button
              type="button"
              className={`view-toggle__btn${view === 'list' ? ' is-active' : ''}`}
              title="List view"
              aria-label="List view"
              onClick={() => setView('list')}
            >
              <Icon name="list" size={15} />
            </button>
          </div>
          <button
            type="button"
            className="icon-btn"
            title="Refresh"
            aria-label="Refresh recordings"
            onClick={refresh}
          >
            <Icon name="refresh" size={17} />
          </button>
          <button
            type="button"
            className="icon-btn"
            title="Open recordings folder"
            aria-label="Open recordings folder"
            onClick={() => {
              void window.mscreen.settings
                .getStorageInfo()
                .then((info) => window.mscreen.settings.openDirectory(info.directory))
            }}
          >
            <Icon name="folder" size={17} />
          </button>
        </div>
      </header>

      {files && files.length > 0 && (
        <div className="rec-stats" aria-label="Library summary">
          <div className="rec-stat">
            <span className="rec-stat__value">{files.length}</span>
            <span className="rec-stat__label">Recordings</span>
          </div>
          <div className="rec-stat">
            <span className="rec-stat__value">{formatDuration(totalDurationMs)}</span>
            <span className="rec-stat__label">Total time</span>
          </div>
          <div className="rec-stat">
            <span className="rec-stat__value">{formatBytes(totalSize)}</span>
            <span className="rec-stat__label">On device</span>
          </div>
          <div className="rec-stats__note">
            <Icon name="check" size={14} />
            Everything stays on this device
          </div>
        </div>
      )}

      {filtered && filtered.length > 0 ? (
        view === 'grid' ? (
          <div className="rec-grid">
            {filtered.map((file) => (
              <RecordingCard
                key={file.id}
                file={file}
                refreshKey={refreshKey}
                view="grid"
                onPlay={(target) => openPlayer(target.path, target.durationMs)}
                onRename={(target) => {
                  setRenameTarget(target)
                  setRenameValue(target.name.replace(/\.(mp4|webm)$/i, ''))
                }}
                onDelete={setDeleteTarget}
              />
            ))}
          </div>
        ) : (
          <div className="rec-list">
            {filtered.map((file) => (
              <RecordingCard
                key={file.id}
                file={file}
                refreshKey={refreshKey}
                view="list"
                onPlay={(target) => openPlayer(target.path, target.durationMs)}
                onRename={(target) => {
                  setRenameTarget(target)
                  setRenameValue(target.name.replace(/\.(mp4|webm)$/i, ''))
                }}
                onDelete={setDeleteTarget}
              />
            ))}
          </div>
        )
      ) : (
        <div className="empty-state">
          {files && files.length === 0 ? (
            <>
              <BrandMark size={40} className="empty-state__mark" />
              <p className="empty-state__title">No recordings yet</p>
              <p className="empty-state__text">
                Hit the record button on the Record page and your first capture will appear here.
              </p>
            </>
          ) : (
            <p className="empty-state__text">No recordings match “{query}”.</p>
          )}
        </div>
      )}

      {renameTarget && (
        <Modal
          title="Rename recording"
          onClose={() => setRenameTarget(null)}
          footer={
            <>
              <button type="button" className="btn btn--ghost" onClick={() => setRenameTarget(null)}>
                Cancel
              </button>
              <button type="button" className="btn btn--primary" onClick={() => void doRename()}>
                Save
              </button>
            </>
          }
        >
          <input
            className="input"
            value={renameValue}
            autoFocus
            onChange={(event) => setRenameValue(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === 'Enter') void doRename()
            }}
            aria-label="New name"
          />
        </Modal>
      )}

      {deleteTarget && (
        <ConfirmDialog
          title="Delete recording?"
          message={`“${deleteTarget.name}” will be removed from your disk. This can't be undone.`}
          confirmLabel="Delete"
          onConfirm={() => void doDelete()}
          onCancel={() => setDeleteTarget(null)}
        />
      )}
    </div>
  )
}
