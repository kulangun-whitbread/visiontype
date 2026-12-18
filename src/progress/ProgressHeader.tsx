import { useEffect, useId, useRef, useState } from 'react'
import { AlarmClock, Check, ChevronDown, Clock, Download, Radio, TriangleAlert, Undo2, X } from 'lucide-react'
import { awaitingText, type LogicChange, type Persona, type Thresholds } from '../flow'
import { Button, cx } from '../components/ui'
import { changeFromLogic } from './fromLogic.ts'
import { nextTracking, selectHeader, type HeaderModel, type PillVariant, type ProgressStatus, type StepVisual } from './header.ts'
import { useToday } from './clock.ts'

const chipClass: Record<ProgressStatus, string> = {
  awaiting_approval: 'border-[#F2D58A] bg-[#FDF3D7] text-[#9A5300]',
  being_processed: 'border-[#B9C8F2] bg-[#E8EEFC] text-[#2F4FC4]',
  live: 'border-[#9FE1CB] bg-[#E1F5EE] text-[#0F6E56]',
  ended: 'border-[#D5D8DE] bg-[#EDF0F4] text-[#5B6270]',
  rejected: 'border-[#C9CDD4] bg-[#F3F4F6] text-[#374151]',
}

const barClass: Record<StepVisual, string> = {
  done: 'bg-[#3F5FD8]',
  current: 'bg-[#F2B01E]',
  upcoming: 'bg-[#E3E6EB]',
  skipped: 'bg-[#E3E6EB]',
  rejected: 'bg-[#E3E6EB]',
}

const pillClass: Record<PillVariant, string> = {
  neutral: 'border border-[#E3E6EB] bg-[#F1F3F6] text-[#374151]',
  soft: 'bg-[#FDF3D7] text-[#9A5300]',
  urgent: 'bg-[#E8A317] text-[#2B1A00]',
  overdue: 'bg-[#FDECEF] text-[#B3122F]',
}

const stateWord: Record<StepVisual, string> = {
  done: 'completed',
  current: 'current',
  upcoming: 'upcoming',
  skipped: 'skipped',
  rejected: 'rejected',
}

function PillIcon({ icon }: { icon: NonNullable<HeaderModel['pill']>['icon'] }) {
  const className = 'size-3.5 flex-none'
  if (icon === 'alarm') return <AlarmClock className={className} aria-hidden />
  if (icon === 'warning') return <TriangleAlert className={className} aria-hidden />
  return <Clock className={className} aria-hidden />
}

export function HeaderSkeleton() {
  return (
    <div aria-busy="true" aria-label="Loading change" className="animate-pulse">
      <div className="h-6 w-48 rounded-md bg-gray-100" />
      <div className="mt-4 h-7 w-3/4 rounded-md bg-gray-100" />
      <div className="mt-3 h-5 w-2/3 rounded-md bg-gray-100" />
      <div className="mt-[22px] grid grid-cols-2 gap-3 min-[820px]:grid-cols-5">
        {Array.from({ length: 5 }, (_, i) => <div key={i} className="h-[9px] rounded-[5px] bg-gray-100" />)}
      </div>
    </div>
  )
}

