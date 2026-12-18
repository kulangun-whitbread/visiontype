import { useState } from 'react'
import { LineChart } from '@mui/x-charts/LineChart'
import { ChartsReferenceLine } from '@mui/x-charts/ChartsReferenceLine'
import { createTheme, ThemeProvider } from '@mui/material/styles'
import GlobalStyles from '@mui/material/GlobalStyles'
import { ArrowUpRight, History, Lock, TrendingUp } from 'lucide-react'
import { strategyLabel, type Baseline, type Code } from '../data'
import { hash } from '../flow'
import { TODAY, periodValue } from '../period'
import { cx } from './ui'

/** Premier Inn purples for the two occupancy lines, and red for the required curve. */
const REQUIRED = '#E23B4A'
const LY = '#C9B6E8'
const TY = '#5C2D91'

const AXIS = '#9ca3af'
const AXIS_LINE = '#e5e7eb'
const GRID = '#f3f4f6'

const chartTheme = createTheme({
  typography: {
    fontFamily: 'inherit',
    body1: { fontSize: 11, lineHeight: '16px' },
    body2: { fontSize: 11, lineHeight: '16px' },
  },
})

const axisLabel = { fill: AXIS, fontSize: 11, fontWeight: 400 }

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
  /** One ISO date per point, daily across the lead-in. */
  dates: string[]
  /** Sellable occupancy required, across the whole lead-in. */
  required: number[]
  /** Sellable occupancy last year, across the whole lead-in. */
  ly: number[]
  /** Sellable occupancy this year. After today it is 0: those rooms are not on the books yet. */
  ty: number[]
  milestones: CurveMilestone[]
}

const clamp = (n: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, n))

function utc(iso: string) {
  return new Date(`${iso}T00:00:00Z`)
}

function addDays(iso: string, n: number) {
  const d = utc(iso)
  d.setUTCDate(d.getUTCDate() + n)
  return d.toISOString().slice(0, 10)
}

function spanDays(a: string, b: string) {
  return Math.round((utc(b).getTime() - utc(a).getTime()) / 86400000)
}

/** A path from `start` to `end` with day-to-day noise, pinned at both ends. */
function pinned(start: number, end: number, t: number, seed: string, i: number, amp: number) {
  if (t <= 0) return Math.round(start)
  if (t >= 1) return Math.round(end)
  const base = start + (end - start) * Math.pow(t, 0.92)
  const wave = Math.sin(i / 3.4) * amp * 0.55 + Math.sin(i / 1.35) * amp * 0.28
  const jitter = ((hash(seed + i) % 1000) / 1000 - 0.5) * amp
  return clamp(Math.round(base + wave + jitter), 4, 116)
}

function nearest(dates: string[], target: string) {
  let best = 0
  let bestAbs = Infinity
  dates.forEach((d, i) => {
    const diff = Math.abs(spanDays(d, target))
    if (diff < bestAbs) {
      best = i
      bestAbs = diff
    }
  })
  return best
}

/**
 * Daily lead-in for any area in the Workspace, built from its occupancy and gap to plan.
 * The stay's first night is the arrival the curve is building towards. Past changes are only
 * generated when a tier is given, because they only exist at hotel level.
 */
