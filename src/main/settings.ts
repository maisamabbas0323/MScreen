import { promises as fs } from 'node:fs'
import { join } from 'node:path'
import { app } from 'electron'
import type { AppSettings, CaptureMode, Quality, ResolutionPreset } from '../shared/types'

const SETTINGS_FILE = 'settings.json'

export const DEFAULT_SETTINGS: AppSettings = {
  outputFormat: 'mp4',
  frameRate: 60,
  quality: 'better',
  resolution: '1080p',
  outputDirectory: '',
  defaultCaptureMode: 'screen',
  microphoneDeviceId: null,
  systemAudioEnabled: true,
  audioQuality: 'high',
  appearance: 'dark',
  startWithSystem: false,
  minimizeToTray: true,
  showRecordingIndicator: true,
  confirmBeforeDelete: true,
  shortcuts: {
    toggleRecording: 'CommandOrControl+Shift+R',
    pauseResume: 'CommandOrControl+Shift+P',
    openMScreen: 'CommandOrControl+Shift+M'
  }
}

const CAPTURE_MODES: CaptureMode[] = ['screen', 'window', 'region']
const QUALITIES: Quality[] = ['good', 'better', 'best']
const RESOLUTIONS: ResolutionPreset[] = ['source', '720p', '1080p', '1440p']
const ACCELERATOR_PATTERN = /^([A-Za-z0-9]+(?:\+|[\+\-])?[A-Za-z0-9]+)$/

function settingsPath(): string {
  return join(app.getPath('userData'), SETTINGS_FILE)
}

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function sanitizeSettings(input: unknown): AppSettings {
  const defaults = DEFAULT_SETTINGS
  const raw = isPlainObject(input) ? input : {}

  const shortcuts = isPlainObject(raw.shortcuts) ? raw.shortcuts : {}

  return {
    outputFormat: raw.outputFormat === 'webm' ? 'webm' : 'mp4',
    frameRate: raw.frameRate === 60 ? 60 : 30,
    quality: QUALITIES.includes(raw.quality as Quality) ? (raw.quality as Quality) : defaults.quality,
    resolution: RESOLUTIONS.includes(raw.resolution as ResolutionPreset)
      ? (raw.resolution as ResolutionPreset)
      : defaults.resolution,
    outputDirectory: typeof raw.outputDirectory === 'string' ? raw.outputDirectory : defaults.outputDirectory,
    defaultCaptureMode: CAPTURE_MODES.includes(raw.defaultCaptureMode as CaptureMode)
      ? (raw.defaultCaptureMode as CaptureMode)
      : defaults.defaultCaptureMode,
    microphoneDeviceId:
      typeof raw.microphoneDeviceId === 'string' && raw.microphoneDeviceId.length > 0
        ? raw.microphoneDeviceId
        : null,
    systemAudioEnabled:
      typeof raw.systemAudioEnabled === 'boolean' ? raw.systemAudioEnabled : defaults.systemAudioEnabled,
    audioQuality: raw.audioQuality === 'medium' ? 'medium' : 'high',
    appearance:
      raw.appearance === 'light' || raw.appearance === 'system' ? raw.appearance : 'dark',
    startWithSystem: typeof raw.startWithSystem === 'boolean' ? raw.startWithSystem : defaults.startWithSystem,
    minimizeToTray: typeof raw.minimizeToTray === 'boolean' ? raw.minimizeToTray : defaults.minimizeToTray,
    showRecordingIndicator:
      typeof raw.showRecordingIndicator === 'boolean' ? raw.showRecordingIndicator : defaults.showRecordingIndicator,
    confirmBeforeDelete:
      typeof raw.confirmBeforeDelete === 'boolean' ? raw.confirmBeforeDelete : defaults.confirmBeforeDelete,
    shortcuts: {
      toggleRecording: validAccelerator(shortcuts.toggleRecording, defaults.shortcuts.toggleRecording),
      pauseResume: validAccelerator(shortcuts.pauseResume, defaults.shortcuts.pauseResume),
      openMScreen: validAccelerator(shortcuts.openMScreen, defaults.shortcuts.openMScreen)
    }
  }
}

function validAccelerator(value: unknown, fallback: string): string {
  return typeof value === 'string' && value.trim().length > 0 && ACCELERATOR_PATTERN.test(value.trim())
    ? value.trim()
    : fallback
}

let cachedSettings: AppSettings | null = null

export async function loadSettings(): Promise<AppSettings> {
  let settings: AppSettings
  try {
    const raw = await fs.readFile(settingsPath(), 'utf8')
    settings = sanitizeSettings(JSON.parse(raw))
  } catch {
    settings = { ...DEFAULT_SETTINGS, shortcuts: { ...DEFAULT_SETTINGS.shortcuts } }
  }
  cachedSettings = settings
  return settings
}

export function getCachedSettings(): AppSettings {
  if (cachedSettings) return cachedSettings
  return { ...DEFAULT_SETTINGS, shortcuts: { ...DEFAULT_SETTINGS.shortcuts } }
}

export async function saveSettings(settings: AppSettings): Promise<void> {
  await fs.writeFile(settingsPath(), JSON.stringify(settings, null, 2), 'utf8')
  applySettingsSideEffects(settings)
}

export async function updateSettings(patch: Partial<AppSettings>): Promise<AppSettings> {
  const current = await loadSettings()
  const merged: AppSettings = {
    ...current,
    ...patch,
    shortcuts: { ...current.shortcuts, ...(patch.shortcuts ?? {}) }
  }
  const sanitized = sanitizeSettings(merged)
  await saveSettings(sanitized)
  return sanitized
}

export function applySettingsSideEffects(settings: AppSettings): void {
  try {
    app.setLoginItemSettings({ openAtLogin: settings.startWithSystem })
  } catch {
    // Some platforms reject login-item changes at runtime; ignore.
  }
}

export function resolveOutputDirectory(settings: AppSettings): string {
  return settings.outputDirectory.trim().length > 0 ? settings.outputDirectory : app.getPath('userData')
}
