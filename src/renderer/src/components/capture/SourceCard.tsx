import type { CaptureSource } from '@shared/types'
import { Icon, type IconName } from '../icons'

interface SourceCardProps {
  source: CaptureSource
  selected: boolean
  onClick: () => void
  compact?: boolean
}

export function SourceCard({ source, selected, onClick, compact = false }: SourceCardProps): React.ReactElement {
  const icon: IconName = source.kind === 'screen' ? 'monitor' : 'window'
  const meta =
    source.kind === 'screen' && source.bounds
      ? `${source.bounds.width} × ${source.bounds.height}`
      : source.appName ?? undefined

  return (
    <button
      type="button"
      className={`source-card${selected ? ' is-selected' : ''}${compact ? ' source-card--compact' : ''}`}
      aria-pressed={selected}
      onClick={onClick}
    >
      <span className="source-card__thumb">
        {source.thumbnail ? (
          <img src={source.thumbnail} alt="" draggable={false} />
        ) : (
          <Icon name={icon} size={compact ? 22 : 30} />
        )}
      </span>
      <span className="source-card__body">
        <span className="source-card__name" title={source.name}>
          {source.name}
        </span>
        {meta && <span className="source-card__meta">{meta}</span>}
      </span>
      {selected && <Icon className="source-card__check" name="check" size={15} />}
    </button>
  )
}