export function occCurveFor(seed: string, occ: number, gap: number, tier?: Code, period?: string): OccCurveData {
  const stay = period ? periodValue(period) : null
  const arrival = stay && stay.start > addDays(TODAY, -21) ? stay.start : addDays(TODAY, 49)
  const start = addDays(arrival, -84)
  const end = stay && stay.end > arrival ? stay.end : addDays(arrival, 6)
  const last = end < TODAY ? end : end
  const total = Math.max(1, spanDays(start, last))
  const step = total > 170 ? 2 : 1
  const dates: string[] = []
  for (let i = 0; i <= total; i += step) dates.push(addDays(start, i))
  if (dates[dates.length - 1] !== last) dates.push(last)
  if (TODAY > start && TODAY < last && !dates.includes(TODAY)) dates.push(TODAY)
  dates.sort()

  const todayIdx = dates.findIndex((d) => d >= TODAY)
  const arrivalIdx = Math.max(0, dates.findIndex((d) => d >= arrival))
  const todayTy = clamp(Math.round(occ), 28, 96)
  const todayRequired = clamp(Math.round(todayTy - gap * 0.45), 18, 110)
  const climb = arrivalIdx > todayIdx ? 16 + (hash(seed + 'fin') % 12) : 0
  const finalRequired = clamp(todayRequired + climb, todayRequired, 114)
  const startRequired = clamp(Math.round(14 + (hash(seed + 's') % 10) + todayRequired * 0.12), 12, 36)
  const lyLift = 2 + (hash(seed + 'ly') % 5)

  const required: number[] = []
  const ly: number[] = []
  const ty: number[] = []
  dates.forEach((_, i) => {
    if (todayIdx < 0 || i <= todayIdx) {
      const t = todayIdx <= 0 ? 1 : i / todayIdx
      required.push(pinned(startRequired, todayRequired, t, seed + 'rq', i, 2.6))
      ly.push(pinned(startRequired + lyLift, todayRequired + lyLift, t, seed + 'ly', i, 2.3))
      ty.push(pinned(Math.max(8, startRequired - 4), todayTy, t, seed + 'ty', i, 2.8))
    } else if (i <= arrivalIdx) {
      const t = arrivalIdx === todayIdx ? 1 : (i - todayIdx) / (arrivalIdx - todayIdx)
      required.push(pinned(todayRequired, finalRequired, t, seed + 'rq2', i, 2.1))
      ly.push(pinned(todayRequired + lyLift, finalRequired + Math.round(lyLift * 0.4), t, seed + 'ly2', i, 1.9))
      ty.push(0)
    } else {
      required.push(required[required.length - 1] ?? finalRequired)
      ly.push(ly[ly.length - 1] ?? finalRequired)
      ty.push(0)
    }
  })
  if (todayIdx >= 0 && todayIdx < dates.length && dates[todayIdx] === TODAY) {
    required[todayIdx] = todayRequired
    ty[todayIdx] = todayTy
    ly[todayIdx] = clamp(todayRequired + lyLift, 0, 116)
  }

  const up = gap >= 0
  const milestones: CurveMilestone[] = []
  if (tier) {
    const at = (daysOut: number, when: string, lead: string, badge: string, icon: CurveMilestone['icon'], what: string, why: string, impact: string) => {
      const idx = nearest(dates, addDays(arrival, -daysOut))
      if (dates[idx] > TODAY) return
      milestones.push({ idx, when, lead, badge, actor: 'Auto-applied by RMS', icon, what, why, impact })
    }
    at(28, '28 days out', '−28d', up ? 'Push rate' : 'Push volume', 'bar', `Adjusted rate by ${up ? '+4%' : '−4%'} inside ${strategyLabel(tier)} within auto-approval limits.`, up ? 'Pickup moved 3 pts ahead of the required curve.' : 'Midweek pickup slipped behind the required curve.', up ? 'Held occupancy pace steady while improving ARR.' : 'Stabilised conversion for 10 days before the latest market shift.')
    at(7, '7 days out', '−7d', up ? 'Discount class closed' : 'Flex promo opened', 'tier', up ? 'Closed lowest advance-purchase discount bucket as pace stayed firm.' : 'Opened flexible member rate to support late lead-in pickup.', 'Latest signal moved pickup outside the normal band.', `Sellable occupancy is now ${todayTy}% vs ${todayRequired}% required (${todayTy >= todayRequired ? '+' : '−'}${Math.abs(todayTy - todayRequired)} pts).`)
  }

  return { dates, required, ly, ty, milestones }
}

function MilestoneGlyph({ kind }: { kind: CurveMilestone['icon'] }) {
  if (kind === 'stay') return <Lock className="size-3.5" />
  if (kind === 'bar') return <ArrowUpRight className="size-3.5" />
  return <TrendingUp className="size-3.5" />
}

const dayLabel = (value: Date) => value.toLocaleDateString('en-GB', { day: 'numeric', month: 'short', timeZone: 'UTC' })

