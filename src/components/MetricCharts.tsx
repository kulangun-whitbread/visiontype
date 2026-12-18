import { useState, type ReactNode } from 'react'
import { hash } from '../flow'
import type { Baseline } from '../data'
import { fmtPts, fmtRev, segmentRows, type Trading } from '../insights'
import type { EstateHotel } from '../flow'
import { TODAY, periodLabel, periodSlots, tradingWeeks } from '../period'
import { cx } from './ui'

/** Eight trading weeks from this week, labelled with the week and its Friday start. */
const WEEKS = (() => {
  const i = tradingWeeks.findIndex((w) => w.start <= TODAY && TODAY <= w.end)
  return tradingWeeks.slice(Math.max(0, i), Math.max(0, i) + 8).map((w) => ({
    week: `TW ${w.week}`,
    date: w.range.split(' – ')[0],
  }))
})()

type Kind = 'required' | 'ly' | 'ty'

type Series = {
  name: string
  values: number[]
  kind: Kind
  /** Filled circles on each week, for a position read against another series. */
  dots?: boolean
  /** The comparison the headline is scoring. The other lines stay drawn. */
  emphasis?: boolean
  format?: (value: number, index: number) => string
}

const KIND_ORDER: Record<Kind, number> = { required: 0, ly: 1, ty: 2 }

function niceStep(span: number) {
  const raw = Math.abs(span) / 4 || 1
  const pow = Math.pow(10, Math.floor(Math.log10(raw)))
  const n = raw / pow
  const f = n < 1.5 ? 1 : n < 3.5 ? 2 : n < 7.5 ? 5 : 10
  return f * pow
}

function axisTicks(values: number[], minSpan: number) {
  let min = Math.min(...values)
  let max = Math.max(...values)
  if (max - min < minSpan) {
    const mid = (min + max) / 2
    min = mid - minSpan / 2
    max = mid + minSpan / 2
  }
  const pad = (max - min) * 0.14 || 1
  const lo = min - pad
  const hi = max + pad
  const step = niceStep(hi - lo)
  const start = Math.floor(lo / step) * step
  const count = Math.max(1, Math.round((hi - start) / step))
  const ticks: number[] = []
  for (let i = 0; i <= count; i++) ticks.push(Math.round((start + i * step) * 1000) / 1000)
  const shown = ticks.length > 6 ? ticks.filter((_, i) => i % 2 === 0) : ticks
  return { ticks: [...shown].reverse(), min: shown[0], max: shown[shown.length - 1] }
}

/** A weekly shape centred on `center`, so the line reads as a curve rather than noise. */
function around(seed: string, key: string, n: number, center: number, amp: number) {
  const phase = hash(seed + key) % 5
  const raw = Array.from({ length: n }, (_, i) => {
    const wobble = ((hash(seed + key + i) % 1000) / 1000 - 0.5) * 2 * amp
    const wave = Math.sin((i + phase) / 2.1) * amp * 0.55
    return center + wobble + wave
  })
  const shift = center - raw.reduce((a, b) => a + b, 0) / n
  return raw.map((v) => v + shift)
}

function Swatch({ kind, dots }: { kind: Kind; dots?: boolean }) {
  if (dots && kind === 'ty') return <span className="size-2.5 rounded-full bg-brand-600" />
  if (dots && kind === 'required') return <span className="size-2.5 rounded-full border-2 border-brand-300 bg-brand-50" />
  if (kind === 'required') return <span className="w-4 border-t-2 border-dashed border-gray-400" />
  if (kind === 'ly') return <span className="h-0.5 w-4 bg-brand-300" />
  return <span className="h-0.5 w-4 bg-brand-600" />
}

/** The key shared by every curve: dashed required, light last year, solid this year. */
export function ChartLegend({ items, extra }: { items: { name: string; kind: Kind; dots?: boolean; emphasis?: boolean }[]; extra?: ReactNode }) {
  return (
    <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 text-xs text-gray-600">
      {items.map((s) => (
        <span key={s.name} className={cx('flex items-center gap-1.5', s.emphasis && 'font-semibold text-gray-900')}>
          <Swatch kind={s.kind} dots={s.dots} />
          {s.name}
        </span>
      ))}
      {extra}
    </div>
  )
}

