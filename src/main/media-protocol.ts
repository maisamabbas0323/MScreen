import { promises as fs } from 'node:fs'
import { extname } from 'node:path'
import { protocol } from 'electron'

const MEDIA_MIME: Record<string, string> = {
  '.mp4': 'video/mp4',
  '.webm': 'video/webm',
  '.mkv': 'video/x-matroska',
  '.mov': 'video/quicktime',
  '.mp3': 'audio/mpeg',
  '.m4a': 'audio/mp4'
}

/**
 * A privileged `mscreen://media/<path>` scheme that serves local
 * recordings. Registering the scheme (before app ready) plus manual
 * range handling keeps playback and thumbnail generation working in
 * both dev and packaged builds, regardless of the page origin.
 */
export function registerMediaScheme(): void {
  protocol.registerSchemesAsPrivileged([
    {
      scheme: 'mscreen',
      privileges: {
        standard: true,
        secure: true,
        supportFetchAPI: true,
        corsEnabled: true,
        stream: true
      }
    }
  ])
}

function contentTypeFor(path: string): string {
  return MEDIA_MIME[extname(path).toLowerCase()] ?? 'application/octet-stream'
}

export function installMediaProtocol(): void {
  protocol.handle('mscreen', async (request) => {
    const url = new URL(request.url)
    const filePath = decodeURIComponent(url.pathname.replace(/^\/+/, ''))

    let stat
    try {
      stat = await fs.stat(filePath)
    } catch {
      return new Response('Not found', { status: 404 })
    }

    const contentType = contentTypeFor(filePath)
    const corsHeaders = { 'Access-Control-Allow-Origin': '*' }

    const rangeHeader = request.headers.get('Range')
    if (rangeHeader) {
      const match = /bytes=(\d*)-(\d*)/.exec(rangeHeader)
      if (!match) {
        return new Response(null, { status: 400 })
      }
      const start = match[1] ? parseInt(match[1], 10) : 0
      const requestedEnd = match[2] ? parseInt(match[2], 10) : stat.size - 1
      if (start > stat.size || start > requestedEnd) {
        return new Response(null, {
          status: 416,
          headers: { 'Content-Range': `bytes */${stat.size}` }
        })
      }
      const end = Math.min(requestedEnd, stat.size - 1)
      const length = end - start + 1
      const buffer = Buffer.alloc(length)
      const handle = await fs.open(filePath, 'r')
      try {
        await handle.read(buffer, 0, length, start)
      } finally {
        await handle.close()
      }
      return new Response(new Uint8Array(buffer), {
        status: 206,
        headers: {
          ...corsHeaders,
          'Content-Type': contentType,
          'Content-Length': String(length),
          'Content-Range': `bytes ${start}-${end}/${stat.size}`,
          'Accept-Ranges': 'bytes'
        }
      })
    }

    const data = await fs.readFile(filePath)
    return new Response(new Uint8Array(data), {
      headers: { ...corsHeaders, 'Content-Type': contentType, 'Content-Length': String(data.length) }
    })
  })
}
