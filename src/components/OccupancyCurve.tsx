import { useState } from 'react'
import { ArrowUpRight, History, Lock, TrendingUp } from 'lucide-react'
import { strategyLabel, type Code } from '../data'
import { hash } from '../flow'
import { Badge, Sub, cx } from './ui'

export interface CurveMilestone {
  idx: number
  when: string
  lead: string
  badge: string
  actor: string
  icon: 'tier' | 'stay' | 'bar'
  what: string
  why: string
  impact: string
}

export interface OccCurveData {
  labels: string[]
  target: number[]
  actual: number[] // indices 0..6, where 6 is Today
  projProposed: number
  projDownside: number
  projNoChange: number
  /** Share of bookings made on flex rates at each point (0..1), 8 points. */
  flexShare: number[]
  /** Share of flex bookings made that were cancelled at each point (0..1), 8 points. */
  cancelRate: number[]
  milestones: CurveMilestone[]
}

/**
 * Lead-in occupancy curve for any area in the Workspace, built from its average occupancy and gap to plan.
 * Past changes are only generated when a tier is given, because they only exist at hotel level.
 */
export function occCurveFor(seed: string, occ: number, gap: number, tier?: Code): OccCurveData {
  const todayActual = Math.round(Math.max(35, Math.min(95, occ - 6)))
  const todayTarget = Math.round(todayActual - gap * 0.8)
  const shape = [0.3, 0.45, 0.58, 0.7, 0.8, 0.9, 1]
  const wob = (i: number) => (hash(seed + i) % 5) - 2
  const actual = shape.map((f, i) => (i === 6 ? todayActual : Math.round(todayActual * f + wob(i))))
  const target = [...shape.map((f, i) => (i === 6 ? todayTarget : Math.round(todayTarget * f + wob(i + 9)))), Math.min(95, todayTarget + 12)]
  const up = gap >= 0
  const flexBase = 0.5 + (hash(seed + 'fs') % 18) / 100
  const cancelBase = 0.09 + (hash(seed + 'cr') % 8) / 100
  const flexShare = shape.concat(1).map((f, i) => Math.round((flexBase + (1 - f) * 0.08 + wob(i + 3) / 200) * 100) / 100)
  const cancelRate = shape.concat(1).map((f, i) => Math.round((cancelBase * (0.55 + f * 0.6) + (i === 7 ? 0.03 : 0) + wob(i + 5) / 300) * 100) / 100)
  const projProposed = Math.min(98, Math.round(todayActual + (98 - todayActual) * 0.45))
  return {
    labels: ['−42d', '−35d', '−28d', '−21d', '−14d', '−7d', 'Today', 'Arrival'],
    target,
    actual,
    projProposed,
    projDownside: Math.max(0, projProposed - 5),
    projNoChange: Math.min(99, projProposed + 3),
    flexShare,
    cancelRate,
    milestones: tier
      ? [
          { idx: 2, when: '28 days out', lead: '−28d', badge: up ? 'Push rate' : 'Push volume', actor: 'Auto-applied by RMS', icon: 'bar', what: `Adjusted rate by ${up ? '+4%' : '−4%'} inside ${strategyLabel(tier)} within auto-approval limits.`, why: up ? 'Pickup moved 3 pts ahead of the target curve.' : 'Midweek pickup slipped behind the target curve.', impact: up ? 'Held occupancy pace steady while improving ARR.' : 'Stabilised conversion for 10 days before the latest market shift.' },
          { idx: 5, when: '7 days out', lead: '−7d', badge: up ? 'Discount class closed' : 'Flex promo opened', actor: 'Auto-applied by RMS', icon: 'tier', what: up ? 'Closed lowest advance-purchase discount bucket as pace stayed firm.' : 'Opened flexible member rate to support late lead-in pickup.', why: 'Latest signal moved pickup outside the normal band.', impact: `Occupancy is now ${todayActual}% vs ${todayTarget}% target (${todayActual >= todayTarget ? '+' : '−'}${Math.abs(todayActual - todayTarget)} pts).` },
        ]
      : [],
  }
}

function MilestoneGlyph({ kind }: { kind: CurveMilestone['icon'] }) {
  if (kind === 'stay') return <Lock className="size-3.5" />
  if (kind === 'bar') return <ArrowUpRight className="size-3.5" />
  return <TrendingUp className="size-3.5" />
}