export default function OccupancyCurve({ d, dates, showPast, baseline = 'ly' }: { d: OccCurveData; dates: string; showPast: boolean; paired?: boolean; baseline?: Baseline }) {
  const [selM, setSelM] = useState(d.milestones.length - 1)
  const activeM = d.milestones[Math.min(selM, d.milestones.length - 1)]
  const axisDates = d.dates.map(utc)
  const today = utc(TODAY)
  const todayIdx = d.dates.indexOf(TODAY)
  const todayTy = todayIdx >= 0 ? d.ty[todayIdx] : d.ty[d.ty.length - 1]
  const fcst = baseline === 'fcst'
  const marks = new Set(d.milestones.map((m) => m.idx))
  if (todayIdx >= 0) marks.add(todayIdx)

  return (
    <div>
      <div className="flex min-w-0 flex-wrap items-start justify-between gap-3">
        <div>
          <div className="text-[15px] font-semibold leading-5 text-gray-900">Occupancy curve vs required</div>
        </div>
        <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 text-xs text-gray-600">
          <span className={cx('flex items-center gap-1.5', fcst && 'font-semibold text-gray-900')}><span className="h-0.5 w-4" style={{ background: REQUIRED }} />Sellable Occupancy Required</span>
          <span className={cx('flex items-center gap-1.5', !fcst && 'font-semibold text-gray-900')}><span className="h-0.5 w-4" style={{ background: LY }} />Sellable Occupancy LY</span>
          <span className="flex items-center gap-1.5"><span className="h-0.5 w-4" style={{ background: TY }} />Sellable Occupancy TY</span>
          {showPast && (
            <span className="flex items-center gap-1.5">
              <span className="flex size-4 items-center justify-center rounded-full text-white" style={{ background: TY }}><History className="size-2.5" /></span>
              Past change
            </span>
          )}
        </div>
      </div>

      <div className={cx('mt-5 grid grid-cols-1 items-stretch gap-5', showPast && 'xl:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)]')}>
        <div className="rounded-xl border border-gray-200 bg-surface p-2">
          <ThemeProvider theme={chartTheme}>
            <GlobalStyles styles={{
              '.MuiChartsTooltip-paper': { fontSize: 11, lineHeight: '16px' },
              '.MuiChartsTooltip-paper .MuiTypography-root, .MuiChartsTooltip-paper caption': { fontSize: '11px !important', lineHeight: '16px' },
              '.MuiChartsTooltip-markContainer': { width: 16 },
            }} />
            <LineChart
              height={340}
              hideLegend
              margin={{ top: 28, right: 16, bottom: 24, left: 4 }}
              grid={{ horizontal: true }}
              xAxis={[{
                data: axisDates,
                scaleType: 'time',
                valueFormatter: dayLabel,
                tickNumber: 6,
                tickLabelStyle: axisLabel,
                disableLine: true,
                disableTicks: true,
              }]}
              yAxis={[{
                min: 0,
                max: 120,
                tickNumber: 7,
                width: 44,
                valueFormatter: (value: number) => `${value}%`,
                tickLabelStyle: axisLabel,
                disableLine: true,
                disableTicks: true,
              }]}
              series={[
                { id: 'required', data: d.required, label: 'Sellable Occupancy Required', color: REQUIRED, curve: 'linear', showMark: false, valueFormatter: (v) => (v == null ? '' : `${v}%`) },
                { id: 'ly', data: d.ly, label: 'Sellable Occupancy LY', color: LY, curve: 'linear', showMark: false, valueFormatter: (v) => (v == null ? '' : `${v}%`) },
                { id: 'ty', data: d.ty, label: 'Sellable Occupancy TY', color: TY, curve: 'linear', shape: 'circle', showMark: ({ index }) => marks.has(index), valueFormatter: (v) => (v == null ? '' : `${v}%`) },
              ]}
              axisHighlight={{ x: 'line' }}
              onMarkClick={(_event, item) => {
                const hit = d.milestones.findIndex((m) => m.idx === item.dataIndex)
                if (hit >= 0) setSelM(hit)
              }}
              sx={{
                '& .MuiLineElement-root': { strokeWidth: 1.75 },
                '& .MuiLineElement-series-required': { strokeWidth: fcst ? 2.6 : 1.75 },
                '& .MuiLineElement-series-ly': { strokeWidth: fcst ? 1.75 : 2.4 },
                '& .MuiLineElement-series-ty': { strokeWidth: 2.25 },
                '& .MuiChartsAxis-line, & .MuiChartsAxis-tick': { stroke: AXIS_LINE },
                '& .MuiChartsAxis-tickLabel': { fill: `${AXIS} !important`, fontSize: '11px !important' },
                '& .MuiChartsGrid-line': { stroke: GRID },
                '& .MuiChartsReferenceLine-label': { fill: `${TY} !important`, fontSize: '11px !important', fontWeight: 500 },
                '& .MuiMarkElement-root': { r: 3.5, stroke: '#fff', strokeWidth: 1.5 },
              }}
            >
              <ChartsReferenceLine x={today} label={todayIdx >= 0 ? `Today · ${todayTy}%` : 'Today'} labelAlign="start" spacing={{ x: 6, y: 4 }} lineStyle={{ stroke: TY, strokeDasharray: '4 3' }} labelStyle={{ fill: TY, fontSize: 11, fontWeight: 500 }} />
            </LineChart>
          </ThemeProvider>
          <p className="pb-2 text-center text-xs text-gray-500">Daily lead-in for <b className="font-medium text-gray-700">{dates}</b></p>
        </div>

        {showPast && (
          <div className="rounded-xl border border-brand-200 bg-brand-50/40 p-4">
            <span className="eyebrow !text-brand-700">Key moments</span>
            <div className="mt-2.5 flex flex-wrap gap-1.5">
              {d.milestones.length === 0 && <p className="text-xs text-gray-500">No past changes on this lead-in yet.</p>}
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
  )
}
