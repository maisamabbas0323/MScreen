import type { Quality } from '@shared/types'

export interface ResolvedFormat {
  format: 'mp4' | 'webm'
  mimeType: string
}

const MP4_OPTIONS = [
  'video/mp4;codecs="avc1.42E01E,mp4a.40.2"',
  'video/mp4;codecs=avc1.64001F,mp4a.40.2',
  'video/mp4'
]

const WEBM_OPTIONS = [
  'video/webm;codecs=vp9,opus',
  'video/webm;codecs=vp8,opus',
  'video/webm'
]

function isSupported(mimeType: string): boolean {
  try {
    return typeof MediaRecorder !== 'undefined' && MediaRecorder.isTypeSupported(mimeType)
  } catch {
    return false
  }
}

/**
 * Picks a concrete mime type for the requested container, falling back
 * to WebM (universally supported by MediaRecorder) when the container or
 * codec is unavailable on the current platform.
 */
export function resolveRecordingFormat(desired: 'mp4' | 'webm'): ResolvedFormat {
  const candidates = desired === 'mp4' ? [...MP4_OPTIONS, ...WEBM_OPTIONS] : [...WEBM_OPTIONS, ...MP4_OPTIONS]
  for (const mimeType of candidates) {
    if (isSupported(mimeType)) {
      return { format: mimeType.startsWith('video/mp4') ? 'mp4' : 'webm', mimeType }
    }
  }
  return { format: 'webm', mimeType: 'video/webm' }
}

export function videoBitrateFor(quality: Quality): number {
  switch (quality) {
    case 'good':
      return 2_500_000
    case 'better':
      return 8_000_000
    case 'best':
      return 16_000_000
  }
}

export function audioBitrateFor(quality: 'medium' | 'high'): number {
  return quality === 'high' ? 256_000 : 128_000
}