export default function OccupancyCurve({ d, dates, showPast, paired }: { d: OccCurveData; dates: string; showPast: boolean; paired?: boolean }) {
  const downside = false
  const [selM, setSelM] = useState(d.milestones.length - 1)
  const [hoverIdx, setHoverIdx] = useState<number | null>(null)
  const [view, setView] = useState<'total' | 'stacked'>('total')
  const activeM = d.milestones[Math.min(selM, d.milestones.length - 1)]

  const arrivalProj = downside ? d.projDownside : d.projProposed
  const fullProposed = [...d.actual, arrivalProj]
  const minY = 15, maxY = 102
  const N = d.labels.length // 8 points (0..6 actual, 7 arrival)
  const xPct = (i: number) => 4 + (i / (N - 1)) * 92
  const yPct = (v: number) => 92 - ((v - minY) / (maxY - minY)) * 84
  const pts = (arr: number[], startOffset = 0) => arr.map((v, idx) => `${xPct(idx + startOffset)},${yPct(v)}`).join(' ')

  const todayIdx = d.actual.length - 1 // 6
  const todayActual = d.actual[todayIdx]
  const todayTarget = d.target[todayIdx]
  const gapToday = todayActual - todayTarget
  const arrivalTarget = d.target[N - 1]

  return (
    <div className={paired ? 'contents' : undefined}>
      <div className={cx('flex min-w-0 flex-wrap items-start justify-between gap-3', paired && 'xl:col-start-1 xl:row-start-1')}>
        <div>
          <div className="text-[15px] font-semibold leading-5 text-gray-900">Occupancy curve</div>
          <div className="mt-1.5 text-xs text-gray-500">{view === 'total' ? 'Lead-in occupancy against the target curve.' : 'Bookings split into fixed and flex, with the share of flex bookings that were cancelled.'}</div>
        </div>
        <div className="flex h-8 w-fit items-center rounded-lg border border-gray-200 bg-surface p-0.5">
          {([['total', 'Total'], ['stacked', 'Flex vs fixed']] as const).map(([k, l]) => (
            <button key={k} onClick={() => setView(k)} className={cx('flex h-full cursor-pointer items-center rounded-md px-3 text-[13px] font-medium transition-colors', view === k ? 'bg-brand-50 text-brand-700' : 'text-gray-500 hover:text-gray-900')}>{l}</button>
          ))}
        </div>
      </div>

      <div className={paired ? 'min-w-0 xl:col-start-1 xl:row-start-2' : undefined}>
      {view === 'stacked' && <StackedCurve d={d} totals={fullProposed} dates={dates} todayIdx={todayIdx} />}

      <div className={cx('mt-4 flex flex-wrap items-center justify-end gap-4', view === 'stacked' && 'hidden')}>
        <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 text-xs text-gray-600">
          <span className="flex items-center gap-1.5"><span className="h-0.5 w-4 bg-brand-600" />Actual to date</span>
          <span className="flex items-center gap-1.5"><span className="w-4 border-t-2 border-dashed border-gray-400" />Target curve</span>
          <span className="flex items-center gap-1.5"><span className="w-4 border-t-2 border-dashed border-emerald-600" />Projected at current course</span>
          {showPast && (
            <span className="flex items-center gap-1.5">
              <span className="flex size-4 items-center justify-center rounded-full border border-brand-300 bg-brand-50 text-brand-700"><History className="size-2.5" /></span>
              Past change
            </span>
          )}
        </div>
      </div>

      {/* Curve visual + Interactive past-change story callout */}
      <div className={cx('mt-5 grid grid-cols-1 items-stretch gap-5', showPast && !paired && 'xl:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)]', view === 'stacked' && 'hidden')}>
        <div className="flex flex-col justify-center rounded-xl border border-gray-200 bg-surface p-4">
          <div className="flex gap-2">
            {/* Y-axis */}
            <div className="flex h-56 w-8 flex-none flex-col justify-between py-1 text-right text-[11px] text-gray-400 tabular">
              <span>100%</span>
              <span>80%</span>
              <span>60%</span>
              <span>40%</span>
              <span>20%</span>
            </div>

            {/* Plot area */}
            <div className="relative h-56 min-w-0 flex-1" onMouseLeave={() => setHoverIdx(null)}>
              <svg viewBox="0 0 100 100" preserveAspectRatio="none" className="h-full w-full overflow-visible">
                {[20, 40, 60, 80, 100].map((val) => (
                  <line key={val} x1={0} x2={100} y1={yPct(val)} y2={yPct(val)} className="stroke-gray-100" vectorEffect="non-scaling-stroke" />
                ))}

                {/* Today vertical marker */}
                <line x1={xPct(todayIdx)} x2={xPct(todayIdx)} y1={4} y2={95} className="stroke-brand-200" strokeDasharray="3 3" vectorEffect="non-scaling-stroke" />

                {/* Area under actual curve to Today */}
                <polygon
                  points={`${xPct(0)},95 ${pts(d.actual)} ${xPct(todayIdx)},95`}
                  className="fill-brand-500/10"
                />

                {/* Target occupancy curve */}
                <polyline
                  points={pts(d.target)}
                  fill="none"
                  className="stroke-gray-400"
                  strokeDasharray="5 4"
                  strokeWidth={1.5}
                  vectorEffect="non-scaling-stroke"
                />

                {/* No-change projection (Today -> Arrival) */}
                <polyline
                  points={pts([todayActual, d.projNoChange], todayIdx)}
                  fill="none"
                  className="stroke-red-300"
                  strokeDasharray="2 3"
                  strokeWidth={1.5}
                  vectorEffect="non-scaling-stroke"
                />

                {/* Proposed projection (Today -> Arrival) */}
                <polyline
                  points={pts([todayActual, arrivalProj], todayIdx)}
                  fill="none"
                  className={downside ? 'stroke-amber-500' : 'stroke-emerald-600'}
                  strokeDasharray="5 3"
                  strokeWidth={2.25}
                  vectorEffect="non-scaling-stroke"
                />

                {/* Actual occupancy curve up to Today */}
                <polyline
                  points={pts(d.actual)}
                  fill="none"
                  className="stroke-brand-600"
                  strokeWidth={2.5}
                  strokeLinejoin="round"
                  vectorEffect="non-scaling-stroke"
                />

                {/* Hover vertical guide */}
                {hoverIdx !== null && (
                  <line x1={xPct(hoverIdx)} x2={xPct(hoverIdx)} y1={4} y2={95} className="stroke-gray-300" vectorEffect="non-scaling-stroke" />
                )}

                {/* Invisible hover hit zones */}
                {d.labels.map((_, idx) => (
                  <rect
                    key={idx}
                    x={xPct(idx) - 6}
                    y={0}
                    width={12}
                    height={100}
                    fill="transparent"
                    onMouseEnter={() => setHoverIdx(idx)}
                  />
                ))}
              </svg>

              {/* Today badge & dot on the curve */}
              <span
                className="pointer-events-none absolute -translate-x-1/2 -translate-y-1/2"
                style={{ left: `${xPct(todayIdx)}%`, top: `${yPct(todayActual)}%` }}
              >
                <span className="block size-3.5 rounded-full border-2 border-surface bg-brand-600 shadow-sm ring-4 ring-brand-500/20" />
              </span>
              <span
                className="pointer-events-none absolute -translate-x-1/2 rounded bg-brand-50 px-1.5 py-0.5 text-[10px] font-semibold whitespace-nowrap text-brand-700"
                style={{ left: `${xPct(todayIdx)}%`, top: '2px' }}
              >
                Today · {todayActual}%
              </span>

              {/* Arrival projected dot */}
              <span
                className={cx(
                  'pointer-events-none absolute size-3 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-surface shadow-sm',
                  downside ? 'bg-amber-500' : 'bg-emerald-600',
                )}
                style={{ left: `${xPct(N - 1)}%`, top: `${yPct(arrivalProj)}%` }}
              />

              {/* Clickable past-change milestone icons directly on the curve */}
              {showPast && d.milestones.map((m, mIdx) => {
                const active = mIdx === selM
                const occVal = d.actual[m.idx]
                return (
                  <button
                    key={m.when}
                    type="button"
                    onClick={() => setSelM(mIdx)}
                    title={`${m.when}: ${m.badge} — click for impact`}
                    style={{ left: `${xPct(m.idx)}%`, top: `${yPct(occVal)}%` }}
                    className={cx(
                      'absolute z-10 flex size-7 -translate-x-1/2 -translate-y-1/2 cursor-pointer items-center justify-center rounded-full border-2 transition-all',
                      active
                        ? 'scale-110 border-surface bg-brand-600 text-white shadow-md ring-4 ring-brand-500/30'
                        : 'border-brand-300 bg-surface text-brand-700 shadow-xs hover:scale-105 hover:border-brand-500 hover:bg-brand-50',
                    )}
                  >
                    <MilestoneGlyph kind={m.icon} />
                  </button>
                )
              })}

              {/* Hover tooltip */}
              {hoverIdx !== null && (
                <div
                  className="pointer-events-none absolute top-7 z-20 -translate-x-1/2 rounded-lg border border-gray-200 bg-surface px-2.5 py-1.5 text-[11px] whitespace-nowrap shadow-md"
                  style={{ left: `${Math.min(84, Math.max(16, xPct(hoverIdx)))}%` }}
                >
                  <div className="font-semibold text-gray-900">{d.labels[hoverIdx]}</div>
                  <div className="text-gray-600 tabular">
                    {hoverIdx < d.actual.length ? 'Actual' : 'Projected'}{' '}
                    <b className="font-semibold text-gray-900">{fullProposed[hoverIdx]}%</b> · target {d.target[hoverIdx]}%
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* X-axis labels */}
          <div className="mt-2 flex pl-10 text-[10.5px] text-gray-500">
            {d.labels.map((lbl, idx) => (
              <span
                key={lbl}
                className={cx('flex-1 truncate text-center', idx === todayIdx && 'font-semibold text-brand-700')}
              >
                {lbl.split(' (')[0]}
              </span>
            ))}
          </div>
          <p className="mt-3 text-center text-xs text-gray-500">Lead-in trajectory for <b className="font-medium text-gray-700">{dates}</b></p>
        </div>

        {/* Storytelling callout panel for clicked past change */}
        {showPast && (
          <div className="rounded-xl border border-brand-200 bg-brand-50/40 p-4">
            <span className="eyebrow !text-brand-700">Key moments</span>
            <div className="mt-2.5 flex flex-wrap gap-1.5">
              {d.milestones.map((m, idx) => (
                <button
                  key={m.when}
                  type="button"
                  onClick={() => setSelM(idx)}
                  className={cx(
                    'inline-flex cursor-pointer items-center gap-1.5 rounded-lg border px-2.5 py-1 text-xs font-medium transition-colors',
                    idx === selM ? 'border-brand-400 bg-brand-600 text-white shadow-xs' : 'border-gray-200 bg-surface text-gray-700 hover:border-gray-300',
                  )}
                >
                  <MilestoneGlyph kind={m.icon} />
                  <span>{m.when}</span>
                </button>
              ))}
            </div>
            {activeM && (
              <div className="mt-3 space-y-2 rounded-xl border border-gray-200 bg-surface p-3.5 text-[12.5px] leading-relaxed">
                <div><b className="font-semibold text-gray-900">Change made:</b> <span className="text-gray-700">{activeM.what}</span></div>
                <div><b className="font-semibold text-gray-900">Trigger:</b> <span className="text-gray-600">{activeM.why}</span></div>
                <div className="rounded-lg bg-emerald-50/70 px-2.5 py-2 text-emerald-950"><b className="font-semibold">Impact on curve:</b> {activeM.impact}</div>
              </div>
            )}
          </div>
        )}
      </div>
      </div>
    </div>
  )
}

/** Bookings at each lead time, split into fixed, flex kept and flex cancelled. */
function StackedCurve({ d, totals, dates, todayIdx }: { d: OccCurveData; totals: number[]; dates: string; todayIdx: number }) {
  const cols = d.labels.map((label, i) => {
    const total = totals[i]
    const flexKept = total * d.flexShare[i]
    const fixed = total - flexKept
    const c = d.cancelRate[i]
    const cancelled = Math.min(100 - total, (flexKept * c) / (1 - c))
    return { label, total, fixed, flexKept, cancelled, c, fs: d.flexShare[i], projected: i > todayIdx }
  })
  const now = cols[todayIdx]
  const tiles = [
    { l: 'Fixed bookings', v: `${Math.round((1 - now.fs) * 100)}%`, sub: 'of bookings today' },
    { l: 'Flex bookings', v: `${Math.round(now.fs * 100)}%`, sub: 'of bookings today' },
    { l: 'Flex cancelled', v: `${Math.round(now.c * 100)}%`, sub: `about ${Math.round(now.c * 100)} in every 100 flex bookings made`, warn: true },
  ]
  return (
    <div className="mt-4">
      <div className="flex flex-wrap items-center justify-end gap-x-4 gap-y-1.5 text-xs text-gray-600">
        <span className="flex items-center gap-1.5"><span className="size-2.5 rounded-sm bg-brand-600" />Fixed bookings</span>
        <span className="flex items-center gap-1.5"><span className="size-2.5 rounded-sm bg-brand-300" />Flex, kept</span>
        <span className="flex items-center gap-1.5"><span className="size-2.5 rounded-sm border border-red-400 bg-red-100" />Flex, cancelled</span>
      </div>
      <div className="mt-3 rounded-xl border border-gray-200 bg-surface p-4">
        <div className="flex gap-2">
          <div className="flex h-56 w-8 flex-none flex-col justify-between py-1 text-right text-[11px] text-gray-400 tabular"><span>100%</span><span>80%</span><span>60%</span><span>40%</span><span>20%</span></div>
          <div className="relative flex h-56 min-w-0 flex-1 items-end gap-3 border-b border-gray-200">
            {[20, 40, 60, 80, 100].map((v) => <span key={v} className="pointer-events-none absolute inset-x-0 border-t border-gray-100" style={{ bottom: `${v}%` }} />)}
            {cols.map((c, i) => (
              <div key={c.label} className="group relative z-10 flex h-full flex-1 flex-col justify-end" title={`${c.label}: ${Math.round(c.total)}% occupancy. Fixed ${Math.round(c.fixed)}%, flex kept ${Math.round(c.flexKept)}%, flex cancelled ${Math.round(c.c * 100)}% of flex made`}>
                <div className={cx('flex w-full flex-col justify-end overflow-hidden rounded-t-md', c.projected && 'opacity-60')} style={{ height: `${c.total + c.cancelled}%` }}>
                  <span className="border border-b-0 border-dashed border-red-400 bg-red-100" style={{ flexGrow: c.cancelled }} />
                  <span className="bg-brand-300" style={{ flexGrow: c.flexKept }} />
                  <span className="bg-brand-600" style={{ flexGrow: c.fixed }} />
                </div>
                <span className={cx('absolute -top-5 left-1/2 -translate-x-1/2 text-[10px] font-semibold whitespace-nowrap tabular', i === todayIdx ? 'text-brand-700' : 'text-gray-500')}>{Math.round(c.total)}%</span>
              </div>
            ))}
          </div>
        </div>
        <div className="mt-2 flex gap-3 pl-10 text-[10.5px] text-gray-500">
          {cols.map((c, i) => <span key={c.label} className={cx('flex-1 text-center', i === todayIdx && 'font-semibold text-brand-700')}>{c.label}</span>)}
        </div>
        <div className="mt-1 flex gap-3 pl-10 text-[10.5px] tabular">
          {cols.map((c) => <span key={c.label} className="flex-1 text-center font-medium text-red-600">{Math.round(c.c * 100)}%</span>)}
        </div>
        <div className="mt-0.5 pl-10 text-center text-[10.5px] text-gray-500">Flex cancelled, as a share of flex bookings made</div>
        <p className="mt-3 text-center text-xs text-gray-500">Lead-in bookings for <b className="font-medium text-gray-700">{dates}</b>. The arrival column is projected.</p>
      </div>
      <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-3">
        {tiles.map((x) => (
          <div key={x.l} className="rounded-xl bg-gray-50 p-4"><Sub>{x.l}</Sub><div className={cx('mt-1 text-[22px] leading-tight font-semibold tracking-tight tabular', x.warn ? 'text-red-600' : 'text-gray-900')}>{x.v}</div><div className="mt-0.5 text-xs text-gray-500">{x.sub}</div></div>
        ))}
      </div>
    </div>
  )
}
