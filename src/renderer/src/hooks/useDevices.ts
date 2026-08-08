import { useCallback, useEffect, useState } from 'react'
import type { CaptureSource } from '@shared/types'

export function useSources(): { sources: CaptureSource[]; loading: boolean; refresh: () => void } {
  const [sources, setSources] = useState<CaptureSource[]>([])
  const [loading, setLoading] = useState(true)

  const refresh = useCallback(() => {
    setLoading(true)
    void window.mscreen.capture
      .getSources()
      .then(setSources)
      .catch(() => setSources([]))
      .finally(() => setLoading(false))
  }, [])

  useEffect(() => {
    refresh()
  }, [refresh])

  return { sources, loading, refresh }
}

export function useMicrophones(): { devices: MediaDeviceInfo[]; loading: boolean; refresh: () => void } {
  const [devices, setDevices] = useState<MediaDeviceInfo[]>([])
  const [loading, setLoading] = useState(true)

  const refresh = useCallback(() => {
    setLoading(true)
    void navigator.mediaDevices
      .enumerateDevices()
      .then((all) => all.filter((device) => device.kind === 'audioinput'))
      .then(setDevices)
      .catch(() => setDevices([]))
      .finally(() => setLoading(false))
  }, [])

  useEffect(() => {
    refresh()
  }, [refresh])

  return { devices, loading, refresh }
}
