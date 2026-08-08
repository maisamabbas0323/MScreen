import type { RecordingFile, RecordingPhase, StartRecordingOptions } from '@shared/types'

export interface RecorderEngineListeners {
  onPhase: (phase: RecordingPhase, error?: string) => void
  onElapsed: (elapsedMs: number) => void
  onSize: (sizeBytes: number) => void
  onMicLevel: (level: number) => void
  onSaved: (file: RecordingFile) => void
}

const noopListeners: RecorderEngineListeners = {
  onPhase: () => undefined,
  onElapsed: () => undefined,
  onSize: () => undefined,
  onMicLevel: () => undefined,
  onSaved: () => undefined
}

/** Fits a source size inside a target box, never upscaling. */
function fitWithin(srcWidth: number, srcHeight: number, maxWidth: number, maxHeight: number): { width: number; height: number } {
  const scale = Math.min(maxWidth / srcWidth, maxHeight / srcHeight, 1)
  return {
    width: Math.max(2, Math.round(srcWidth * scale)),
    height: Math.max(2, Math.round(srcHeight * scale))
  }
}

function humanizeError(error: unknown): string {
  const err = error as { name?: string; message?: string } | undefined
  const name = err?.name ?? ''
  const message = err?.message ?? ''

  if (name === 'NotAllowedError' || message.includes('Permission denied')) {
    return 'We couldn\'t start recording. Check that MScreen has permission to capture your screen or microphone, then try again.'
  }
  if (name === 'NotFoundError') {
    return 'The selected screen or microphone is no longer available. Pick another source and try again.'
  }
  if (name === 'NotSupportedError' || message.includes('not supported')) {
    return 'This source can\'t be captured right now. Try a different window or display.'
  }
  if (message.includes('getDisplayMedia')) {
    return 'We couldn\'t start recording. Check that MScreen has permission to capture your screen, then try again.'
  }
  return message.length > 0 ? `We couldn't start recording. ${message}` : 'We couldn\'t start recording.'
}

/**
 * The renderer-side recording engine. Owns the MediaRecorder, media
 * streams, timing and region cropping; streams encoded chunks to the
 * main process, which writes them to disk. The React UI only talks to
 * this service (via the recorder store) and never touches capture code.
 */
class RecorderEngine {
  private listeners: RecorderEngineListeners = noopListeners
  private recorder: MediaRecorder | null = null
  private displayStream: MediaStream | null = null
  private micStream: MediaStream | null = null
  private videoEl: HTMLVideoElement | null = null
  private canvasStream: MediaStream | null = null
  private analyser: AnalyserNode | null = null
  private analyserData: Uint8Array<ArrayBuffer> | null = null
  private rafId = 0
  private timerId: number | null = null
  private pendingChunks = 0
  private cancelled = false
  private started = false
  private startWallTime = 0
  private pausedTotalMs = 0
  private pauseStartedAt: number | null = null

  setListeners(listeners: RecorderEngineListeners): void {
    this.listeners = listeners
  }

  async start(options: StartRecordingOptions): Promise<void> {
    this.cancelled = false
    this.listeners.onPhase('preparing')

    const wantsSystem = options.audio === 'system' || options.audio === 'microphone-system'
    const wantsMic = options.audio === 'microphone' || options.audio === 'microphone-system'

    try {
      await window.mscreen.recorder.prepare(options)

      const displayStream = await navigator.mediaDevices.getDisplayMedia({
        video: {
          frameRate: { ideal: options.fps, max: options.fps },
          width: options.videoWidth ? { ideal: options.videoWidth } : undefined,
          height: options.videoHeight ? { ideal: options.videoHeight } : undefined
        },
        audio: wantsSystem && window.mscreen.platform === 'win32'
      })
      this.displayStream = displayStream

      if (displayStream.getVideoTracks().length === 0) {
        throw new Error('No video track was produced for this source.')
      }

      // Windows provides system audio through the display-media grant;
      // macOS captures it through a separate desktop-audio stream.
      if (wantsSystem && displayStream.getAudioTracks().length === 0 && window.mscreen.platform === 'darwin') {
        try {
          const system = await navigator.mediaDevices.getUserMedia({
            audio: { mandatory: { chromeMediaSource: 'desktop' } }
          } as unknown as MediaStreamConstraints)
          for (const track of system.getAudioTracks()) displayStream.addTrack(track)
        } catch {
          // macOS can deny system audio without an error; recording
          // continues with whatever audio the user granted.
        }
      }

      if (wantsMic) {
        const micStream = await navigator.mediaDevices.getUserMedia(
          options.micDeviceId
            ? { audio: { deviceId: { exact: options.micDeviceId } } }
            : { audio: true }
        )
        this.micStream = micStream
        for (const track of micStream.getAudioTracks()) displayStream.addTrack(track)
        this.attachLevelMeter(micStream)
      }

      let recordStream = displayStream
      if (options.render) {
        recordStream = await this.buildRenderStream(displayStream, options, options.render)
      }

      const mediaRecorder = new MediaRecorder(recordStream, {
        mimeType: options.mimeType,
        videoBitsPerSecond: options.videoBitrate,
        audioBitsPerSecond: options.audioBitrate
      })
      this.recorder = mediaRecorder

      mediaRecorder.ondataavailable = (event) => {
        if (event.data && event.data.size > 0) {
          this.pendingChunks++
          void event.data.arrayBuffer().then((buffer) => {
            window.mscreen.recorder.sendChunk(buffer)
            this.pendingChunks--
          })
        }
      }

      mediaRecorder.onstop = () => {
        void this.finish(false)
      }

      mediaRecorder.onerror = () => {
        void this.finish(true)
      }

      mediaRecorder.start(1000)
      this.started = true
      this.startWallTime = Date.now()
      this.pausedTotalMs = 0
      this.pauseStartedAt = null

      window.mscreen.recorder.setRecording(true)
      this.listeners.onPhase('recording')
      this.startTimer()
    } catch (error) {
      this.cleanupCapture()
      await window.mscreen.recorder.cancel()
      const message = humanizeError(error)
      this.listeners.onPhase('error', message)
      await window.mscreen.recorder.reportError('capture-failed', message)
    }
  }

