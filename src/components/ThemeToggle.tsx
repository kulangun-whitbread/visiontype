import { Moon, Sun } from 'lucide-react'
import { cx } from './ui'
import type { Theme } from '../theme'

/** Segmented sun / moon pill. The active mode gets a tinted background; the other icon is muted. */
export default function ThemeToggle({ theme, onChange }: { theme: Theme; onChange: (t: Theme) => void }) {
  const seg = (t: Theme, label: string, Icon: typeof Sun) => (
    <button key={t} type="button" role="radio" aria-checked={theme === t} aria-label={label} title={label} onClick={() => onChange(t)} className={cx('flex size-8 cursor-pointer items-center justify-center rounded-full transition-colors', theme === t ? 'bg-brand-100 text-brand-700' : 'text-gray-400 hover:text-gray-600')}>
      <Icon className="size-4" />
    </button>
  )
  return (
    <div role="radiogroup" aria-label="Colour theme" className="flex h-10 items-center gap-0.5 rounded-full border border-brand-200 bg-brand-50/60 p-1">
      {seg('light', 'Light mode', Sun)}
      {seg('dark', 'Dark mode', Moon)}
    </div>
  )
}
