import type { CSSProperties } from 'react'

interface BrandMarkProps {
  size?: number
  className?: string
  style?: CSSProperties
}

/**
 * The MScreen brand mark: a rounded screen frame holding an M, with a
 * record dot at the top-right corner. Geometry mirrors the rasterized
 * icon used for the app/tray icon.
 */
export function BrandMark({ size = 28, className, style }: BrandMarkProps): React.ReactElement {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 48 48"
      fill="none"
      aria-hidden="true"
      className={className}
      style={style}
    >
      <rect x="7" y="10" width="34" height="24" rx="7" stroke="currentColor" strokeWidth="3" />
      <path
        d="M16.5 27.5 V18.5 L22 23 L27.5 18.5 V27.5"
        stroke="currentColor"
        strokeWidth="3.4"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <circle cx="36" cy="37" r="4" fill="var(--danger, #ff453a)" />
    </svg>
  )
}