/** Same frame as the occupancy curve: title, key, grey grid, brand lines, trading-week axis. */
function CurveChart({ title, note, series, format, axisFormat, minSpan, marker }: {
  title: string
  note?: string
  series: Series[]
  format: (value: number) => string
  axisFormat?: (value: number) => string
  minSpan: number
  marker?: string
}) {
  const [hover, setHover] = useState<number | null>(null)
  const drawn = [...series].sort((a, b) => KIND_ORDER[a.kind] - KIND_ORDER[b.kind])
  const values = drawn.flatMap((s) => s.values)
  const axis = axisTicks(values, minSpan)
  const n = WEEKS.length
  const xPct = (i: number) => (n === 1 ? 50 : (i / (n - 1)) * 100)
  const yPct = (v: number) => 92 - ((v - axis.min) / (axis.max - axis.min || 1)) * 84
  const pts = (arr: number[]) => arr.map((v, i) => `${xPct(i)},${yPct(v)}`).join(' ')
  const ty = drawn.find((s) => s.kind === 'ty')
  const axisLabel = axisFormat ?? format
  const label = (s: Series, i: number) => (s.format ? s.format(s.values[i], i) : format(s.values[i]))

  return (
    <div>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <div className="text-[15px] font-semibold leading-5 text-gray-900">{title}</div>
          {note ? <div className="mt-1.5 text-xs text-gray-500">{note}</div> : null}
        </div>
        <ChartLegend items={drawn} />
      </div>

      <div className="mt-5 rounded-xl border border-gray-200 bg-surface p-4">
        <div className="flex gap-2">
          <div className="flex h-56 w-11 flex-none flex-col justify-between py-1 text-right text-[11px] text-gray-400 tabular">
            {axis.ticks.map((v, i) => <span key={i}>{axisLabel(v)}</span>)}
          </div>
          <div className="min-w-0 flex-1">
          <div className="relative h-56" onMouseLeave={() => setHover(null)}>
            <svg viewBox="0 0 100 100" preserveAspectRatio="none" className="h-full w-full overflow-visible">
              {axis.ticks.map((v, i) => (
                <line key={i} x1={0} x2={100} y1={yPct(v)} y2={yPct(v)} className="stroke-gray-100" vectorEffect="non-scaling-stroke" />
              ))}
              <line x1={xPct(0)} x2={xPct(0)} y1={4} y2={95} className="stroke-brand-200" strokeDasharray="3 3" vectorEffect="non-scaling-stroke" />
              {ty && (
                <polygon points={`0,95 ${pts(ty.values)} ${xPct(n - 1)},95`} className="fill-brand-500/10" />
              )}
              {drawn.map((s) => (
                <polyline
                  key={s.name}
                  points={pts(s.values)}
                  fill="none"
                  className={s.kind === 'ty' ? 'stroke-brand-600' : s.kind === 'ly' ? 'stroke-brand-300' : 'stroke-gray-400'}
                  strokeWidth={(s.emphasis ? 0.75 : 0) + (s.kind === 'ty' ? 2.5 : s.kind === 'ly' ? 2 : 1.75)}
                  strokeDasharray={s.kind === 'required' ? '5 4' : undefined}
                  strokeLinejoin="round"
                  strokeLinecap="round"
                  vectorEffect="non-scaling-stroke"
                />
              ))}
              {hover !== null && (
                <line x1={xPct(hover)} x2={xPct(hover)} y1={4} y2={95} className="stroke-gray-300" vectorEffect="non-scaling-stroke" />
              )}
              {WEEKS.map((w, i) => (
                <rect key={w.week} x={xPct(i) - 6} y={0} width={12} height={100} fill="transparent" onMouseEnter={() => setHover(i)} />
              ))}
            </svg>

            {drawn.filter((s) => s.dots).map((s) => s.values.map((v, i) => (
              <span
                key={`${s.name}-${i}`}
                className="pointer-events-none absolute -translate-x-1/2 -translate-y-1/2"
                style={{ left: `${xPct(i)}%`, top: `${yPct(v)}%` }}
              >
                <span className={cx(
                  'block size-2.5 rounded-full shadow-sm',
                  s.kind === 'ty' ? 'border border-surface bg-brand-600' : 'border-2 border-brand-300 bg-brand-50',
                )} />
              </span>
            )))}

            {marker && (
              <span className="pointer-events-none absolute top-0.5 translate-x-1 rounded bg-brand-50 px-1.5 py-0.5 text-[10px] font-semibold whitespace-nowrap text-brand-700">
                {marker}
              </span>
            )}

            {hover !== null && (
              <div
                className="pointer-events-none absolute top-7 z-20 -translate-x-1/2 rounded-lg border border-gray-200 bg-surface px-2.5 py-1.5 text-[11px] whitespace-nowrap shadow-md"
                style={{ left: `${Math.min(78, Math.max(22, xPct(hover)))}%` }}
              >
                <div className="font-semibold text-gray-900">{WEEKS[hover].week} · {WEEKS[hover].date}</div>
                {drawn.map((s) => (
                  <div key={s.name} className="text-gray-600 tabular">{s.name} {label(s, hover)}</div>
                ))}
              </div>
            )}
          </div>
          <div className="relative mt-2 h-8">
            {WEEKS.map((w, i) => (
              <span
                key={w.week}
                className={cx(
                  'absolute top-0 flex flex-col text-[10.5px] leading-tight whitespace-nowrap',
                  i === 0 ? 'left-0 items-start' : i === n - 1 ? 'right-0 items-end' : '-translate-x-1/2 items-center',
                  i === 0 ? 'text-brand-700' : 'text-gray-500',
                )}
                style={i === 0 || i === n - 1 ? undefined : { left: `${xPct(i)}%` }}
              >
                <span className={i === 0 ? 'font-semibold' : undefined}>{w.week}</span>
                <span className={cx('text-[10px]', i === 0 ? 'text-brand-700' : 'text-gray-400')}>{w.date}</span>
              </span>
            ))}
          </div>
          </div>
        </div>
      </div>
    </div>
  )
}

