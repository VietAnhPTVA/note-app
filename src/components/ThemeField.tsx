import { Monitor, Moon, Sun } from 'lucide-react'
import { useState } from 'react'
import { readTheme, saveTheme, type Theme } from '../lib/theme'
import { SegmentedField } from './SegmentedField'

const THEMES = [
  { value: 'light' as const, label: 'Sáng', icon: Sun },
  { value: 'dark' as const, label: 'Tối', icon: Moon },
  { value: 'system' as const, label: 'Theo máy', icon: Monitor },
]

export function ThemeField() {
  const [theme, setTheme] = useState<Theme>(readTheme)

  return (
    <SegmentedField
      label="Giao diện"
      value={theme}
      options={THEMES}
      onChange={(next) => {
        setTheme(next)
        saveTheme(next)
      }}
    />
  )
}
