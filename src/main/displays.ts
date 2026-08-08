import { desktopCapturer, screen } from 'electron'
import type { CaptureSource } from '../shared/types'

function isScreenSource(id: string): boolean {
  return id.startsWith('screen:')
}

/**
 * Lists every capturable display and window. Displays are enriched with
 * their bounds and DPI scale so the UI can reason about physical pixels
 * instead of assuming a single 1080p monitor.
 */
export async function getCaptureSources(): Promise<CaptureSource[]> {
  const [sources, displays] = await Promise.all([
    desktopCapturer.getSources({
      types: ['screen', 'window'],
      thumbnailSize: { width: 400, height: 240 },
      fetchWindowIcons: false
    }),
    screen.getAllDisplays()
  ])

  const byId = new Map(displays.map((display) => [display.id, display]))

  const captured: CaptureSource[] = sources.map((source) => {
    const isScreen = isScreenSource(source.id)
    const displayId = source.display_id ? Number(source.display_id) : undefined
    const display = displayId !== undefined ? byId.get(displayId) : undefined
    return {
      id: source.id,
      name: source.name,
      kind: isScreen ? 'screen' : 'window',
      displayId: display?.id,
      scaleFactor: display?.scaleFactor,
      bounds: display
        ? {
            x: display.bounds.x,
            y: display.bounds.y,
            width: display.bounds.width,
            height: display.bounds.height
          }
        : undefined,
      thumbnail: source.thumbnail.isEmpty() ? undefined : source.thumbnail.toDataURL(),
      appName: undefined
    }
  })

  const primaryId = screen.getPrimaryDisplay().id
  return captured
    .filter((source) => source.kind === 'screen')
    .sort((a, b) => {
      if (a.displayId === primaryId) return -1
      if (b.displayId === primaryId) return 1
      return (a.bounds?.x ?? 0) - (b.bounds?.x ?? 0)
    })
    .concat(
      captured
        .filter((source) => source.kind === 'window')
        .sort((a, b) => a.name.localeCompare(b.name))
    )
}
