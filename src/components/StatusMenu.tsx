import { Fragment, useEffect, useRef, useState, type KeyboardEvent as ReactKeyboardEvent, type ReactNode } from 'react'
import { Check, ChevronDown } from 'lucide-react'
import { cx } from './ui'

export default function StatusMenu<K extends string>({ value, options, onChange, urgentKey, emphasise, aside }: { value: K; options: { k: K; l: string; n: number; g?: string }[]; onChange: (k: K) => void; urgentKey?: K; emphasise?: boolean; aside?: ReactNode }) {
  const [open, setOpen] = useState(false)
  const [hi, setHi] = useState(0)
  const ref = useRef<HTMLDivElement>(null)
  // Options with nothing in them sink to the bottom and are greyed out.
  // Groups (e.g. Open, Closed) keep their order; within a group, empty options sink.
  const groupOrder = [...new Set(options.map((o) => o.g ?? ''))]
  const sorted = [...options].sort((a, b) => groupOrder.indexOf(a.g ?? '') - groupOrder.indexOf(b.g ?? '') || (a.n === 0 ? 1 : 0) - (b.n === 0 ? 1 : 0))
  const cur = options.find((o) => o.k === value) ?? options[0]
  const active = emphasise || value !== options[0].k
  useEffect(() => {
    if (!open) return
    const off = (e: MouseEvent) => { if (!ref.current?.contains(e.target as Node)) setOpen(false) }
    document.addEventListener('mousedown', off)
    return () => document.removeEventListener('mousedown', off)
  }, [open])
  const pick = (k: K) => { onChange(k); setOpen(false) }
  const onKey = (e: ReactKeyboardEvent) => {
    if (!open && (e.key === 'ArrowDown' || e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); setHi(Math.max(0, sorted.findIndex((o) => o.k === value))); setOpen(true); return }
    if (!open) return
    if (e.key === 'Escape') setOpen(false)
    else if (e.key === 'ArrowDown') { e.preventDefault(); setHi((hi + 1) % sorted.length) }
    else if (e.key === 'ArrowUp') { e.preventDefault(); setHi((hi - 1 + sorted.length) % sorted.length) }
    else if (e.key === 'Enter') { e.preventDefault(); if (sorted[hi].n > 0 || sorted[hi].k === options[0].k) pick(sorted[hi].k) }
  }
  return (
    <div ref={ref} className="relative flex w-full flex-col items-start gap-1.5" onKeyDown={onKey}>
      <span className="flex w-full items-center justify-between gap-3">
        <span id="status-label" className="eyebrow">Status</span>
        {aside}
      </span>
      <button aria-labelledby="status-label" aria-haspopup="listbox" aria-expanded={open} onClick={() => { setHi(Math.max(0, sorted.findIndex((o) => o.k === value))); setOpen(!open) }} className={cx('inline-flex h-9 w-full cursor-pointer items-center gap-2 rounded-lg border px-2.5 text-[13px] font-medium', active ? 'border-brand-300 bg-brand-50 text-brand-700' : 'border-gray-200 bg-surface text-gray-700 hover:border-gray-300')}>
        <span className="text-left">{cur.l}</span><span className={cx('rounded px-1.5 text-xs font-semibold', value === urgentKey && cur.n > 0 ? 'bg-red-600 text-white' : 'bg-gray-100 text-gray-700')}>{cur.n}</span><ChevronDown className="ml-auto size-3.5" />
      </button>
      {open && (
        <ul role="listbox" aria-label="Status" className="absolute top-full left-0 z-30 mt-1 w-full min-w-56 rounded-xl border border-gray-200 bg-surface p-1 shadow-lg">
          {sorted.map((o, i) => {
            const off = o.n === 0 && o.k !== options[0].k
            const head = o.g && o.g !== sorted[i - 1]?.g
            return (
              <Fragment key={o.k}>
              {head && <li role="presentation" className={cx('px-2.5 pt-2 pb-1 text-xs font-medium text-gray-500', i > 0 && 'mt-1 border-t border-gray-100 pt-3')}>{o.g}</li>}
              <li role="option" aria-selected={o.k === value} aria-disabled={off} onMouseEnter={() => setHi(i)} onClick={() => !off && pick(o.k)} className={cx('flex items-center gap-2 rounded-lg px-2.5 py-1.5 text-[13px]', off ? 'cursor-not-allowed text-gray-400' : 'cursor-pointer text-gray-800', i === hi && !off && 'bg-gray-50')}>
                <span className="flex size-4 items-center justify-center">{o.k === value && <Check className="size-4 text-brand-600" />}</span>
                <span className={cx('flex-1', o.k === value && 'font-semibold')}>{o.l}</span>
                <span className={cx('tabular rounded px-1.5 text-xs', o.k === urgentKey && o.n > 0 ? 'bg-red-600 font-semibold text-white' : '')}>{o.n}</span>
              </li>
              </Fragment>
            )
          })}
        </ul>
      )}
    </div>
  )
}
