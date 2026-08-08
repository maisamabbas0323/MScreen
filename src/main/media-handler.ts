import { desktopCapturer, session } from 'electron'
import { recorder } from './recorder'

/**
 * Grants display-media requests. MScreen never shows Chromium's own
 * picker: the renderer picks a source in the UI, `recorder.prepare`
 * stores its id, and `getDisplayMedia` in the renderer is answered here
 * with the matching desktop source (plus system audio on Windows).
 */
export function installDisplayMediaHandler(): void {
  session.defaultSession.setDisplayMediaRequestHandler(async (_request, callback) => {
    const requestedId = recorder.getPendingSourceId()
    const sources = await desktopCapturer.getSources({ types: ['screen', 'window'] })

    let source =
      sources.find((candidate) => candidate.id === requestedId) ??
      sources.find((candidate) => candidate.id.startsWith('screen:')) ??
      sources[0] ??
      null

    if (!source) {
      callback({})
      return
    }

    const audioRequested = _request.audioRequested
    if (process.platform === 'win32' && audioRequested) {
      callback({ video: source, audio: 'loopback' })
    } else {
      callback({ video: source })
    }
  })
}