function fmtK(n: number) {
  const abs = Math.abs(n)
  const sign = n < 0 ? '−' : ''
  if (abs >= 1000) return `${sign}£${(abs / 1000).toFixed(abs >= 10000 ? 0 : 1)}m`
  return `${sign}£${Math.round(abs)}k`
}

/* ----------------------------------- Pace ----------------------------------- */

const PACE_UP = '#16A34A'
const PACE_DOWN = '#E11D48'
const PACE_TOTAL = '#111827'

function signedK(n: number) {
  const sign = n > 0 ? '+' : n < 0 ? '−' : ''
  return `${sign}${Math.abs(Math.round(n))}`
}

/** Split a period total across its slots. The last slot absorbs the rounding. */
function paceSteps(seed: string, slots: string[], totalK: number) {
  if (!slots.length) return []
  const raw = slots.map((label) => {
    const n = (hash(seed + ':pacebar:' + label) % 17) - 6
    return n === 0 ? 1 : n
  })
  const sum = raw.reduce((a, b) => a + b, 0) || 1
  const steps = raw.map((n) => Math.round((n / sum) * totalK))
  steps[steps.length - 1] += totalK - steps.reduce((a, b) => a + b, 0)
  return steps
}

/** Revenue pace for the planning period, as a waterfall of the period's slots plus a total, then pace by location type. */
export function PaceChart({ seed, hotels, pacePts, baseline = 'ly', period = 'Feb 2027' }: { seed: string; hotels: EstateHotel[]; pacePts: number; baseline?: Baseline; period?: string }) {
  const slots = periodSlots(period).filter((slot) => slot !== '—')
  const labels = slots.length ? slots : ['Period']
  const rows = segmentRows(hotels)
  const totalK = Math.round(rows.reduce((sum, row) => sum + (baseline === 'fcst' ? row.t.revK : row.t.revLyK), 0))
  const steps = paceSteps(seed + period, labels, totalK)
  let run = 0
  const bars = steps.map((value, i) => {
    const from = run
    run += value
    return { label: labels[i], value, from, to: run }
  })
  const total = run
  const marks = [0, total, ...bars.flatMap((bar) => [bar.from, bar.to])]
  const rawLo = Math.min(...marks)
  const rawHi = Math.max(...marks)
  const rawSpan = rawHi - rawLo || 1
  const lo = rawLo - rawSpan * 0.08
  const hi = rawHi + rawSpan * 0.22
  const span = hi - lo
  const plot = 168
  const y = (value: number) => ((hi - value) / span) * plot
  const vs = baseline === 'fcst' ? 'vs forecast' : 'vs last year'
  const segments = rows
    .map((row) => ({ name: row.segment, k: Math.round(baseline === 'fcst' ? row.t.revK : row.t.revLyK) }))
    .sort((a, b) => Math.abs(b.k) - Math.abs(a.k))
  const widest = Math.max(...segments.map((row) => Math.abs(row.k)), 1)

  const column = (bar: { label: string; value: number; from: number; to: number }, tone: string, labelClass: string) => {
    const top = y(Math.max(bar.from, bar.to))
    const height = Math.max(3, Math.abs(y(bar.from) - y(bar.to)))
    return (
      <div key={bar.label} className="relative min-w-0 flex-1" style={{ height: plot }}>
        <span className={cx('absolute left-1/2 z-10 -translate-x-1/2 text-[11px] font-medium tabular', labelClass)} style={{ top: Math.max(0, bar.value >= 0 ? top - 16 : top + height + 2) }}>{signedK(bar.value)}</span>
        <span className="absolute inset-x-1 rounded-[3px]" style={{ top, height, background: tone }} />
      </div>
    )
  }

  return (
    <div>
      <div className="text-[15px] font-semibold leading-5 text-gray-900">Pace</div>
      <div className="mt-4 flex flex-wrap gap-8">
        <div>
          <div className={cx('text-[22px] font-semibold tracking-tight tabular', totalK >= 0 ? 'text-positive' : 'text-red-600')}>{fmtRev(totalK)}</div>
          <div className="text-xs text-gray-500">{periodLabel(period)}</div>
        </div>
        <div>
          <div className={cx('text-[22px] font-semibold tracking-tight tabular', pacePts >= 0 ? 'text-positive' : 'text-red-600')}>{fmtPts(pacePts)}</div>
          <div className="text-xs text-gray-500">pace position {vs}</div>
        </div>
      </div>
      <div className="mt-4 text-[11px] text-gray-400">£k</div>
      <div className="mt-1 rounded-xl border border-gray-200 bg-surface p-4">
        <div className="relative" style={{ height: plot }}>
          <span className="pointer-events-none absolute right-0 left-0 border-t border-gray-200" style={{ top: y(0) }} />
          <div className="absolute inset-0 flex gap-1">
            {bars.map((bar) => column(bar, bar.value >= 0 ? PACE_UP : PACE_DOWN, bar.value < 0 ? 'text-red-600' : 'text-positive'))}
            <span className="w-px flex-none bg-gray-100" />
            {column({ label: 'Total', value: total, from: 0, to: total }, PACE_TOTAL, 'text-gray-900')}
          </div>
        </div>
        <div className="mt-2 flex gap-1">
          {bars.map((bar) => <span key={bar.label} className="min-w-0 flex-1 truncate text-center text-[10px] leading-tight text-gray-400">{bar.label}</span>)}
          <span className="w-px flex-none" />
          <span className="min-w-0 flex-1 truncate text-center text-[10px] leading-tight text-gray-900">Total</span>
        </div>
      </div>

      <div className="mt-6 text-[15px] font-semibold leading-5 text-gray-900">Pace by segment, £k</div>
      <div className="mt-3 flex flex-col gap-2.5">
        {segments.map((row) => (
          <div key={row.name} className="grid grid-cols-[9.5rem_minmax(0,1fr)_4.5rem] items-center gap-3 text-[13px]">
            <span className="truncate text-gray-800">{row.name}</span>
            <span className="flex h-3.5 items-center">
              <span className="h-full rounded-[3px]" style={{ width: `${Math.max(2, (Math.abs(row.k) / widest) * 100)}%`, background: row.k < 0 ? PACE_DOWN : PACE_UP }} />
            </span>
            <span className={cx('text-right font-medium tabular', row.k < 0 ? 'text-red-600' : 'text-positive')}>{signedK(row.k)}</span>
          </div>
        ))}
      </div>
    </div>
  )
}

