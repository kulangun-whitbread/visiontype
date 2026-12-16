import { useState } from 'react'
import { ArrowUpRight, History, Lock, TrendingUp } from 'lucide-react'
import { strategyLabel, type Baseline, type Code } from '../data'
import { hash } from '../flow'
import { cx } from './ui'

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
  /** Sellable occupancy required, across the whole lead-in. */
  required: number[]
  /** Sellable occupancy last year, across the whole lead-in. */
  ly: number[]
  /** Sellable occupancy this year, up to today. */
  ty: number[]
  milestones: CurveMilestone[]
}

/**
 * Lead-in occupancy curve for any area in the Workspace, built from its average occupancy and gap to plan.
 * Past changes are only generated when a tier is given, because they only exist at hotel level.
 */
export function occCurveFor(seed: string, occ: number, gap: number, tier?: Code): OccCurveData {
  const todayTy = Math.round(Math.max(35, Math.min(95, occ - 6)))
  const todayRequired = Math.round(todayTy - gap * 0.8)
  const shape = [0.3, 0.45, 0.58, 0.7, 0.8, 0.9, 1]
  const wob = (i: number) => (hash(seed + i) % 5) - 2
  const ty = shape.map((f, i) => (i === 6 ? todayTy : Math.round(todayTy * f + wob(i))))
  const required = [...shape.map((f, i) => (i === 6 ? todayRequired : Math.round(todayRequired * f + wob(i + 9)))), Math.min(95, todayRequired + 12)]
  const lyLift = 2 + (hash(seed + 'ly') % 6)
  const ly = required.map((v, i) => {
    const ease = 1 - (i / Math.max(1, required.length - 1)) * 0.55
    return Math.round(Math.max(18, Math.min(99, v + lyLift * ease)))
  })
  const up = gap >= 0
  return {
    labels: ['−42d', '−35d', '−28d', '−21d', '−14d', '−7d', 'Today', 'Arrival'],
    required,
    ly,
    ty,
    milestones: tier
      ? [
          { idx: 2, when: '28 days out', lead: '−28d', badge: up ? 'Push rate' : 'Push volume', actor: 'Auto-applied by RMS', icon: 'bar', what: `Adjusted rate by ${up ? '+4%' : '−4%'} inside ${strategyLabel(tier)} within auto-approval limits.`, why: up ? 'Pickup moved 3 pts ahead of the required curve.' : 'Midweek pickup slipped behind the required curve.', impact: up ? 'Held occupancy pace steady while improving ARR.' : 'Stabilised conversion for 10 days before the latest market shift.' },
          { idx: 5, when: '7 days out', lead: '−7d', badge: up ? 'Discount class closed' : 'Flex promo opened', actor: 'Auto-applied by RMS', icon: 'tier', what: up ? 'Closed lowest advance-purchase discount bucket as pace stayed firm.' : 'Opened flexible member rate to support late lead-in pickup.', why: 'Latest signal moved pickup outside the normal band.', impact: `Sellable occupancy is now ${todayTy}% vs ${todayRequired}% required (${todayTy >= todayRequired ? '+' : '−'}${Math.abs(todayTy - todayRequired)} pts).` },
        ]
      : [],
  }
}

function MilestoneGlyph({ kind }: { kind: CurveMilestone['icon'] }) {
  if (kind === 'stay') return <Lock className="size-3.5" />
  if (kind === 'bar') return <ArrowUpRight className="size-3.5" />
  return <TrendingUp className="size-3.5" />
}