  pause(): void {
    if (!this.recorder || this.recorder.state !== 'recording') return
    this.recorder.pause()
    this.pauseStartedAt = Date.now()
    this.stopTimer()
    window.mscreen.recorder.setPaused(true)
    this.listeners.onPhase('paused')
    // Emit the frozen value once so the UI never shows a running clock.
    this.listeners.onElapsed(this.elapsed())
  }

  resume(): void {
    if (!this.recorder || this.recorder.state !== 'paused') return
    this.recorder.resume()
    if (this.pauseStartedAt) this.pausedTotalMs += Date.now() - this.pauseStartedAt
    this.pauseStartedAt = null
    window.mscreen.recorder.setPaused(false)
    this.listeners.onPhase('recording')
    this.startTimer()
  }

  stop(): void {
    if (!this.recorder || this.recorder.state === 'inactive') return
    this.listeners.onPhase('stopping')
    window.mscreen.recorder.setRecording(false)
    window.mscreen.recorder.setPaused(false)
    if (this.recorder.state === 'paused') {
      // Fold the running pause into the running time before stopping so the
      // recorded duration excludes it (the timer keeps ticking otherwise).
      this.recorder.resume()
      if (this.pauseStartedAt) this.pausedTotalMs += Date.now() - this.pauseStartedAt
      this.pauseStartedAt = null
    }
    this.recorder.stop()
  }

  async cancel(): Promise<void> {
    this.cancelled = true
    this.stopTimer()
    const recorder = this.recorder
    this.recorder = null
    if (recorder && recorder.state !== 'inactive') {
      if (recorder.state === 'paused') {
        recorder.resume()
        if (this.pauseStartedAt) this.pausedTotalMs += Date.now() - this.pauseStartedAt
        this.pauseStartedAt = null
      }
      recorder.stop()
    } else {
      await window.mscreen.recorder.cancel()
      this.cleanupCapture()
      this.listeners.onPhase('idle')
    }
  }

  elapsed(): number {
    if (!this.started) return 0
    // While paused, subtract the running pause too so the value stays frozen.
    const currentPause = this.pauseStartedAt !== null ? Date.now() - this.pauseStartedAt : 0
    return Math.max(0, Date.now() - this.startWallTime - this.pausedTotalMs - currentPause)
  }

  private async finish(errored: boolean): Promise<void> {
    this.stopTimer()
    await this.waitForPendingChunks()
    const durationMs = this.elapsed()
    this.cleanupCapture()

    if (this.cancelled) {
      await window.mscreen.recorder.cancel()
      this.listeners.onPhase('idle')
      return
    }

    if (errored) {
      const message = 'Recording stopped unexpectedly.'
      await window.mscreen.recorder.cancel()
      this.listeners.onPhase('error', message)
      await window.mscreen.recorder.reportError('recorder-failed', message)
      return
    }

    this.listeners.onPhase('processing')
    try {
      const file = await window.mscreen.recorder.finalize(durationMs)
      this.started = false
      this.listeners.onSaved(file)
      this.listeners.onPhase('idle')
    } catch {
      this.started = false
      const message = 'The recording was saved, but MScreen could not finalize the file.'
      this.listeners.onPhase('error', message)
      await window.mscreen.recorder.reportError('finalize', message)
    }
  }

