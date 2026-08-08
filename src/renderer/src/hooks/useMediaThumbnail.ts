import { useEffect, useState } from 'react'

/**
 * Extracts a poster frame from a local recording using a hidden <video>
 * element and a canvas. Cheap enough to run once per visible row; the
 * generated data URL is discarded when the row unmounts.
 */
export function useMediaThumbnail(path: string, refreshKey: number): string | null {
  const [thumbnail, setThumbnail] = useState<string | null>(null)

  useEffect(() => {
    if (!path) return
    let cancelled = false
    setThumbnail(null)

    const video = document.createElement('video')
    video.muted = true
    video.preload = 'auto'
    video.src = window.mscreen.recordings.fileURL(path)

    const render = (): void => {
      try {
        if (video.videoWidth <= 0 || video.videoHeight <= 0) return
        const canvas = document.createElement('canvas')
        const width = 320
        const height = 180
        canvas.width = width
        canvas.height = height
        const ctx = canvas.getContext('2d')
        if (!ctx) return
        const scale = Math.min(width / video.videoWidth, height / video.videoHeight, 1)
        const w = video.videoWidth * scale
        const h = video.videoHeight * scale
        ctx.drawImage(video, (width - w) / 2, (height - h) / 2, w, h)
        if (!cancelled) setThumbnail(canvas.toDataURL('image/jpeg', 0.72))
      } catch {
        // The frame may be tainted or unreadable; leave the placeholder.
      }
    }

    const seek = (): void => {
      try {
        video.currentTime = Math.min(video.duration || 0, 0.1)
      } catch {
        render()
      }
    }

    video.addEventListener('loadeddata', seek)
    video.addEventListener('seeked', render)

    return () => {
      cancelled = true
      video.removeAttribute('src')
      video.load()
    }
  }, [path, refreshKey])

  return thumbnail
}