export default function OccupancyCurve({ d, dates, showPast, paired, baseline = 'ly' }: { d: OccCurveData; dates: string; showPast: boolean; paired?: boolean; baseline?: Baseline }) {
  const [selM, setSelM] = useState(d.milestones.length - 1)
  const [hoverIdx, setHoverIdx] = useState<number | null>(null)
  const activeM = d.milestones[Math.min(selM, d.milestones.length - 1)]

  const minY = 15, maxY = 102
  const N = d.labels.length
  const xPct = (i: number) => 4 + (i / (N - 1)) * 92
  const yPct = (v: number) => 92 - ((v - minY) / (maxY - minY)) * 84
  const pts = (arr: number[], startOffset = 0) => arr.map((v, idx) => `${xPct(idx + startOffset)},${yPct(v)}`).join(' ')

  const todayIdx = d.ty.length - 1
  const todayTy = d.ty[todayIdx]
  const fcst = baseline === 'fcst'

  return (
    <div className={paired ? 'contents' : undefined}>
      <div className={cx('flex min-w-0 flex-wrap items-start justify-between gap-3', paired && 'xl:col-start-1 xl:row-start-1')}>
        <div>
          <div className="text-[15px] font-semibold leading-5 text-gray-900">Occupancy curve vs required</div>
          <div className="mt-1.5 text-xs text-gray-500">{fcst ? 'Figures score this year against the required curve. Last year stays on the chart.' : 'Figures score this year against last year. The required curve stays on the chart.'}</div>
        </div>
        <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 text-xs text-gray-600">
          <span className={cx('flex items-center gap-1.5', fcst && 'font-semibold text-gray-900')}><span className="w-4 border-t-2 border-dashed border-gray-400" />Sellable Occupancy Required</span>
          <span className={cx('flex items-center gap-1.5', !fcst && 'font-semibold text-gray-900')}><span className="h-0.5 w-4 bg-brand-300" />Sellable Occupancy LY</span>
          <span className="flex items-center gap-1.5"><span className="h-0.5 w-4 bg-brand-600" />Sellable Occupancy TY</span>
          {showPast && (
            <span className="flex items-center gap-1.5">
              <span className="flex size-4 items-center justify-center rounded-full border border-brand-300 bg-brand-50 text-brand-700"><History className="size-2.5" /></span>
              Past change
            </span>
          )}
        </div>
      </div>

      <div className={paired ? 'min-w-0 xl:col-start-1 xl:row-start-2' : undefined}>
      <div className={cx('mt-5 grid grid-cols-1 items-stretch gap-5', showPast && !paired && 'xl:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)]')}>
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
                  points={`${xPct(0)},95 ${pts(d.ty)} ${xPct(todayIdx)},95`}
                  className="fill-brand-500/10"
                />

                <polyline points={pts(d.required)} fill="none" className="stroke-gray-400" strokeDasharray="5 4" strokeWidth={fcst ? 2.5 : 1.75} vectorEffect="non-scaling-stroke" />
                <polyline points={pts(d.ly)} fill="none" className="stroke-brand-300" strokeWidth={fcst ? 2 : 2.75} strokeLinejoin="round" vectorEffect="non-scaling-stroke" />
                <polyline points={pts(d.ty)} fill="none" className="stroke-brand-600" strokeWidth={2.5} strokeLinejoin="round" vectorEffect="non-scaling-stroke" />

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
                style={{ left: `${xPct(todayIdx)}%`, top: `${yPct(todayTy)}%` }}
              >
                <span className="block size-3.5 rounded-full border-2 border-surface bg-brand-600 shadow-sm ring-4 ring-brand-500/20" />
              </span>
              <span
                className="pointer-events-none absolute -translate-x-1/2 rounded bg-brand-50 px-1.5 py-0.5 text-[10px] font-semibold whitespace-nowrap text-brand-700"
                style={{ left: `${xPct(todayIdx)}%`, top: '2px' }}
              >
                Today · {todayTy}%
              </span>

              {/* Clickable past-change milestone icons directly on this year's curve */}
              {showPast && d.milestones.map((m, mIdx) => {
                const active = mIdx === selM
                const occVal = d.ty[m.idx]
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
                  <div className="text-gray-600 tabular">Required {d.required[hoverIdx]}% · LY {d.ly[hoverIdx]}%{hoverIdx < d.ty.length ? ` · TY ${d.ty[hoverIdx]}%` : ''}</div>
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
