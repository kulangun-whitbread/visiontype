import { useEffect, useRef, type KeyboardEvent } from 'react'
import { Check, ChevronDown, Settings } from 'lucide-react'
import type { AppState } from '../data'
import { portfolioOf, teams, who, type Persona } from '../flow'
import { cx } from './ui'
import { useMenu } from './useMenu'

const roleLabel = (team: AppState['team'], role: string) => (team === 'london' ? role.replace(/ (\w)/, (_, c) => ` ${c.toUpperCase()}`) : role)
const avatarTone = (p: Persona) => (p === 'pm' ? 'bg-ink text-white dark:bg-white dark:text-on-white' : 'bg-violet-700 text-white dark:bg-violet-500')

/** Prototype persona switcher. Shows who is being viewed; the "Demo" tag marks it as scaffolding. */
export default function UserMenu({ st, onSwitch, onSettings }: { st: AppState; onSwitch: (p: Persona) => void; onSettings: () => void }) {
  const me = who(st)
  const { open, setOpen, wrap, trigger, close } = useMenu()
  const list = useRef<HTMLDivElement>(null)
  const items = () => [...(list.current?.querySelectorAll<HTMLElement>('[role^="menuitem"]') ?? [])]

  // Move focus into the menu on open, onto the active persona.
  useEffect(() => {
    if (!open) return
    const els = items()
    ;(els.find((e) => e.getAttribute('aria-checked') === 'true') ?? els[0])?.focus()
  }, [open])

  const onKey = (e: KeyboardEvent) => {
    if (!open || (e.key !== 'ArrowDown' && e.key !== 'ArrowUp')) return
    e.preventDefault()
    const els = items()
    const i = els.indexOf(document.activeElement as HTMLElement)
    els[(i + (e.key === 'ArrowDown' ? 1 : -1) + els.length) % els.length]?.focus()
  }

  return (
    <div ref={wrap} className="relative" onKeyDown={onKey}>
      <button ref={trigger} type="button" aria-haspopup="menu" aria-expanded={open} aria-label={`Viewing as ${me.name}, ${roleLabel(st.team, me.role)}. Switch persona`} onClick={() => setOpen(!open)} className="flex h-12 cursor-pointer items-center gap-2.5 rounded-xl border border-brand-200 bg-brand-50/70 py-1 pr-2.5 pl-1.5 hover:bg-brand-50">
        <span className={cx('flex size-9 items-center justify-center rounded-full text-[13px] font-semibold', avatarTone(st.persona))}>{me.initials}</span>
        <span className="hidden text-left leading-tight min-[1100px]:block"><span className="block text-[13px] font-semibold text-gray-900">{me.name}</span><span className="block text-[11px] text-gray-500">{roleLabel(st.team, me.role)}</span></span>
        <ChevronDown className="size-3.5 text-gray-400" />
      </button>
      {open && (
        <div ref={list} role="menu" aria-label="View as" className="absolute top-full right-0 z-50 mt-1 w-[320px] rounded-xl border border-gray-200 bg-surface p-1.5 shadow-lg">
          <div className="flex items-center justify-between px-2.5 py-1.5">
            <span className="text-[11px] font-semibold tracking-[0.06em] text-gray-500 uppercase">View as</span>
            <span className="rounded border border-gray-300 px-1.5 py-px text-[10px] font-medium text-gray-500">Demo</span>
          </div>
          {(['pm', 'cl'] as Persona[]).map((p) => {
            const t = teams[st.team][p]
            const on = st.persona === p
            return (
              <button key={p} type="button" role="menuitemradio" aria-checked={on} onClick={() => { onSwitch(p); close() }} className={cx('flex h-14 w-full cursor-pointer items-center gap-2.5 rounded-lg px-2.5 text-left hover:bg-gray-50', on && 'bg-brand-50 hover:bg-brand-50')}>
                <span className={cx('flex size-8 flex-none items-center justify-center rounded-full text-[11px] font-semibold', avatarTone(p))}>{t.initials}</span>
                <span className="min-w-0 flex-1 leading-tight"><span className="block truncate text-[13px] font-medium text-gray-900">{t.name}</span><span className="block truncate text-[11px] whitespace-nowrap text-gray-500">{roleLabel(st.team, t.role)} · {portfolioOf(teams[st.team].portfolio).label}</span></span>
                {on && <Check className="size-4 flex-none text-brand-600" aria-hidden />}
              </button>
            )
          })}
          <div className="my-1 border-t border-gray-100" />
          <button type="button" role="menuitem" onClick={() => { onSettings(); close(false) }} className="flex h-10 w-full cursor-pointer items-center gap-2.5 rounded-lg px-2.5 text-[13px] text-gray-700 hover:bg-gray-50"><Settings className="size-4 text-gray-400" />Settings and notifications</button>
        </div>
      )}
    </div>
  )
}
