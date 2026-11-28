import { useEffect, useState, type ReactNode } from 'react'
import { STORAGE_KEYS } from '@/constants/storageKeys'
import { pickTheme, ThemeContext, type Theme } from '@/lib/theme'

type ThemeProviderProps = Readonly<{ children: ReactNode }>

export function ThemeProvider({ children }: ThemeProviderProps) {
  const [theme, setTheme] = useState<Theme>(() =>
    pickTheme(localStorage.getItem(STORAGE_KEYS.theme), window.matchMedia('(prefers-color-scheme: dark)').matches),
  )

  useEffect(() => {
    // The dark colours in src/index.css switch on with a "dark" class on <html>.
    document.documentElement.classList.toggle('dark', theme === 'dark')
  }, [theme])

  const toggleTheme = () => {
    const next = theme === 'light' ? 'dark' : 'light'
    localStorage.setItem(STORAGE_KEYS.theme, next)
    setTheme(next)
  }

  return <ThemeContext value={{ theme, toggleTheme }}>{children}</ThemeContext>
}