export default function ProgressHeader({
  change,
  thresholds,
  persona,
  tracked,
  onTracked,
  onExport,
  onWithdraw,
  load,
}: {
  change: LogicChange
  thresholds: Thresholds
  persona: Persona
  tracked: boolean
  onTracked: (tracking: boolean) => void
  onExport: () => void
  onWithdraw?: () => void
  /** When set, the header waits on this load and shows a skeleton, then the result or Retry. */
  load?: { kind: 'loading' | 'empty' | 'error' | 'data'; onRetry?: () => void }
}) {
  const today = useToday()
  const model = changeFromLogic(change, thresholds, tracked)
  const view = selectHeader(model, today)
  const [pressed, setPressed] = useState(tracked)
  const [trackError, setTrackError] = useState('')
  const [menu, setMenu] = useState(false)
  const menuRef = useRef<HTMLDivElement>(null)
  const menuId = useId()

  useEffect(() => setPressed(tracked), [tracked])
  useEffect(() => {
    if (!menu) return
    const close = (e: MouseEvent) => {
      if (!menuRef.current?.contains(e.target as Node)) setMenu(false)
    }
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') setMenu(false) }
    document.addEventListener('mousedown', close)
    document.addEventListener('keydown', onKey)
    return () => {
      document.removeEventListener('mousedown', close)
      document.removeEventListener('keydown', onKey)
    }
  }, [menu])

  if (load?.kind === 'loading') return <HeaderSkeleton />
  if (load?.kind === 'empty') return <p className="text-sm text-gray-500">This change is no longer in the list.</p>
  if (load?.kind === 'error') {
    return (
      <div className="flex flex-wrap items-center gap-3 text-sm text-gray-700">
        <span>This change could not be loaded.</span>
        <Button size="sm" variant="outline" onClick={load.onRetry}>Retry</Button>
      </div>
    )
  }

  const chipLabel = change.status === 'returned' ? 'Returned' : view.status === 'awaiting_approval' ? (awaitingText(change.status, persona) ?? view.chip.label) : view.chip.label
  const toggle = () => {
    const result = nextTracking(pressed, true)
    setPressed(result.tracking)
    setTrackError('')
    try {
      onTracked(result.tracking)
    } catch {
      const rolled = nextTracking(pressed, false)
      setPressed(rolled.tracking)
      setTrackError(rolled.error)
    }
  }

  return (
    <div>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex min-w-0 flex-wrap items-center gap-x-2 gap-y-1 text-[14px]">
          <span className={cx('inline-flex h-6 items-center gap-1.5 rounded-md border px-2 text-xs font-medium whitespace-nowrap', chipClass[view.chip.variant])}>
            {view.chip.variant === 'rejected' ? <X className="size-3.5" aria-hidden /> : <span className="size-1.5 rounded-full bg-current" aria-hidden />}
            {chipLabel}
          </span>
          <span className="font-medium text-gray-900">{model.hotelName}, {model.location}</span>
          <span className="text-gray-300" aria-hidden>·</span>
          <span className="text-gray-500">{view.stayLabel}</span>
        </div>
        <div className="ml-auto flex flex-wrap items-center justify-end gap-2">
          {onWithdraw && <Button size="sm" variant="outline" icon={<Undo2 />} onClick={onWithdraw} className="focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-600">Cancel request</Button>}
          <Button size="sm" variant="outline" icon={<Radio />} aria-pressed={pressed} onClick={toggle} className="focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-600">
            {pressed ? 'Stop tracking' : 'Track'}
          </Button>
          <div className="relative" ref={menuRef}>
            <Button size="sm" variant="outline" icon={<Download />} iconRight={<ChevronDown />} aria-expanded={menu} aria-haspopup="menu" aria-controls={menuId} onClick={() => setMenu((open) => !open)} className="focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-600">
              Export audit trail
            </Button>
            {menu && (
              <div id={menuId} role="menu" className="absolute right-0 z-20 mt-1 w-44 rounded-lg border border-gray-200 bg-surface py-1 shadow-md">
                <button role="menuitem" onClick={() => { onExport(); setMenu(false) }} className="block w-full cursor-pointer px-3 py-2 text-left text-[13px] text-gray-800 hover:bg-gray-50 focus-visible:outline focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-brand-600">
                  Download CSV
                </button>
              </div>
            )}
          </div>
        </div>
      </div>
      {trackError && <p className="mt-2 text-right text-[13px] text-gray-700">{trackError}</p>}

      <h2 className="mt-4 text-[22px] leading-snug font-semibold tracking-tight text-gray-900">{model.headline}</h2>
      <div className="mt-2 flex flex-col gap-2 min-[820px]:flex-row min-[820px]:items-center min-[820px]:justify-between">
        <p className="text-sm text-gray-900">
          {view.summary} <b className="ml-1.5 font-semibold">{view.rateLabel}</b>
        </p>
        {view.deadlineVisible && view.pill && (
          <div className="flex flex-wrap items-center gap-2 min-[820px]:justify-end">
            <span className="text-[14px] text-gray-500">{view.deadlineText}</span>
            <span role="status" className={cx('inline-flex h-7 items-center gap-1.5 rounded-full px-2.5 text-[13px] font-medium whitespace-nowrap', pillClass[view.pill.variant])}>
              <PillIcon icon={view.pill.icon} />
              {view.pill.text}
            </span>
          </div>
        )}
      </div>

      <ol className="mt-[22px] grid grid-cols-2 gap-x-4 gap-y-5 min-[820px]:grid-cols-5">
        {view.steps.map((step) => (
          <li key={step.id} aria-current={step.state === 'current' ? 'step' : undefined} className="min-w-0">
            <div className={cx('h-[9px] rounded-[5px]', barClass[step.state])} />
            <div className={cx('mt-2 flex items-center gap-1.5 text-[13.5px] font-medium leading-5', step.state === 'upcoming' || step.state === 'skipped' ? 'text-gray-400' : 'text-gray-900')}>
              {step.state === 'done' && <Check className="size-3.5 flex-none text-[#3F5FD8]" aria-hidden />}
              {step.state === 'rejected' && <X className="size-3.5 flex-none text-gray-400" aria-hidden />}
              <span>{step.label}</span>
            </div>
            {step.subline && (
              <div className={cx('mt-0.5 text-xs leading-4', step.state === 'current' ? 'font-medium text-[#B45309]' : step.state === 'upcoming' || step.state === 'skipped' ? 'text-gray-400' : 'text-gray-500')}>
                {step.subline}
              </div>
            )}
            <span className="sr-only">{stateWord[step.state]}</span>
          </li>
        ))}
      </ol>
    </div>
  )
}
