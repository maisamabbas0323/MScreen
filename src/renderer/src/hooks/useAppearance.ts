import { useEffect } from 'react'
import { useSettings } from '../stores/settings'

function resolveTheme(appearance: 'dark' | 'light' | 'system'): 'dark' | 'light' {
  if (appearance === 'system') {
    return window.matchMedia('(prefers-color-scheme: light)').matches ? 'light' : 'dark'
  }
  return appearance
}

export function useAppearance(): void {
  const settings = useSettings((state) => state.settings)

  useEffect(() => {
    const apply = (): void => {
      const theme = resolveTheme(settings?.appearance ?? 'dark')
      document.documentElement.dataset.theme = theme
    }

    apply()
    if (settings?.appearance === 'system') {
      const media = window.matchMedia('(prefers-color-scheme: light)')
      media.addEventListener('change', apply)
      return () => media.removeEventListener('change', apply)
    }
  }, [settings?.appearance, settings])
}
