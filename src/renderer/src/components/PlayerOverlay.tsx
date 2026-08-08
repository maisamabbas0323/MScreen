import { useCallback, useEffect, useRef, useState } from 'react'
import { useUi } from '../stores/ui'
import { Icon } from './icons'
import { clamp, formatDuration } from '../utils/format'

export function PlayerOverlay(): React.ReactElement {
  const playerPath = useUi((state) => state.playerPath)
  const playerDurationMs = useUi((state) => state.playerDurationMs)
  const closePlayer = useUi((state) => state.closePlayer)
  const videoRef = useRef<HTMLVideoElement>(null)
  const stageRef = useRef<HTMLDivElement>(null)
  const seekRef = useRef<HTMLDivElement>(null)

  const [playing, setPlaying] = useState(false)
  const [time, setTime] = useState(0)
  const [duration, setDuration] = useState(0)
  const [bufferedEnd, setBufferedEnd] = useState(0)
  const [volume, setVolume] = useState(1)
  const [muted, setMuted] = useState(false)
  const [scrubbing, setScrubbing] = useState(false)
  const [scrubTime, setScrubTime] = useState(0)
  const [fullscreen, setFullscreen] = useState(false)
  const [ended, setEnded] = useState(false)
  // The hover preview is driven imperatively (no React state) so moving the
  // mouse over the timeline never re-renders the player or touches playback
  // progress — it only moves a marker + tooltip.
  const hoverMarkerRef = useRef<HTMLSpanElement>(null)
  const hoverTooltipRef = useRef<HTMLSpanElement>(null)

  const togglePlay = useCallback(() => {
    const video = videoRef.current
    if (!video) return
    if (video.paused) {
      void video.play()
    } else {
      video.pause()
    }
  }, [])

  useEffect(() => {
    if (!playerPath) return
    setPlaying(false)
    setTime(0)
    // Fall back to the duration recorded in the library index — some
    // fragmented captures report Infinity (or 0) as their media duration,
    // which previously froze the progress bar.
    const known = playerDurationMs != null && Number.isFinite(playerDurationMs) && playerDurationMs > 0
      ? playerDurationMs / 1000
      : 0
    setDuration(known)
    setBufferedEnd(0)
    setEnded(false)
    setMuted(false)
    setVolume(1)
    setScrubbing(false)
  }, [playerPath, playerDurationMs])

  useEffect(() => {
    if (!playerPath) return
    const onKeyDown = (event: KeyboardEvent): void => {
      if (event.key === 'Escape') closePlayer()
      else if (event.key === ' ') {
        event.preventDefault()
        togglePlay()
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [playerPath, closePlayer, togglePlay])

  useEffect(() => {
    const onChange = (): void => setFullscreen(Boolean(document.fullscreenElement))
    document.addEventListener('fullscreenchange', onChange)
    return () => document.removeEventListener('fullscreenchange', onChange)
  }, [])

  useEffect(() => {
    const video = videoRef.current
    if (!video) return
    video.volume = volume
    video.muted = muted
  }, [volume, muted, playerPath])

  const safeDuration = Number.isFinite(duration) && duration > 0 ? duration : 0

  // Prefer the real media duration once it is known (finite + > 0) so the
  // progress bar stops exactly at the end of the media. The library-index
  // duration is only a placeholder for files whose duration is not exposed
  // (some fragmented captures report Infinity or 0).
  const adoptDuration = useCallback((value: number): void => {
    if (!Number.isFinite(value) || value <= 0) return
    setDuration(value)
  }, [])

  const probeDuration = useCallback((): void => {
    const video = videoRef.current
    if (!video) return
    if (Number.isFinite(video.duration) && video.duration > 0) {
      adoptDuration(video.duration)
      return
    }
    if (video.seekable.length > 0) {
      const end = video.seekable.end(video.seekable.length - 1)
      if (Number.isFinite(end) && end > 0) adoptDuration(end)
    }
  }, [adoptDuration])

  // Guarantee the progress bar stays in sync with the media element even if
  // the browser throttles `timeupdate` events.
  useEffect(() => {
    if (!playerPath || !playing) return
    const video = videoRef.current
    if (!video) return
    const id = window.setInterval(() => {
      if (video.paused) return
      probeDuration()
      if (Number.isFinite(video.currentTime)) setTime(video.currentTime)
    }, 200)
    return () => window.clearInterval(id)
  }, [playerPath, playing, probeDuration])

  const toggleFullscreen = (): void => {
    if (document.fullscreenElement) {
      void document.exitFullscreen()
    } else if (stageRef.current) {
      void stageRef.current.requestFullscreen()
    }
  }

  const timeFromClientX = (clientX: number): number => {
    const rect = seekRef.current?.getBoundingClientRect()
    if (!rect || rect.width === 0) return 0
    const ratio = clamp((clientX - rect.left) / rect.width, 0, 1)
    return ratio * safeDuration
  }

  const commitSeek = (clientX: number): void => {
    const target = clamp(timeFromClientX(clientX), 0, safeDuration)
    setScrubTime(target)
    setTime(target)
    const video = videoRef.current
    if (video) video.currentTime = target
  }

  const shownTime = Number.isFinite(scrubbing ? scrubTime : time) ? (scrubbing ? scrubTime : time) : 0
  const shownRatio = safeDuration > 0 ? clamp(shownTime / safeDuration, 0, 1) : 0
  const bufferedRatio = safeDuration > 0 ? clamp(bufferedEnd / safeDuration, 0, 1) : 0

  const setVolumeLevel = (value: number): void => {
    const next = clamp(value, 0, 1)
    setVolume(next)
    setMuted(next === 0)
    const video = videoRef.current
    if (video) {
      video.muted = next === 0
      video.volume = next
    }
  }

  if (!playerPath) return <></>

  const name = playerPath.split(/[/\\]/).pop() ?? 'Recording'

  return (
    <div className="player" role="dialog" aria-label="Playback">
      <div className="player__stage" ref={stageRef}>
        <header className="player__header">
          <span className="player__name" title={name}>
            {name}
          </span>
          <button type="button" className="icon-btn" title="Close (Esc)" aria-label="Close player" onClick={closePlayer}>
            <Icon name="close" size={16} />
          </button>
        </header>

        <div className="player__viewport">
          <video
            ref={videoRef}
            className="player__video"
            src={window.mscreen.recordings.fileURL(playerPath)}
            playsInline
            muted={muted}
            onClick={togglePlay}
            onPlay={() => {
              setPlaying(true)
              setEnded(false)
            }}
            onPause={() => setPlaying(false)}
            onLoadedMetadata={(event) => {
              adoptDuration(event.currentTarget.duration)
              probeDuration()
            }}
            onLoadedData={() => probeDuration()}
            onTimeUpdate={(event) => {
              if (!scrubbing) setTime(event.currentTarget.currentTime)
            }}
            onSeeked={(event) => {
              if (!scrubbing) setTime(event.currentTarget.currentTime)
            }}
            onDurationChange={(event) => {
              adoptDuration(event.currentTarget.duration)
              probeDuration()
            }}
            onProgress={(event) => {
              const video = event.currentTarget
              if (video.buffered.length > 0) {
                setBufferedEnd((previous) =>
                  Math.max(previous, video.buffered.end(video.buffered.length - 1))
                )
              }
            }}
            onEnded={(event) => {
              const media = event.currentTarget
              setPlaying(false)
              setEnded(true)
              if (Number.isFinite(media.duration) && media.duration > 0) {
                setDuration(media.duration)
                setTime(media.duration)
              } else {
                setTime(safeDuration)
              }
            }}
          />
          {ended && <span className="player__ended">End of recording — press play to watch again</span>}
        </div>

        <div className="player__controls">
          <button
            type="button"
            className="icon-btn"
            aria-label={playing ? 'Pause' : 'Play'}
            onClick={togglePlay}
          >
            <Icon name={playing ? 'pause' : 'play'} size={17} />
          </button>

          <span className="player__time">{formatDuration(shownTime * 1000)}</span>

          <div
            ref={seekRef}
            className="player__seek"
            role="slider"
            aria-label="Seek"
            aria-valuemin={0}
            aria-valuemax={Math.round(safeDuration)}
            aria-valuenow={Math.round(shownTime)}
            tabIndex={0}
            onKeyDown={(event) => {
              const step = event.key === 'ArrowRight' || event.key === 'ArrowUp' ? 5 : event.key === 'ArrowLeft' || event.key === 'ArrowDown' ? -5 : 0
              if (step === 0 || safeDuration <= 0) return
              event.preventDefault()
              const video = videoRef.current
              if (!video) return
              const target = clamp(video.currentTime + step, 0, safeDuration)
              video.currentTime = target
              setTime(target)
            }}
            onPointerDown={(event) => {
              if (event.button !== 0) return
              event.preventDefault()
              setScrubbing(true)
              event.currentTarget.setPointerCapture(event.pointerId)
              setScrubTime(timeFromClientX(event.clientX))
            }}
            onPointerMove={(event) => {
              const rect = seekRef.current?.getBoundingClientRect()
              if (!rect || rect.width === 0 || safeDuration <= 0) return
              const ratio = clamp((event.clientX - rect.left) / rect.width, 0, 1)
              if (hoverMarkerRef.current) hoverMarkerRef.current.style.left = `${ratio * 100}%`
              if (hoverTooltipRef.current) {
                hoverTooltipRef.current.textContent = formatDuration(ratio * safeDuration * 1000)
              }
              if (scrubbing) setScrubTime(ratio * safeDuration)
            }}
            onPointerUp={(event) => {
              setScrubbing(false)
              commitSeek(event.clientX)
            }}
            onPointerCancel={() => setScrubbing(false)}
          >
            <span className="player__seek__buffered" style={{ width: `${bufferedRatio * 100}%` }} />
            <span className="player__seek__fill" style={{ width: `${shownRatio * 100}%` }} />
            <span
              className="player__seek__thumb"
              style={{ left: `${Math.min(shownRatio, 1) * 100}%` }}
              aria-hidden="true"
            />
            <span className="player__seek__hover" ref={hoverMarkerRef} aria-hidden="true">
              <span className="player__seek__tooltip" ref={hoverTooltipRef}>
                0:00
              </span>
            </span>
          </div>

          <span className="player__time">{formatDuration(safeDuration * 1000)}</span>

          <div className="player__volume">
            <button
              type="button"
              className="icon-btn"
              aria-label={muted ? 'Unmute' : 'Mute'}
              onClick={() => setVolumeLevel(muted ? (volume || 1) : 0)}
            >
              <Icon name={muted || volume === 0 ? 'speaker-off' : 'speaker'} size={16} />
            </button>
            <input
              type="range"
              className="player__volume-slider"
              min={0}
              max={1}
              step={0.05}
              value={muted ? 0 : volume}
              aria-label="Volume"
              onChange={(event) => setVolumeLevel(Number(event.target.value))}
            />
          </div>

          <button
            type="button"
            className="icon-btn"
            title="Open in folder"
            aria-label="Open in folder"
            onClick={() => void window.mscreen.recordings.reveal(playerPath)}
          >
            <Icon name="folder" size={15} />
          </button>
          <button
            type="button"
            className="icon-btn"
            title={fullscreen ? 'Exit fullscreen' : 'Fullscreen'}
            aria-label={fullscreen ? 'Exit fullscreen' : 'Fullscreen'}
            onClick={toggleFullscreen}
          >
            <Icon name={fullscreen ? 'fullscreen-exit' : 'fullscreen'} size={15} />
          </button>
        </div>
      </div>
    </div>
  )
}
