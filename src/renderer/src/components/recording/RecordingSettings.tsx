import { useState } from 'react'
import type { AppSettings } from '@shared/types'
import { useSettings } from '../../stores/settings'
import { Icon } from '../icons'

const RESOLUTION_OPTIONS: { value: AppSettings['resolution']; label: string }[] = [
  { value: 'source', label: 'Source resolution' },
  { value: '720p', label: '720p (1280 × 720)' },
  { value: '1080p', label: '1080p (1920 × 1080)' },
  { value: '1440p', label: '1440p (2560 × 1440)' }
]

const QUALITY_LABELS: Record<AppSettings['quality'], string> = {
  good: 'Standard',
  better: 'High',
  best: 'Best'
}

export function RecordingSettings(): React.ReactElement | null {
  const settings = useSettings((state) => state.settings)
  const update = useSettings((state) => state.update)
  const [open, setOpen] = useState(false)

  if (!settings) return null

  const patch = (value: Partial<AppSettings>): void => {
    void update(value)
  }

  const summary = [
    RESOLUTION_OPTIONS.find((option) => option.value === settings.resolution)?.label ?? 'Source',
    `${settings.frameRate} fps`,
    QUALITY_LABELS[settings.quality],
    settings.outputFormat.toUpperCase()
  ].join(' · ')

  return (
    <section className="panel recording-settings">
      <button
        type="button"
        className="recording-settings__header"
        aria-expanded={open}
        onClick={() => setOpen((value) => !value)}
      >
        <span className="recording-settings__heading">
          <span className="recording-settings__title">
            <span className="setting-row__icon">
              <Icon name="settings" size={15} />
            </span>
            Recording settings
          </span>
          <span className="recording-settings__summary">{summary}</span>
        </span>
        <Icon name={open ? 'chevron-down' : 'chevron-right'} size={16} className="recording-settings__chevron" />
      </button>

      {open && (
        <div className="recording-settings__body">
          <div className="setting-row">
            <div className="setting-row__text">
              <span className="setting-row__title">
                <span className="setting-row__icon">
                  <Icon name="monitor" size={15} />
                </span>
                Resolution
              </span>
              <span className="setting-row__desc">
                The output is fitted to this size — never stretched beyond your screen.
              </span>
            </div>
            <div className="setting-row__control">
              <select
                className="select"
                aria-label="Resolution"
                value={settings.resolution}
                onChange={(event) => patch({ resolution: event.target.value as AppSettings['resolution'] })}
              >
                {RESOLUTION_OPTIONS.map((option) => (
                  <option key={option.value} value={option.value}>
                    {option.label}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="setting-row">
            <div className="setting-row__text">
              <span className="setting-row__title">
                <span className="setting-row__icon">
                  <Icon name="clock" size={15} />
                </span>
                Frame rate
              </span>
              <span className="setting-row__desc">60 fps feels smoother — 30 fps keeps files smaller.</span>
            </div>
            <div className="setting-row__control">
              <select
                className="select"
                aria-label="Frame rate"
                value={settings.frameRate}
                onChange={(event) => patch({ frameRate: Number(event.target.value) === 60 ? 60 : 30 })}
              >
                <option value={30}>30 fps</option>
                <option value={60}>60 fps</option>
              </select>
            </div>
          </div>

          <div className="setting-row">
            <div className="setting-row__text">
              <span className="setting-row__title">
                <span className="setting-row__icon">
                  <Icon name="video" size={15} />
                </span>
                Quality
              </span>
              <span className="setting-row__desc">Higher quality means crisper detail and larger files.</span>
            </div>
            <div className="setting-row__control">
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
            </div>
          </div>

          <div className="setting-row">
            <div className="setting-row__text">
              <span className="setting-row__title">
                <span className="setting-row__icon">
                  <Icon name="film" size={15} />
                </span>
                File format
              </span>
              <span className="setting-row__desc">MP4 plays everywhere — WebM is more compact.</span>
            </div>
            <div className="setting-row__control">
              <select
                className="select"
                aria-label="File format"
                value={settings.outputFormat}
                onChange={(event) => patch({ outputFormat: event.target.value as AppSettings['outputFormat'] })}
              >
                <option value="mp4">MP4</option>
                <option value="webm">WebM</option>
              </select>
            </div>
          </div>
        </div>
      )}
    </section>
  )
}
