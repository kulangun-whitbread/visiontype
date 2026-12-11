import { useState } from 'react'
import { CircleAlert, CircleCheck, CircleX } from 'lucide-react'
import { scenarios, summarise, activeScenario, type SourceHealth } from '../dataStatus'
import { useMenu } from './useMenu'
import { Toggle, cx } from './ui'

const tone: Record<SourceHealth, { dot: string; text: string; label: string; Icon: typeof CircleCheck }> = {
  healthy: { dot: 'bg-emerald-500', text: 'text-emerald-700', label: 'Healthy', Icon: CircleCheck },
  delayed: { dot: 'bg-amber-500', text: 'text-amber-700', label: 'Delayed', Icon: CircleAlert },
  failed: { dot: 'bg-red-500', text: 'text-red-600', label: 'Failed', Icon: CircleX },
}

/** Compact data-health chip. Quiet when healthy; a neutral pill with an amber dot when something is wrong. */
export default function DataStatus() {
  const [scenario, setScenario] = useState(activeScenario)
  const status = scenarios[scenario]
  const s = summarise(status)
  const { open, setOpen, wrap, trigger } = useMenu()
  return (
    <div ref={wrap} className="relative">
      <button ref={trigger} type="button" aria-haspopup="dialog" aria-expanded={open} aria-label={`Data status: ${s.text}. Show data sources`} onClick={() => setOpen(!open)} className={cx('flex h-10 cursor-pointer items-center gap-2 rounded-full px-3 text-[13px] whitespace-nowrap hover:bg-gray-50', s.ok ? 'text-gray-500' : 'bg-gray-100 text-gray-700 hover:bg-gray-100')}>
        <span className={cx('size-2 flex-none rounded-full', s.ok ? 'bg-emerald-500' : 'bg-amber-500')} />
        <span className="hidden md:inline">{s.text}</span>
      </button>
      {open && (
        <div role="dialog" aria-label="Data sources" className="absolute top-full right-0 z-50 mt-1 w-80 rounded-xl border border-gray-200 bg-surface p-1.5 shadow-lg">
          <div className="px-2.5 py-1.5 text-[11px] font-semibold tracking-[0.06em] text-gray-500 uppercase">Data sources</div>
          <ul>
            {status.sources.map((x) => {
              const t = tone[x.status]
              return (
                <li key={x.name} className="flex items-center gap-2.5 rounded-lg px-2.5 py-2 text-[13px]">
                  <t.Icon className={cx('size-4 flex-none', t.text)} aria-hidden />
                  <span className="min-w-0 flex-1 truncate font-medium text-gray-900">{x.name}</span>
                  <span className={cx('text-xs font-medium', t.text)}>{t.label}</span>
                  <span className="w-20 text-right text-xs text-gray-500 tabular">{x.updated}</span>
                </li>
              )
            })}
          </ul>
          <div className="mt-1 flex items-center justify-between gap-3 border-t border-gray-100 px-2.5 pt-2.5 pb-1.5 text-xs text-gray-500">
            <span className="flex items-center gap-2">Simulate delayed feeds<span className="rounded border border-gray-300 px-1.5 py-px text-[10px] font-medium text-gray-500">Demo</span></span>
            <Toggle label="Simulate delayed feeds" on={scenario === 'delayed'} onClick={() => setScenario(scenario === 'delayed' ? 'healthy' : 'delayed')} />
          </div>
        </div>
      )}
    </div>
  )
}
