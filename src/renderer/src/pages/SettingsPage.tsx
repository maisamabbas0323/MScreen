import { useEffect, useState } from 'react'
import type { AppSettings } from '@shared/types'
import { useMicrophones } from '../hooks/useDevices'
import { useSettings } from '../stores/settings'
import { Toggle } from '../components/Toggle'
import { Icon, type IconName } from '../components/icons'
import { formatBytes } from '../utils/format'

interface StorageInfoView {
  directory: string
  freeBytes: number
  totalBytes: number
}

function SettingRow({
  icon,
  title,
  description,
  children
}: {
  icon: IconName
  title: string
  description?: string
  children: React.ReactNode
}): React.ReactElement {
  return (
    <div className="setting-row">
      <div className="setting-row__icon" aria-hidden="true">
        <Icon name={icon} size={15} />
      </div>
      <div className="setting-row__text">
        <span className="setting-row__title">{title}</span>
        {description && <span className="setting-row__desc">{description}</span>}
      </div>
      <div className="setting-row__control">{children}</div>
    </div>
  )
}

function SectionHead({
  icon,
  title,
  subtitle
}: {
  icon: IconName
  title: string
  subtitle: string
}): React.ReactElement {
  return (
    <div className="settings-section__head">
      <span className="settings-section__icon" aria-hidden="true">
        <Icon name={icon} size={16} />
      </span>
      <div className="settings-section__text">
        <h2 className="settings-section__title">{title}</h2>
        <p className="settings-section__subtitle">{subtitle}</p>
      </div>
    </div>
  )
}

