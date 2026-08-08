import { promises as fs } from 'node:fs'
import { basename, extname, join } from 'node:path'
import { app } from 'electron'
import type { RecordingFile } from '../shared/types'
import { getCachedSettings, resolveOutputDirectory } from './settings'

const MEDIA_EXTENSIONS = new Set(['.mp4', '.webm', '.mkv', '.mov'])
const INDEX_NAME = 'recordings-index.json'

interface IndexEntry {
  name: string
  durationMs: number | null
  createdAt: number
}

type Index = Record<string, IndexEntry>

export function recordingsDirectory(): string {
  return resolveOutputDirectory(getCachedSettings())
}

export async function ensureRecordingsDirectory(): Promise<void> {
  await fs.mkdir(recordingsDirectory(), { recursive: true })
}

function indexPath(): string {
  return join(app.getPath('userData'), INDEX_NAME)
}

async function readIndex(): Promise<Index> {
  try {
    const raw = await fs.readFile(indexPath(), 'utf8')
    const parsed: unknown = JSON.parse(raw)
    if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
      return parsed as Index
    }
  } catch {
    // Missing or corrupt index; start fresh.
  }
  return {}
}

async function writeIndex(index: Index): Promise<void> {
  await fs.writeFile(indexPath(), JSON.stringify(index, null, 2), 'utf8')
}

export function mediaExtensionOf(format: 'mp4' | 'webm'): string {
  return format === 'mp4' ? '.mp4' : '.webm'
}

function stripExtension(filename: string): string {
  return basename(filename, extname(filename))
}

function formatOf(filename: string): RecordingFile['format'] {
  return extname(filename).toLowerCase() === '.mp4' ? 'mp4' : 'webm'
}

function sanitizeName(name: string): string {
  const cleaned = name
    .replace(/[<>:"/\\|?*\u0000-\u001f]/g, ' ')
    .replace(/\s+/g, ' ')
    .replace(/[.\s]+$/g, '')
    .trim()
  return cleaned || 'Recording'
}

function timestampFor(date: Date): string {
  const pad = (n: number): string => String(n).padStart(2, '0')
  return (
    `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())} ` +
    `${pad(date.getHours())}-${pad(date.getMinutes())}`
  )
}

export async function buildRecordingPath(
  directory: string,
  name: string,
  format: 'mp4' | 'webm'
): Promise<{ path: string; filename: string }> {
  const ext = mediaExtensionOf(format)
  const base = `MScreen - ${sanitizeName(name)} - ${timestampFor(new Date())}`
  let candidate = `${base}${ext}`
  let counter = 1
  while (await fileExists(join(directory, candidate))) {
    candidate = `${base} (${counter})${ext}`
    counter++
  }
  return { path: join(directory, candidate), filename: candidate }
}

async function fileExists(path: string): Promise<boolean> {
  try {
    await fs.access(path)
    return true
  } catch {
    return false
  }
}

export async function listRecordings(): Promise<RecordingFile[]> {
  const directory = recordingsDirectory()
  const [index, entries] = await Promise.all([
    readIndex(),
    fs.readdir(directory).catch(() => [] as string[])
  ])

  const files: RecordingFile[] = []
  for (const entry of entries) {
    const extension = extname(entry).toLowerCase()
    if (!MEDIA_EXTENSIONS.has(extension)) continue
    const fullPath = join(directory, entry)
    try {
      const stat = await fs.stat(fullPath)
      const record = index[entry]
      files.push({
        id: entry,
        name: record?.name ?? stripExtension(entry),
        path: fullPath,
        size: stat.size,
        createdAt: record?.createdAt ?? stat.mtimeMs,
        durationMs: record?.durationMs ?? null,
        format: formatOf(entry)
      })
    } catch {
      // File disappeared between listing and stat; skip it.
    }
  }

  return files.sort((a, b) => b.createdAt - a.createdAt)
}

export async function renameRecording(id: string, newName: string): Promise<RecordingFile> {
  const directory = recordingsDirectory()
  const oldPath = join(directory, id)
  const index = await readIndex()
  const record = index[id]
  if (!record) throw new Error('Recording not found')

  const ext = extname(id)
  const target = `${sanitizeName(newName)}${ext}`
  if (target === id) {
    return (await listRecordings()).find((file) => file.id === id) as RecordingFile
  }
  const newPath = join(directory, target)
  if (await fileExists(newPath)) {
    throw new Error('A recording with that name already exists')
  }

  await fs.rename(oldPath, newPath)
  const updated = { ...record, name: sanitizeName(newName), createdAt: record.createdAt }
  delete index[id]
  index[target] = updated
  await writeIndex(index)
  return {
    id: target,
    name: updated.name,
    path: newPath,
    size: (await fs.stat(newPath)).size,
    createdAt: updated.createdAt,
    durationMs: updated.durationMs,
    format: formatOf(target)
  }
}

export async function deleteRecording(id: string): Promise<void> {
  const directory = recordingsDirectory()
  await fs.unlink(join(directory, id)).catch(() => undefined)
  const index = await readIndex()
  delete index[id]
  await writeIndex(index)
}

export async function recordRecordingMetadata(filename: string, entry: IndexEntry): Promise<void> {
  const index = await readIndex()
  index[filename] = entry
  await writeIndex(index)
}

export async function forgetRecordingMetadata(filename: string): Promise<void> {
  const index = await readIndex()
  delete index[filename]
  await writeIndex(index)
}

export interface DiskInfo {
  freeBytes: number
  totalBytes: number
}

export async function diskInfo(directory: string): Promise<DiskInfo> {
  try {
    const stats = await fs.statfs(directory)
    return {
      freeBytes: stats.bavail * stats.bsize,
      totalBytes: stats.blocks * stats.bsize
    }
  } catch {
    return { freeBytes: 0, totalBytes: 0 }
  }
}
