import type { ButtonHTMLAttributes, ReactNode } from 'react'
import { Sparkles } from 'lucide-react'
import type { Baseline, Variant } from '../data'

const cx = (...c: (string | false | null | undefined)[]) => c.filter(Boolean).join(' ')
export { cx }

type BtnVariant = 'primary' | 'outline' | 'ghost' | 'ai'
export function Button({
  variant = 'primary',
  size = 'md',
  icon,
  iconRight,
  className,
  children,
  ...rest
}: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: BtnVariant; size?: 'sm' | 'md'; icon?: ReactNode; iconRight?: ReactNode }) {
  const v = {
    primary: 'bg-brand-600 text-white hover:bg-brand-700 dark:hover:bg-brand-500 shadow-xs',
    outline: 'bg-surface text-gray-800 border border-gray-200 hover:bg-gray-50 shadow-xs',
    ghost: 'text-gray-700 hover:bg-gray-100',
    ai: 'bg-brand-50 text-brand-700 border border-brand-200 hover:bg-brand-100',
  }[variant]
  const s = size === 'sm' ? 'h-8 px-3 text-[13px]' : 'h-10 px-4 text-sm'
  return (
    <button
      {...rest}
      className={cx(
        'inline-flex items-center justify-center gap-2 rounded-lg font-medium whitespace-nowrap transition-colors cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed disabled:pointer-events-none [&_svg]:size-4',
        v,
        s,
        className,
      )}
    >
      {icon}
      {children}
      {iconRight}
    </button>
  )
}

const badgeTone: Record<Variant, string> = {
  success: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  warning: 'bg-amber-50 text-amber-700 border-amber-200',
  destructive: 'bg-red-50 text-red-700 border-red-200',
  info: 'bg-sky-50 text-sky-700 border-sky-200',
  brand: 'bg-brand-50 text-brand-700 border-brand-200',
  neutral: 'bg-surface text-gray-700 border-gray-200',
}
export function Badge({ variant = 'neutral', dot, children }: { variant?: Variant; dot?: boolean; children: ReactNode }) {
  return (
    <span className={cx('inline-flex h-6 items-center gap-1.5 rounded-md border px-2 text-xs font-medium whitespace-nowrap', badgeTone[variant])}>
      {dot && <span className="size-1.5 rounded-full bg-current" />}
      {children}
    </span>
  )
}

export function Card({ className, children }: { className?: string; children: ReactNode }) {
  return <div className={cx('rounded-xl border border-gray-200 bg-surface', className)}>{children}</div>
}

/** Agent / AI surface: blue-tinted panel with a sparkle tile, as in the reference. */
export function AgentCard({ title, children, className }: { title?: ReactNode; children: ReactNode; className?: string }) {
  return (
    <div className={cx('flex gap-4', className)}>
      <span className="flex size-10 flex-none items-center justify-center rounded-lg bg-brand-50 text-brand-600">
        <Sparkles className="size-5" />
      </span>
      <div className="min-w-0 flex-1 rounded-xl border border-brand-200 bg-brand-50/70 p-5">
        {title && <div className="mb-1.5 text-[15px] font-semibold text-brand-800">{title}</div>}
        {children}
      </div>
    </div>
  )
}

export function Pill({ on, onClick, children }: { on: boolean; onClick?: () => void; children: ReactNode }) {
  return (
    <button
      onClick={onClick}
      className={cx(
        'inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-lg border px-3 text-[13px] font-medium transition-colors',
        on ? 'border-brand-300 bg-brand-50 text-brand-700' : 'border-gray-200 bg-surface text-gray-600 hover:border-gray-300 hover:text-gray-900',
      )}
    >
      {children}
    </button>
  )
}

/** Joined segments, the same control as Price bands / Discount model. */
export function Segmented<T extends string>({ items, value, onChange, label }: { items: [T, string][]; value: T; onChange: (v: T) => void; label: string }) {
  return (
    <div role="group" aria-label={label} className="flex h-8 w-fit flex-none items-center rounded-lg border border-gray-200 bg-surface p-0.5">
      {items.map(([k, l]) => (
        <button key={k} type="button" aria-pressed={value === k} onClick={() => onChange(k)} className={cx('flex h-full cursor-pointer items-center rounded-md px-3 text-[13px] font-medium whitespace-nowrap transition-colors', value === k ? 'bg-brand-50 text-brand-700' : 'text-gray-500 hover:text-gray-900')}>{l}</button>
      ))}
    </div>
  )
}