  private async buildRenderStream(
    displayStream: MediaStream,
    options: StartRecordingOptions,
    render: { width: number; height: number }
  ): Promise<MediaStream> {
    const videoEl = document.createElement('video')
    videoEl.srcObject = displayStream
    videoEl.muted = true
    videoEl.playsInline = true
    videoEl.style.cssText = 'position:fixed;width:1px;height:1px;opacity:0;pointer-events:none'
    document.body.appendChild(videoEl)
    await videoEl.play()

    const videoWidth = videoEl.videoWidth
    const videoHeight = videoEl.videoHeight

    // A region recording crops into the source frame; a resolution
    // preset scales the whole frame. Both funnel through the same canvas.
    let sx = 0
    let sy = 0
    let sw = videoWidth
    let sh = videoHeight
    if (options.mode === 'region' && options.region) {
      const region = options.region
      sx = Math.min(Math.max(region.x, 0), Math.max(videoWidth - 1, 0))
      sy = Math.min(Math.max(region.y, 0), Math.max(videoHeight - 1, 0))
      sw = Math.min(Math.max(region.width, 1), Math.max(videoWidth - sx, 1))
      sh = Math.min(Math.max(region.height, 1), Math.max(videoHeight - sy, 1))
    }

    // Fit the preset against the real source (or region) size so the
    // chosen resolution is always genuinely applied and never upscaled.
    const srcWidth = options.mode === 'region' ? sw : videoWidth
    const srcHeight = options.mode === 'region' ? sh : videoHeight
    const fitted = fitWithin(srcWidth, srcHeight, render.width, render.height)

    // When no crop is needed and the preset resolves to the source size,
    // record the display stream directly — zero copy, no canvas, fastest.
    if (options.mode !== 'region' && fitted.width === videoWidth && fitted.height === videoHeight) {
      videoEl.remove()
      return displayStream
    }

    const canvas = document.createElement('canvas')
    canvas.width = fitted.width
    canvas.height = fitted.height
    const ctx = canvas.getContext('2d')
    if (!ctx) {
      videoEl.remove()
      throw new Error('Could not set up the recording renderer.')
    }
    ctx.imageSmoothingEnabled = true
    ctx.imageSmoothingQuality = 'high'

    this.videoEl = videoEl

    const draw = (): void => {
      ctx.drawImage(videoEl, sx, sy, sw, sh, 0, 0, fitted.width, fitted.height)
      this.rafId = requestAnimationFrame(draw)
    }
    draw()

    const stream = canvas.captureStream(Math.min(options.fps, 60))
    for (const track of displayStream.getAudioTracks()) stream.addTrack(track)
    this.canvasStream = stream
    return stream
  }

  private attachLevelMeter(stream: MediaStream): void {
    try {
      const context = new AudioContext()
      const source = context.createMediaStreamSource(stream)
      const analyser = context.createAnalyser()
      analyser.fftSize = 256
      analyser.smoothingTimeConstant = 0.6
      source.connect(analyser)
      this.analyser = analyser
      this.analyserData = new Uint8Array(analyser.fftSize)
      void context.resume()
    } catch {
      this.analyser = null
    }
  }

  private readMicLevel(): number {
    if (!this.analyser || !this.analyserData) return 0
    this.analyser.getByteTimeDomainData(this.analyserData)
    let sum = 0
    for (let i = 0; i < this.analyserData.length; i++) {
      const value = (this.analyserData[i] ?? 128) / 128 - 1
      sum += value * value
    }
    return Math.min(1, Math.sqrt(sum / this.analyserData.length) * 2.4)
  }

  private startTimer(): void {
    this.stopTimer()
    this.timerId = window.setInterval(() => {
      this.listeners.onElapsed(this.elapsed())
      this.listeners.onMicLevel(this.readMicLevel())
    }, 250)
  }

  private stopTimer(): void {
    if (this.timerId !== null) {
      window.clearInterval(this.timerId)
      this.timerId = null
    }
  }

  private async waitForPendingChunks(): Promise<void> {
    const deadline = Date.now() + 3000
    while (this.pendingChunks > 0 && Date.now() < deadline) {
      await new Promise((resolve) => setTimeout(resolve, 50))
    }
  }

  private cleanupCapture(): void {
    if (this.rafId) cancelAnimationFrame(this.rafId)
    this.rafId = 0
    this.stopTimer()

    if (this.canvasStream) {
      for (const track of this.canvasStream.getTracks()) track.stop()
      this.canvasStream = null
    }
    if (this.displayStream) {
      for (const track of this.displayStream.getTracks()) track.stop()
      this.displayStream = null
    }
    if (this.micStream) {
      for (const track of this.micStream.getTracks()) track.stop()
      this.micStream = null
    }
    this.analyser = null
    this.analyserData = null
    if (this.videoEl) {
      this.videoEl.remove()
      this.videoEl = null
    }
  }
}

export const recorderEngine = new RecorderEngine()
