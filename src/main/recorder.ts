import { createWriteStream, type WriteStream } from 'node:fs'
import { promises as fs } from 'node:fs'
import type { RecordingFile, StartRecordingOptions } from '../shared/types'
import { buildRecordingPath, diskInfo, recordRecordingMetadata } from './storage'
import { loadSettings, resolveOutputDirectory } from './settings'
import { recorderEvents } from './events'

interface PendingSession {
  options: StartRecordingOptions
  outputPath: string
  filename: string
}

interface ActiveSession extends PendingSession {
  stream: WriteStream
  bytes: number
}

/**
 * Main-side recording session. Owns the output file and the system
 * capture grant; the renderer drives capture/encoding and streams chunks
 * here over IPC.
 */
class Recorder {
  private pending: PendingSession | null = null
  private session: ActiveSession | null = null
  private recording = false
  private paused = false
  private lastProgressSent = 0
  private grantSourceId: string | null = null

  isRecording(): boolean {
    return this.recording
  }

  isPaused(): boolean {
    return this.paused
  }

  getPendingSourceId(): string | null {
    return this.grantSourceId ?? this.pending?.options.sourceId ?? null
  }

  setPendingSourceId(sourceId: string): void {
    this.grantSourceId = sourceId
  }

  getSnapshot(): { recording: boolean; paused: boolean; outputPath: string | null; sourceName: string | null } {
    return {
      recording: this.recording,
      paused: this.paused,
      outputPath: this.session?.outputPath ?? this.pending?.outputPath ?? null,
      sourceName: this.pending?.options.sourceName ?? null
    }
  }

  async prepare(options: StartRecordingOptions): Promise<string> {
    await this.abortIncomplete()
    const settings = await loadSettings()
    const directory = resolveOutputDirectory(settings)
    await fs.mkdir(directory, { recursive: true })

    const name = options.sourceName || 'Recording'
    const { path, filename } = await buildRecordingPath(directory, name, options.format)
    this.pending = { options, outputPath: path, filename }
    this.grantSourceId = options.sourceId
    return path
  }

  setRecording(recording: boolean, paused = false): void {
    this.recording = recording
    this.paused = paused
    recorderEvents.emit('recording-state', { recording, paused })
  }

  setPaused(paused: boolean): void {
    this.paused = paused
    recorderEvents.emit('recording-state', { recording: this.recording, paused })
  }

  writeChunk(buffer: Buffer): void {
    if (!this.session) {
      const pending = this.pending
      if (!pending) return
      this.session = {
        ...pending,
        stream: createWriteStream(pending.outputPath),
        bytes: 0
      }
    }
    const session = this.session
    session.bytes += buffer.length
    session.stream.write(buffer)

    const now = Date.now()
    if (now - this.lastProgressSent >= 500) {
      this.lastProgressSent = now
      recorderEvents.emit('progress', session.bytes)
    }
  }

  async finalize(durationMs: number): Promise<RecordingFile> {
    const session = this.session
    const pending = this.pending
    this.recording = false
    this.paused = false

    if (!session || !pending) {
      recorderEvents.emit('recording-state', { recording: false, paused: false })
      throw new Error('No active recording session')
    }

    await new Promise<void>((resolve) => {
      session.stream.end(() => resolve())
    })

    const stat = await fs.stat(session.outputPath)
    const createdAt = Date.now()
    await recordRecordingMetadata(session.filename, {
      name: pending.options.sourceName || 'Recording',
      durationMs,
      createdAt
    })

    const file: RecordingFile = {
      id: session.filename,
      name: pending.options.sourceName || 'Recording',
      path: session.outputPath,
      size: stat.size,
      createdAt,
      durationMs,
      format: session.options.format
    }

    this.session = null
    this.pending = null
    this.grantSourceId = null
    recorderEvents.emit('recording-state', { recording: false, paused: false })
    return file
  }

  async cancel(): Promise<void> {
    await this.abortIncomplete()
  }

  private async abortIncomplete(): Promise<void> {
    const session = this.session
    const pending = this.pending
    this.session = null
    this.pending = null
    this.recording = false
    this.paused = false
    this.grantSourceId = null
    recorderEvents.emit('recording-state', { recording: false, paused: false })

    if (session) {
      await new Promise<void>((resolve) => {
        session.stream.end(() => resolve())
      })
      await fs.unlink(session.outputPath).catch(() => undefined)
    } else if (pending) {
      await fs.unlink(pending.outputPath).catch(() => undefined)
    }
  }
}

export const recorder = new Recorder()

export async function getStorageInfo(): Promise<{ directory: string; freeBytes: number; totalBytes: number }> {
  const settings = await loadSettings()
  const directory = resolveOutputDirectory(settings)
  await fs.mkdir(directory, { recursive: true })
  const info = await diskInfo(directory)
  return { directory, ...info }
}