/** Last year or forecast. Neither side is an off state. */
export function BaselineControl({ value, onChange }: { value: Baseline; onChange: (v: Baseline) => void }) {
  return <Segmented label="Compare with" items={[['ly', 'Last year'], ['fcst', 'Forecast']]} value={value === 'fcst' ? 'fcst' : 'ly'} onChange={onChange} />
}

export function Tabs<T extends string>({ items, value, onChange }: { items: [T, string][]; value: T; onChange: (v: T) => void }) {
  return (
    <div className="flex gap-6 overflow-x-auto border-b border-gray-200">
      {items.map(([k, l]) => (
        <button
          key={k}
          onClick={() => onChange(k)}
          className={cx(
            '-mb-px cursor-pointer border-b-2 pb-2.5 pt-1 text-sm font-medium whitespace-nowrap transition-colors',
            value === k ? 'border-brand-600 text-brand-700' : 'border-transparent text-gray-500 hover:text-gray-900',
          )}
        >
          {l}
        </button>
      ))}
    </div>
  )
}

/** Grid-based table. `cols` is a CSS grid-template-columns value shared by head and rows. */
export function Table({ cols, head, minWidth = 720, children }: { cols: string; head: ReactNode[]; minWidth?: number; children: ReactNode }) {
  return (
    <Card className="overflow-hidden">
      <div className="overflow-x-auto">
        <div style={{ minWidth }}>
          <div className="grid gap-3 border-b border-gray-200 bg-gray-50/80 px-4 py-2.5 eyebrow" style={{ gridTemplateColumns: cols }}>
            {head.map((h, i) => (
              <span key={i}>{h}</span>
            ))}
          </div>
          <div className="divide-y divide-gray-100">{children}</div>
        </div>
      </div>
    </Card>
  )
}

export function Row({ cols, onClick, active, className, children }: { cols: string; onClick?: () => void; active?: boolean; className?: string; children: ReactNode }) {
  return (
    <div
      onClick={onClick}
      className={cx(
        'grid items-center gap-3 px-4 py-3 tabular',
        onClick && 'cursor-pointer hover:bg-gray-50',
        active && 'bg-brand-50/60 hover:bg-brand-50/60 shadow-[inset_3px_0_0_var(--color-brand-600)]',
        className,
      )}
      style={{ gridTemplateColumns: cols }}
    >
      {children}
    </div>
  )
}

export function Sub({ children }: { children: ReactNode }) {
  return <div className="text-xs text-gray-500">{children}</div>
}

export function Bar({ pct, tone = 'bg-brand-500', h = 'h-1.5' }: { pct: number; tone?: string; h?: string }) {
  return (
    <span className={cx('block w-full overflow-hidden rounded-full bg-gray-100', h)}>
      <span className={cx('block h-full rounded-full', tone)} style={{ width: `${Math.max(0, Math.min(100, pct))}%` }} />
    </span>
  )
}

export function Segments({ conf, tone, big }: { conf: number; tone: string; big?: boolean }) {
  return (
    <div className={cx('flex', big ? 'gap-1' : 'gap-0.5')}>
      {Array.from({ length: 10 }, (_, i) => (
        <span key={i} className={cx('rounded-[2px]', big ? 'h-2.5 flex-1' : 'size-2', i < Math.round(conf / 10) ? tone : 'bg-gray-200')} />
      ))}
    </div>
  )
}

export function Field({ label, children }: { label: string; children: ReactNode }) {
  return (
    <label className="flex flex-col gap-1.5">
      <span className="text-[13px] font-medium text-gray-700">{label}</span>
      {children}
    </label>
  )
}

export const inputCls = 'h-10 rounded-lg border border-gray-200 bg-surface px-3 text-sm text-gray-900 placeholder:text-gray-400 shadow-xs'

export function Toggle({ on, onClick, label }: { on: boolean; onClick: () => void; label?: string }) {
  return (
    <button
      role="switch"
      aria-checked={on}
      aria-label={label}
      onClick={onClick}
      className={cx('relative h-5 w-9 flex-none cursor-pointer rounded-full transition-colors', on ? 'bg-brand-600' : 'bg-gray-200')}
    >
      <span className={cx('absolute top-0.5 size-4 rounded-full bg-white shadow-sm transition-all', on ? 'left-[18px]' : 'left-0.5')} />
    </button>
  )
}
