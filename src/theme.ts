import { useCallback, useEffect, useState } from 'react'

export type Theme = 'light' | 'dark'
const KEY = 'theme'

const osTheme = (): Theme => (window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light')
const stored = (): Theme | null => {
  try { const v = localStorage.getItem(KEY); return v === 'light' || v === 'dark' ? v : null } catch { return null }
}

/** Applies the theme to <html>. The inline script in index.html does the same before first paint. */
export const applyTheme = (t: Theme) => {
  document.documentElement.classList.toggle('dark', t === 'dark')
  document.documentElement.style.colorScheme = t
}

/** Defaults to the OS preference, remembers an explicit choice, and follows the OS until one is made. */
export function useTheme(): [Theme, (t: Theme) => void] {
  const [theme, setTheme] = useState<Theme>(() => stored() ?? osTheme())
  useEffect(() => applyTheme(theme), [theme])
  useEffect(() => {
    const mq = window.matchMedia('(prefers-color-scheme: dark)')
    const on = () => { if (!stored()) setTheme(osTheme()) }
    mq.addEventListener('change', on)
    return () => mq.removeEventListener('change', on)
  }, [])
  const choose = useCallback((t: Theme) => {
    try { localStorage.setItem(KEY, t) } catch { /* private mode: still works for this session */ }
    setTheme(t)
  }, [])
  return [theme, choose]
}