function ShortcutField({
  value,
  onChange
}: {
  value: string
  onChange: (value: string) => void
}): React.ReactElement {
  const [editing, setEditing] = useState(false)
  const [draft, setDraft] = useState('')

  useEffect(() => {
    if (!editing) return
    const onKeyDown = (event: KeyboardEvent): void => {
      event.preventDefault()
      event.stopPropagation()
      if (event.key === 'Escape') {
        setEditing(false)
        return
      }
      if (event.key === 'Enter') {
        if (draft.trim().length > 0) onChange(draft.trim())
        setEditing(false)
        return
      }
      if (event.key === 'Backspace') {
        setDraft('')
        onChange('')
        setEditing(false)
        return
      }

      const parts: string[] = []
      if (event.ctrlKey || event.metaKey) parts.push('CommandOrControl')
      if (event.altKey) parts.push('Alt')
      if (event.shiftKey) parts.push('Shift')
      const key = event.key.length === 1 ? event.key.toUpperCase() : event.key
      if (key !== 'Control' && key !== 'Alt' && key !== 'Shift' && key !== 'Meta') parts.push(key)
      const combo = parts.join('+')
      if (parts.length >= 2) {
        setDraft(combo)
        onChange(combo)
        setEditing(false)
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [editing, draft, onChange])

  return (
    <button
      type="button"
      className={`shortcut-field${editing ? ' is-editing' : ''}`}
      onClick={() => {
        setDraft(value)
        setEditing(true)
      }}
      title={editing ? 'Press the new shortcut, Enter to confirm' : 'Click to change'}
    >
      {editing ? 'Press keys…' : value || <span className="shortcut-field__empty">None</span>}
    </button>
  )
}

function humanizeShortcut(value: string): string {
  return value.replace(/CommandOrControl/g, window.mscreen.platform === 'darwin' ? '⌘' : 'Ctrl')
}

export function SettingsPage(): React.ReactElement {
  const settings = useSettings((state) => state.settings)
  const update = useSettings((state) => state.update)
  const { devices } = useMicrophones()
  const [storage, setStorage] = useState<StorageInfoView | null>(null)
  const [loading, setLoading] = useState(true)
  const [version, setVersion] = useState<string | null>(null)

  useEffect(() => {
    void window.mscreen.settings.getStorageInfo().then((info) => {
      setStorage(info)
      setLoading(false)
    })
  }, [settings?.outputDirectory])

  useEffect(() => {
    void window.mscreen.app.info().then((info) => setVersion(info.version))
  }, [])

  if (!settings) return <div className="page" />

  const patch = (value: Partial<AppSettings>): void => {
    void update(value)
  }

  const used = storage ? Math.max(0, storage.totalBytes - storage.freeBytes) : 0
  const usedPercent = storage && storage.totalBytes > 0 ? Math.round((used / storage.totalBytes) * 100) : 0

  const chooseDirectory = async (): Promise<void> => {
    const path = await window.mscreen.settings.chooseDirectory()
    if (path) patch({ outputDirectory: path })
  }

  return (
    <div className="page settings-page">
      <header className="page-header">
        <div>
          <h1 className="page-title">Settings</h1>
          <p className="page-subtitle">Everything stays on this device.</p>
        </div>
      </header>

      <div className="settings-sections">
        <section className="panel settings-section">
          <SectionHead icon="sun" title="Appearance" subtitle="Choose how MScreen looks and follows your system." />
          <SettingRow icon="sun" title="Theme" description="Match your system, or pick a look.">
            <select
              className="select"
              aria-label="Theme"
              value={settings.appearance}
              onChange={(event) => patch({ appearance: event.target.value as AppSettings['appearance'] })}
            >
              <option value="system">System</option>
              <option value="dark">Dark</option>
              <option value="light">Light</option>
            </select>
          </SettingRow>
        </section>

        <section className="panel settings-section">
          <SectionHead icon="record" title="Recording" subtitle="Defaults for every new recording." />
          <SettingRow icon="video" title="Quality" description="Higher quality means larger files.">
            <select
              className="select"
              aria-label="Quality"
              value={settings.quality}
              onChange={(event) => patch({ quality: event.target.value as AppSettings['quality'] })}
            >
              <option value="good">Standard</option>
              <option value="better">High</option>
              <option value="best">Best</option>
            </select>
          </SettingRow>
          <SettingRow icon="monitor" title="Resolution" description="Recordings are never upscaled.">
            <select
              className="select"
              aria-label="Resolution"
              value={settings.resolution}
              onChange={(event) => patch({ resolution: event.target.value as AppSettings['resolution'] })}
            >
              <option value="source">Source resolution</option>
              <option value="720p">720p (1280 × 720)</option>
              <option value="1080p">1080p (1920 × 1080)</option>
              <option value="1440p">1440p (2560 × 1440)</option>
            </select>
          </SettingRow>
          <SettingRow icon="film" title="File format" description="MP4 is the safest for sharing.">
            <select
              className="select"
              aria-label="File format"
              value={settings.outputFormat}
              onChange={(event) => patch({ outputFormat: event.target.value as AppSettings['outputFormat'] })}
            >
              <option value="mp4">MP4</option>
              <option value="webm">WebM</option>
            </select>
          </SettingRow>
          <SettingRow icon="clock" title="Frame rate" description="60 fps feels smoother; 30 fps is lighter.">
            <select
              className="select"
              aria-label="Frame rate"
              value={settings.frameRate}
              onChange={(event) => patch({ frameRate: Number(event.target.value) === 60 ? 60 : 30 })}
            >
              <option value={30}>30 fps</option>
              <option value={60}>60 fps</option>
            </select>
          </SettingRow>
          <SettingRow icon="mic" title="Audio quality" description="Affects the microphone and system sound.">
            <select
              className="select"
              aria-label="Audio quality"
              value={settings.audioQuality}
              onChange={(event) =>
                patch({ audioQuality: event.target.value as AppSettings['audioQuality'] })
              }
            >
              <option value="medium">Medium</option>
              <option value="high">High</option>
            </select>
          </SettingRow>
        </section>

        <section className="panel settings-section">
          <SectionHead icon="mic" title="Audio" subtitle="How sound is captured and mixed in." />
          <SettingRow icon="speaker" title="System sound by default" description="Keep system audio enabled for new recordings.">
            <Toggle
              checked={settings.systemAudioEnabled}
              label="System sound by default"
              onChange={(value) => patch({ systemAudioEnabled: value })}
            />
          </SettingRow>
          <SettingRow icon="mic" title="Default microphone" description="Used automatically when you turn on the mic.">
            <select
              className="select"
              aria-label="Default microphone"
              value={settings.microphoneDeviceId ?? ''}
              onChange={(event) =>
                patch({ microphoneDeviceId: event.target.value || null })
              }
            >
              <option value="">System default</option>
              {devices.map((device) => (
                <option key={device.deviceId} value={device.deviceId}>
                  {device.label || 'Microphone'}
                </option>
              ))}
            </select>
          </SettingRow>
        </section>

        <section className="panel settings-section">
          <SectionHead icon="display" title="Behavior" subtitle="Small touches that make MScreen feel yours." />
          <SettingRow icon="display" title="Launch at login" description="Start MScreen quietly in the background.">
            <Toggle
              checked={settings.startWithSystem}
              label="Launch at login"
              onChange={(value) => patch({ startWithSystem: value })}
            />
          </SettingRow>
          <SettingRow icon="minimize" title="Minimize to tray" description="Closing the window keeps MScreen running.">
            <Toggle
              checked={settings.minimizeToTray}
              label="Minimize to tray"
              onChange={(value) => patch({ minimizeToTray: value })}
            />
          </SettingRow>
          <SettingRow icon="record" title="Show recording indicator" description="A subtle dot while a recording is active.">
            <Toggle
              checked={settings.showRecordingIndicator}
              label="Show recording indicator"
              onChange={(value) => patch({ showRecordingIndicator: value })}
            />
          </SettingRow>
          <SettingRow icon="trash" title="Confirm before deleting" description="Ask before removing a recording.">
            <Toggle
              checked={settings.confirmBeforeDelete}
              label="Confirm before deleting"
              onChange={(value) => patch({ confirmBeforeDelete: value })}
            />
          </SettingRow>
        </section>

        <section className="panel settings-section">
          <SectionHead icon="keyboard" title="Shortcuts" subtitle="Drive MScreen from the keyboard." />
          <SettingRow icon="record" title="Start / stop recording">
            <ShortcutField
              value={humanizeShortcut(settings.shortcuts.toggleRecording)}
              onChange={(value) =>
                patch({ shortcuts: { ...settings.shortcuts, toggleRecording: value } })
              }
            />
          </SettingRow>
          <SettingRow icon="pause" title="Pause / resume">
            <ShortcutField
              value={humanizeShortcut(settings.shortcuts.pauseResume)}
              onChange={(value) =>
                patch({ shortcuts: { ...settings.shortcuts, pauseResume: value } })
              }
            />
          </SettingRow>
          <SettingRow icon="monitor" title="Show MScreen">
            <ShortcutField
              value={humanizeShortcut(settings.shortcuts.openMScreen)}
              onChange={(value) => patch({ shortcuts: { ...settings.shortcuts, openMScreen: value } })}
            />
          </SettingRow>
        </section>

        <section className="panel settings-section">
          <SectionHead icon="storage" title="Storage" subtitle="Where recordings live on this device." />
          <SettingRow icon="folder" title="Recordings location" description="Where new recordings are saved.">
            <div className="storage-location">
              <input
                className="input"
                readOnly
                value={storage?.directory ?? (loading ? 'Loading…' : '')}
                aria-label="Recordings location"
              />
              <button type="button" className="btn btn--sm" onClick={() => void chooseDirectory()}>
                Change…
              </button>
              <button
                type="button"
                className="btn btn--sm btn--ghost"
                onClick={() => {
                  if (storage) void window.mscreen.settings.openDirectory(storage.directory)
                }}
                disabled={!storage}
              >
                Open
              </button>
            </div>
          </SettingRow>
          {storage && (
            <SettingRow icon="storage" title="Space on this drive" description="How much room is left for recordings.">
              <div className="storage-meta">
                <div className="storage-bar" aria-hidden="true">
                  <span className="storage-bar__fill" style={{ width: `${Math.min(usedPercent, 100)}%` }} />
                </div>
                <span className="storage-meta__text">
                  {formatBytes(used)} used of {formatBytes(storage.totalBytes)}
                </span>
              </div>
            </SettingRow>
          )}
        </section>

        <section className="panel settings-section settings-section--about">
          <div className="about">
            <Icon name="monitor" size={16} />
            <span>{version ? `MScreen ${version}` : 'MScreen'}</span>
            <span className="about__sep">·</span>
            <span>Recordings never leave your device.</span>
          </div>
        </section>
      </div>
    </div>
  )
}
