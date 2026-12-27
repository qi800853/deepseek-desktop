import * as React from 'react'
import type { ResolvedTheme, ThemePreference } from '@shared/constants'

function resolve(theme: ThemePreference): ResolvedTheme {
  if (theme !== 'system') {
    return theme
  }
  return window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light'
}

export function useResolvedTheme(theme: ThemePreference): ResolvedTheme {
  const [resolved, setResolved] = React.useState<ResolvedTheme>(() => resolve(theme))

  React.useEffect(() => {
    const update = () => setResolved(resolve(theme))
    update()
    if (theme !== 'system') {
      return
    }
    const media = window.matchMedia('(prefers-color-scheme: dark)')
    media.addEventListener('change', update)
    return () => media.removeEventListener('change', update)
  }, [theme])

  React.useEffect(() => {
    const root = document.documentElement
    root.classList.toggle('dark', resolved === 'dark')
    root.dataset.theme = resolved
    void window.deepseekDesktop?.setResolvedTheme(resolved)
  }, [resolved])

  return resolved
}