/* --------------------------------- Flex rate -------------------------------- */

export function FlexChart({ seed, flexYoY, baseline = 'ly' }: { seed: string; flexYoY: number; baseline?: Baseline }) {
  const n = WEEKS.length
  const base = 118 + (hash(seed + 'adr') % 28)
  const ly = around(seed, 'flex-ly', n, base, 14).map((v) => Math.round(v))
  const current = around(seed, 'flex-ty', n, base * (1 + flexYoY / 100), 10).map((v) => Math.round(v))
  const target = around(seed, 'flex-tg', n, base * (1 + flexYoY / 250), 8).map((v, i) => {
    const rounded = Math.round(v)
    if (Math.abs(rounded - current[i]) >= 6) return rounded
    return current[i] + (rounded >= current[i] ? 8 : -8)
  })
  const fcst = baseline === 'fcst'
  return (
    <CurveChart
      title="Flex rate"
      format={(v) => `£${Math.round(v)}`}
      minSpan={16}
      marker={`This week · £${current[0]}`}
      series={[
        { name: 'Target', values: target, kind: 'required', dots: true, emphasis: fcst },
        { name: 'Flex rate last year', values: ly, kind: 'ly', emphasis: !fcst },
        { name: 'Current position', values: current, kind: 'ty', dots: true },
      ]}
    />
  )
}

