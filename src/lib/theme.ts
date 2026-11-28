import { createContext, useContext } from 'react'

export type Theme = 'light' | 'dark'

type ThemeContextValue = Readonly<{ theme: Theme; toggleTheme: () => void }>

export const ThemeContext = createContext<ThemeContextValue | null>(null)

export function useTheme() {
  const context = useContext(ThemeContext)
  if (!context) throw new Error('useTheme() must be used inside <ThemeProvider>')
  return context
}

// localStorage may hold anything (an old value, a typo), so only a real theme counts.
export function pickTheme(saved: string | null, systemIsDark: boolean): Theme {
  if (saved === 'light' || saved === 'dark') return saved
  return systemIsDark ? 'dark' : 'light'
}
