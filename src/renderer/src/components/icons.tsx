import type { SVGProps } from 'react'

export type IconName =
  | 'monitor'
  | 'window'
  | 'region'
  | 'mic'
  | 'mic-off'
  | 'speaker'
  | 'speaker-off'
  | 'record'
  | 'stop'
  | 'pause'
  | 'play'
  | 'settings'
  | 'folder'
  | 'trash'
  | 'pencil'
  | 'keyboard'
  | 'display'
  | 'storage'
  | 'chevron-down'
  | 'chevron-right'
  | 'chevron-left'
  | 'more'
  | 'close'
  | 'minimize'
  | 'maximize'
  | 'restore'
  | 'search'
  | 'clock'
  | 'check'
  | 'video'
  | 'arrow-right'
  | 'arrow-up-right'
  | 'back'
  | 'info'
  | 'external'
  | 'grid'
  | 'sun'
  | 'moon'
  | 'refresh'
  | 'image'
  | 'film'
  | 'list'
  | 'fullscreen'
  | 'fullscreen-exit'

interface IconDef {
  viewBox: string
  children: React.ReactNode
}

const PATHS: Record<IconName, IconDef> = {
  monitor: {
    viewBox: '0 0 24 24',
    children: (
      <>
        <rect x="3" y="4.5" width="18" height="12.5" rx="2" />
        <path d="M9 21h6" />
        <path d="M12 17v4" />
      </>
    )
  },
  window: {
    viewBox: '0 0 24 24',
    children: (
      <>
        <rect x="3.5" y="4.5" width="17" height="15" rx="2" />
        <path d="M3.5 9h17" />
        <path d="M7 6.5h.01" />
      </>
    )
  },
  region: {
    viewBox: '0 0 24 24',
    children: (
      <>
        <rect x="3" y="5" width="18" height="14" rx="2" />
        <path d="M8.5 9.5h7v5h-7z" />
      </>
    )
  },
  mic: {
    viewBox: '0 0 24 24',
    children: (
      <>
        <rect x="9" y="3" width="6" height="11" rx="3" />
        <path d="M5.5 11.5a6.5 6.5 0 0 0 13 0" />
        <path d="M12 18v3" />
      </>
    )
  },
  'mic-off': {
    viewBox: '0 0 24 24',
    children: (
      <>
        <rect x="9" y="3" width="6" height="11" rx="3" />
        <path d="M5.5 11.5a6.5 6.5 0 0 0 7.5 6.4" />
        <path d="M12 18v3" />
        <path d="M4 4l16 16" />
      </>
    )
  },
  speaker: {
    viewBox: '0 0 24 24',
    children: (
      <>
        <path d="M4 9.5v5a1 1 0 0 0 1 1h2.5L13 19V5L7.5 8.5H5a1 1 0 0 0-1 1z" />
        <path d="M16.5 9a5 5 0 0 1 0 6" />
        <path d="M19 6.5a9 9 0 0 1 0 11" />
      </>
    )
  },
  'speaker-off': {
    viewBox: '0 0 24 24',
    children: (
      <>
        <path d="M4 9.5v5a1 1 0 0 0 1 1h2.5L13 19V5L7.5 8.5H5a1 1 0 0 0-1 1z" />
        <path d="M16.5 9.5l5 5" />
        <path d="M21.5 9.5l-5 5" />
      </>
    )
  },
  record: {
    viewBox: '0 0 24 24',
    children: <circle cx="12" cy="12" r="6" />
  },
  stop: {
    viewBox: '0 0 24 24',
    children: <rect x="7" y="7" width="10" height="10" rx="1.5" />
  },
  pause: {
    viewBox: '0 0 24 24',
    children: (
      <>
        <path d="M9 6.5v11" />
        <path d="M15 6.5v11" />
      </>
    )
  },
  play: {
    viewBox: '0 0 24 24',
    children: <path d="M8 5.5v13l10-6.5z" />
  },
  settings: {
    viewBox: '0 0 24 24',
    children: (
      <>
        <circle cx="12" cy="12" r="3" />
        <path d="M19.4 15a1.7 1.7 0 0 0 .34 1.87l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.7 1.7 0 0 0-1.87-.34 1.7 1.7 0 0 0-1 1.55V21a2 2 0 1 1-4 0v-.09a1.7 1.7 0 0 0-1-1.55 1.7 1.7 0 0 0-1.87.34l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.7 1.7 0 0 0 .34-1.87 1.7 1.7 0 0 0-1.55-1H3a2 2 0 1 1 0-4h.09a1.7 1.7 0 0 0 1.55-1 1.7 1.7 0 0 0-.34-1.87l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.7 1.7 0 0 0 1.87.34h.01a1.7 1.7 0 0 0 1-1.55V3a2 2 0 1 1 4 0v.09a1.7 1.7 0 0 0 1 1.55 1.7 1.7 0 0 0 1.87-.34l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.7 1.7 0 0 0-.34 1.87v.01a1.7 1.7 0 0 0 1.55 1H21a2 2 0 1 1 0 4h-.09a1.7 1.7 0 0 0-1.51 1z" />
      </>
    )
  },
  folder: {
    viewBox: '0 0 24 24',
    children: <path d="M3 7a2 2 0 0 1 2-2h4l2 2.5h8a2 2 0 0 1 2 2V17a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z" />
  },
  trash: {
    viewBox: '0 0 24 24',
    children: (
      <>
        <path d="M4.5 6.5h15" />
        <path d="M9 6.5V5a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v1.5" />
        <path d="M6.5 6.5l.7 12a1.5 1.5 0 0 0 1.5 1.4h6.6a1.5 1.5 0 0 0 1.5-1.4l.7-12" />
        <path d="M10 10.5v6" />
        <path d="M14 10.5v6" />
      </>
    )
  },
  pencil: {
    viewBox: '0 0 24 24',
    children: (
      <>
        <path d="M4 20l4.5-1 11-11a1.7 1.7 0 0 0-2.4-2.4l-11 11z" />
        <path d="M13.5 6.5l4 4" />
      </>
    )
  },
  keyboard: {
    viewBox: '0 0 24 24',
    children: (
      <>
        <rect x="3" y="7" width="18" height="10" rx="2" />
        <path d="M7 11h.01M11 11h.01M15 11h.01M7 14h.01M11 14h6" />
      </>
    )
  },
  display: {
    viewBox: '0 0 24 24',
    children: (
      <>
        <rect x="3" y="4.5" width="18" height="12" rx="2" />
        <path d="M2.5 20.5h19" />
      </>
    )
  },
  storage: {
    viewBox: '0 0 24 24',
    children: (
      <>
        <ellipse cx="12" cy="6" rx="8" ry="3" />
        <path d="M4 6v6c0 1.66 3.58 3 8 3s8-1.34 8-3V6" />
        <path d="M4 12v6c0 1.66 3.58 3 8 3s8-1.34 8-3v-6" />
      </>
    )
  },
  'chevron-down': {
    viewBox: '0 0 24 24',
    children: <path d="M6 9.5l6 6 6-6" />
  },
  'chevron-right': {
    viewBox: '0 0 24 24',
    children: <path d="M9.5 6l6 6-6 6" />
  },
  'chevron-left': {
    viewBox: '0 0 24 24',
    children: <path d="M14.5 6l-6 6 6 6" />
  },
  more: {
    viewBox: '0 0 24 24',
    children: (
      <>
        <circle cx="5" cy="12" r="1" fill="currentColor" stroke="none" />
        <circle cx="12" cy="12" r="1" fill="currentColor" stroke="none" />
        <circle cx="19" cy="12" r="1" fill="currentColor" stroke="none" />
      </>
    )
  },
  close: {
    viewBox: '0 0 24 24',
    children: (
      <>
        <path d="M6 6l12 12" />
        <path d="M18 6L6 18" />
      </>
    )
  },
  minimize: {
    viewBox: '0 0 24 24',
    children: <path d="M5 12.5h14" />
  },
  maximize: {
    viewBox: '0 0 24 24',
    children: <rect x="5.5" y="5.5" width="13" height="13" rx="1.5" />
  },
  restore: {
    viewBox: '0 0 24 24',
    children: (
      <>
        <path d="M8.5 8.5v-3a1 1 0 0 1 1-1h9a1 1 0 0 1 1 1v9a1 1 0 0 1-1 1h-3" />
        <rect x="4.5" y="8.5" width="11" height="11" rx="1.5" />
      </>
    )
  },
  search: {
    viewBox: '0 0 24 24',
    children: (
      <>
        <circle cx="11" cy="11" r="6.5" />
        <path d="M16 16l4.5 4.5" />
      </>
    )
  },
  clock: {
    viewBox: '0 0 24 24',
    children: (
      <>
        <circle cx="12" cy="12" r="8.5" />
        <path d="M12 7.5V12l3 2" />
      </>
    )
  },
  check: {
    viewBox: '0 0 24 24',
    children: <path d="M5 12.5l4.5 4.5L19 7.5" />
  },
  video: {
    viewBox: '0 0 24 24',
    children: (
      <>
        <rect x="3" y="6" width="13" height="12" rx="2" />
        <path d="M16 10.5l4.5-2.5v8L16 13.5" />
      </>
    )
  },
  'arrow-right': {
    viewBox: '0 0 24 24',
    children: (
      <>
        <path d="M4 12h16" />
        <path d="M14 6l6 6-6 6" />
      </>
    )
  },
  'arrow-up-right': {
    viewBox: '0 0 24 24',
    children: (
      <>
        <path d="M7 17L17 7" />
        <path d="M8.5 7H17v8.5" />
      </>
    )
  },
  back: {
    viewBox: '0 0 24 24',
    children: (
      <>
        <path d="M20 12H4" />
        <path d="M10 6l-6 6 6 6" />
      </>
    )
  },
  info: {
    viewBox: '0 0 24 24',
    children: (
      <>
        <circle cx="12" cy="12" r="8.5" />
        <path d="M12 11v5" />
        <path d="M12 8h.01" />
      </>
    )
  },
  external: {
    viewBox: '0 0 24 24',
    children: (
      <>
        <path d="M14 4h6v6" />
        <path d="M20 4l-9 9" />
        <path d="M18 13v5a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h5" />
      </>
    )
  },
  grid: {
    viewBox: '0 0 24 24',
    children: (
      <>
        <rect x="4" y="4" width="7" height="7" rx="1.5" />
        <rect x="13" y="4" width="7" height="7" rx="1.5" />
        <rect x="4" y="13" width="7" height="7" rx="1.5" />
        <rect x="13" y="13" width="7" height="7" rx="1.5" />
      </>
    )
  },
  sun: {
    viewBox: '0 0 24 24',
    children: (
      <>
        <circle cx="12" cy="12" r="4" />
        <path d="M12 2.5v2M12 19.5v2M2.5 12h2M19.5 12h2M5 5l1.5 1.5M17.5 17.5L19 19M19 5l-1.5 1.5M6.5 17.5L5 19" />
      </>
    )
  },
  moon: {
    viewBox: '0 0 24 24',
    children: <path d="M20.5 14.5A8.5 8.5 0 1 1 9.5 3.5a7 7 0 0 0 11 11z" />
  },
  refresh: {
    viewBox: '0 0 24 24',
    children: (
      <>
        <path d="M20 12a8 8 0 1 1-2.34-5.66" />
        <path d="M20 3.5V8h-4.5" />
      </>
    )
  },
  image: {
    viewBox: '0 0 24 24',
    children: (
      <>
        <rect x="3.5" y="4.5" width="17" height="15" rx="2" />
        <circle cx="9" cy="10" r="1.6" />
        <path d="M20.5 16.5l-4.5-4.5-7 7" />
      </>
    )
  },
  film: {
    viewBox: '0 0 24 24',
    children: (
      <>
        <rect x="3.5" y="4.5" width="17" height="15" rx="2" />
        <path d="M7 4.5v15M17 4.5v15M3.5 9.5h3.5M3.5 14.5h3.5M17 9.5h3.5M17 14.5h3.5" />
      </>
    )
  },
  list: {
    viewBox: '0 0 24 24',
    children: (
      <>
        <path d="M9 6.5h11" />
        <path d="M9 12h11" />
        <path d="M9 17.5h11" />
        <circle cx="4.5" cy="6.5" r="0.9" fill="currentColor" stroke="none" />
        <circle cx="4.5" cy="12" r="0.9" fill="currentColor" stroke="none" />
        <circle cx="4.5" cy="17.5" r="0.9" fill="currentColor" stroke="none" />
      </>
    )
  },
  fullscreen: {
    viewBox: '0 0 24 24',
    children: (
      <>
        <path d="M9 4.5H4.5V9" />
        <path d="M15 4.5h4.5V9" />
        <path d="M9 19.5H4.5V15" />
        <path d="M15 19.5h4.5V15" />
      </>
    )
  },
  'fullscreen-exit': {
    viewBox: '0 0 24 24',
    children: (
      <>
        <path d="M9 4.5V9H4.5" />
        <path d="M15 4.5V9h4.5" />
        <path d="M9 19.5V15H4.5" />
        <path d="M15 19.5V15h4.5" />
      </>
    )
  }
}

interface IconProps extends Omit<SVGProps<SVGSVGElement>, 'name'> {
  name: IconName
  size?: number
}

export function Icon({ name, size = 18, ...rest }: IconProps): React.ReactElement {
  const def = PATHS[name]
  return (
    <svg
      viewBox={def.viewBox}
      width={size}
      height={size}
      fill="none"
      stroke="currentColor"
      strokeWidth={1.5}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      focusable="false"
      {...rest}
    >
      {def.children}
    </svg>
  )
}