/* ---------------------------------- Revenue --------------------------------- */

export function RevenueChart({ seed, t, baseline = 'ly' }: { seed: string; t: Trading; baseline?: Baseline }) {
  const n = WEEKS.length
  const weekly = Math.max(24, Math.round((Math.abs(t.revK) || 80) / 6))
  const forecast = around(seed, 'rev-fc', n, weekly, weekly * 0.14).map((v) => Math.max(8, Math.round(v)))
  const lyFactor = 1.1 + (hash(seed + 'lyf') % 8) / 100
  const ly = around(seed, 'rev-ly', n, weekly * lyFactor, weekly * 0.12).map((v) => Math.max(8, Math.round(v)))
  const bookedFactor = 0.72 + (hash(seed + 'bk') % 16) / 100
  const booked = around(seed, 'rev-bk', n, weekly * bookedFactor, weekly * 0.1).map((v) => Math.max(4, Math.round(v)))
  const bookedPct = Math.round((booked[0] / forecast[0]) * 100)
  const fcst = baseline === 'fcst'
  const lyGap = booked[0] - ly[0]
  return (
    <CurveChart
      title="Revenue"
      format={fmtK}
      minSpan={Math.max(8, weekly * 0.2)}
      marker={fcst ? `Booked · ${bookedPct}%` : `vs last year · ${fmtK(lyGap)}`}
      series={[
        { name: 'Revenue vs forecast', values: forecast, kind: 'required', emphasis: fcst, format: (v, i) => `${fmtK(v)} forecast · ${fmtK(booked[i] - v)}` },
        { name: 'Revenue vs last year', values: ly, kind: 'ly', emphasis: !fcst, format: (v, i) => `${fmtK(v)} · ${fmtK(booked[i] - v)} vs last year` },
        {
          name: `Booked revenue · ${bookedPct}%`,
          values: booked,
          kind: 'ty',
          format: (v, i) => `${fmtK(v)} · ${Math.round((v / forecast[i]) * 100)}%`,
        },
      ]}
    />
  )
}

/* --------------------------------- Off model -------------------------------- */

/** Days before the stay, left to right, ending on the stay itself. */
const LEAD_DAYS = [90, 80, 70, 60, 50, 42, 35, 28, 21, 14, 10, 7, 4, 2, 0]
/** The hand-drawn risk shape: a volume dip, a rate spike, then flat into the stay. Positive leans rate. */
const RISK_SHAPE = [0.06, -0.06, -0.3, -0.46, -0.2, 0.08, 0.4, 0.74, 1, 0.9, 0.74, 0.78, 0.77, 0.76, 0.75]

const OVER = '#2F62B3'
const CORRECT = '#C5CAD3'
const UNDER = '#B3600A'

function riskSeries(seed: string) {
  return RISK_SHAPE.map((v, i) => {
    const nudge = hotelsQuiet(seed, i)
    return Math.max(-1, Math.min(1, Math.round((v + nudge) * 100) / 100))
  })
}

function hotelsQuiet(seed: string, i: number) {
  return ((hash(seed + ':risk:' + i) % 9) - 4) / 50
}

function contradictionMix(seed: string, risk: number, i: number) {
  const n = hash(seed + ':mix:' + i)
  let over = Math.round(16 + Math.max(0, risk) * 22 + (n % 5) - 2)
  let under = Math.round(12 + Math.max(0, -risk) * 20 + ((n >> 3) % 5) + i * 0.45)
  over = Math.max(8, Math.min(38, over))
  under = Math.max(8, Math.min(38, under))
  let correct = 100 - over - under
  if (correct < 30) {
    const spare = 30 - correct
    if (over >= under) over -= spare
    else under -= spare
    correct = 30
  }
  return { over, correct, under }
}

function dayLabel(day: number) {
  return day === 0 ? 'Stay' : String(day)
}

/** Risk against days to stay, then a separate contradictions stack. The two plots do not share a drawing. */
export function OffModelChart({ seed, hotels, t }: { seed: string; hotels: EstateHotel[]; t: Trading }) {
  const quiet = hotels.length <= 1
  const risk = riskSeries(seed + (quiet ? ':one' : '')).map((v) => (quiet ? Math.round(v * 0.35 * 100) / 100 : v))
  const mixes = risk.map((v, i) => contradictionMix(seed, v, i))
  const [hoverRisk, setHoverRisk] = useState<number | null>(null)
  const [hoverBar, setHoverBar] = useState<number | null>(null)
  const n = LEAD_DAYS.length
  const x = (i: number) => (n === 1 ? 50 : (i / (n - 1)) * 100)
  const y = (v: number) => 50 - v * 38
  const line = risk.map((v, i) => `${x(i)},${y(v)}`).join(' ')
  const ticks = LEAD_DAYS.map((day, i) => ({ day, i })).filter(({ day }) => [90, 60, 30, 14, 7, 0].includes(day))
  const lean = (v: number) => (v > 0.08 ? 'Rate' : v < -0.08 ? 'Volume' : 'On model')

  return (
    <div>
      <div>
        <div className="text-[15px] font-semibold leading-5 text-gray-900">Off model</div>
      </div>

      <div className="mt-5 rounded-xl border border-gray-200 bg-surface p-4">
        <div className="flex gap-2">
          <div className="relative flex h-40 w-14 flex-none items-center">
            <span className="absolute left-0 top-1/2 -translate-y-1/2 -rotate-90 text-[11px] text-gray-400">Risk</span>
            <span className="ml-auto flex h-full flex-col justify-between py-1 text-right text-[11px] text-gray-400">
              <span>Rate</span>
              <span>Volume</span>
            </span>
          </div>
          <div className="min-w-0 flex-1">
            <div className="relative h-40" onMouseLeave={() => setHoverRisk(null)}>
              <svg viewBox="0 0 100 100" preserveAspectRatio="none" className="h-full w-full overflow-visible">
                <line x1={0} x2={100} y1={50} y2={50} className="stroke-gray-200" strokeDasharray="4 3" vectorEffect="non-scaling-stroke" />
                <polyline points={line} fill="none" className="stroke-gray-900" strokeWidth={1.75} strokeLinejoin="round" strokeLinecap="round" vectorEffect="non-scaling-stroke" />
                {hoverRisk !== null && <line x1={x(hoverRisk)} x2={x(hoverRisk)} y1={8} y2={92} className="stroke-gray-300" vectorEffect="non-scaling-stroke" />}
                {LEAD_DAYS.map((day, i) => (
                  <rect key={day} x={x(i) - 3.4} y={0} width={6.8} height={100} fill="transparent" onMouseEnter={() => setHoverRisk(i)} />
                ))}
              </svg>
              {hoverRisk !== null && (
                <div className="pointer-events-none absolute top-2 z-20 -translate-x-1/2 rounded-lg border border-gray-200 bg-surface px-2.5 py-1.5 text-[11px] leading-4 whitespace-nowrap text-gray-600 shadow-md" style={{ left: `${Math.min(78, Math.max(18, x(hoverRisk)))}%` }}>
                  <div className="font-medium text-gray-900">{dayLabel(LEAD_DAYS[hoverRisk])}{LEAD_DAYS[hoverRisk] === 0 ? '' : ' days to stay'}</div>
                  <div>{lean(risk[hoverRisk])}</div>
                </div>
              )}
            </div>
            <div className="relative mt-2 h-4">
              {ticks.map(({ day, i }) => (
                <span key={day} className={cx('absolute top-0 text-[11px] text-gray-400 tabular', i === 0 ? 'left-0' : i === n - 1 ? 'right-0' : '-translate-x-1/2')} style={i === 0 || i === n - 1 ? undefined : { left: `${x(i)}%` }}>{dayLabel(day)}</span>
              ))}
            </div>
            <div className="mt-1 text-center text-[11px] text-gray-400">Days to stay</div>
          </div>
        </div>
      </div>

      <div className="mt-4">
        <div className="text-[15px] font-semibold leading-5 text-gray-900">Contradictions</div>
      </div>
      <div className="mt-3 rounded-xl border border-gray-200 bg-surface p-4">
        <div className="flex gap-2">
          <div className="flex h-28 w-11 flex-none flex-col justify-between py-0.5 text-right text-[11px] text-gray-400 tabular">
            <span>100%</span>
            <span>50%</span>
            <span>0%</span>
          </div>
          <div className="min-w-0 flex-1">
            <div className="relative flex h-28 items-end gap-[3px]" onMouseLeave={() => setHoverBar(null)}>
              {mixes.map((mix, i) => (
                <button key={LEAD_DAYS[i]} type="button" onMouseEnter={() => setHoverBar(i)} onFocus={() => setHoverBar(i)} className="flex h-full min-w-0 flex-1 cursor-pointer flex-col overflow-hidden rounded-[3px]" aria-label={`${dayLabel(LEAD_DAYS[i])}: ${mix.over}% overpriced, ${mix.correct}% priced correctly, ${mix.under}% underpriced`}>
                  <span style={{ flex: `${mix.over} 0 0`, background: OVER }} />
                  <span style={{ flex: `${mix.correct} 0 0`, background: CORRECT }} />
                  <span style={{ flex: `${mix.under} 0 0`, background: UNDER }} />
                </button>
              ))}
              {hoverBar !== null && (
                <div className="pointer-events-none absolute bottom-full z-20 mb-1.5 -translate-x-1/2 rounded-lg border border-gray-200 bg-surface px-2.5 py-1.5 text-[11px] leading-4 whitespace-nowrap text-gray-600 shadow-md" style={{ left: `${((hoverBar + 0.5) / n) * 100}%` }}>
                  <div className="font-medium text-gray-900">{dayLabel(LEAD_DAYS[hoverBar])}{LEAD_DAYS[hoverBar] === 0 ? '' : ' days to stay'}</div>
                  <div>Overpriced {mixes[hoverBar].over}%</div>
                  <div>Priced correctly {mixes[hoverBar].correct}%</div>
                  <div>Underpriced {mixes[hoverBar].under}%</div>
                </div>
              )}
            </div>
            <div className="relative mt-2 h-4">
              {ticks.map(({ day, i }) => (
                <span key={day} className={cx('absolute top-0 text-[11px] text-gray-400 tabular', i === 0 ? 'left-0' : i === n - 1 ? 'right-0' : '-translate-x-1/2')} style={i === 0 || i === n - 1 ? undefined : { left: `${x(i)}%` }}>{dayLabel(day)}</span>
              ))}
            </div>
          </div>
        </div>
        <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1.5 text-[11px] text-gray-500">
          <span className="inline-flex items-center gap-1.5"><span className="size-2 rounded-[2px]" style={{ background: OVER }} />Overpriced</span>
          <span className="inline-flex items-center gap-1.5"><span className="size-2 rounded-[2px]" style={{ background: CORRECT }} />Priced correctly</span>
          <span className="inline-flex items-center gap-1.5"><span className="size-2 rounded-[2px]" style={{ background: UNDER }} />Underpriced</span>
        </div>
      </div>
    </div>
  )
}
