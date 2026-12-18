import { useState, type ReactNode } from 'react'
import { hash } from '../flow'
import type { Baseline } from '../data'
import { fmtPts, type Trading } from '../insights'
import type { EstateHotel } from '../flow'
import { TODAY, tradingWeeks } from '../period'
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
  note: string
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
          <div className="mt-1.5 text-xs text-gray-500">{note}</div>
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

export function PaceChart({ seed, paceYoY, baseline = 'ly' }: { seed: string; hotels: EstateHotel[]; paceYoY: number; baseline?: Baseline }) {
  const n = WEEKS.length
  const ty = around(seed, 'pace-ty', n, paceYoY, 1.1).map((v) => Math.round(v * 10) / 10)
  const ly = around(seed, 'pace-ly', n, 0, 0.55).map((v) => Math.round(v * 10) / 10)
  const required = around(seed, 'pace-rq', n, paceYoY * 0.35, 0.35).map((v) => Math.round(v * 10) / 10)
  const fcst = baseline === 'fcst'
  return (
    <CurveChart
      title={fcst ? 'Pace vs forecast' : 'Pace vs last year'}
      note={fcst ? 'Headline scores pickup against the required pace. Last year stays on the chart.' : 'Headline scores pickup against last year. The required pace stays on the chart.'}
      format={fmtPts}
      axisFormat={(v) => (Math.abs(v) < 0.05 ? '0' : `${v > 0 ? '+' : '−'}${Math.abs(v).toFixed(1)}`)}
      minSpan={4}
      marker={`This week · ${fmtPts(ty[0])}`}
      series={[
        { name: 'Required pace', values: required, kind: 'required', emphasis: fcst },
        { name: 'Pace last year', values: ly, kind: 'ly', emphasis: !fcst },
        { name: 'Pace this year', values: ty, kind: 'ty' },
      ]}
    />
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
      note={fcst ? 'Headline scores the current position against the target. Last year stays on the chart.' : 'Headline scores the current position against last year. The target stays on the chart.'}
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
      note={fcst ? 'Headline scores booked revenue against the forecast. Last year stays on the chart.' : 'Headline scores booked revenue against last year. The forecast stays on the chart.'}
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

export function OffModelChart({ seed, hotels, t }: { seed: string; hotels: EstateHotel[]; t: Trading }) {
  const n = WEEKS.length
  const amp = hotels.length <= 1 ? 0 : Math.max(3, t.offPct * 0.22)
  const off = around(seed, 'off', n, t.offPct, amp).map((v) => Math.max(0, Math.min(100, Math.round(v))))
  const volShare = t.offVolume + t.offRate === 0 ? 0 : t.offVolume / (t.offVolume + t.offRate)
  const volume = off.map((v) => Math.round(v * volShare))
  const rate = off.map((v, i) => Math.max(0, v - volume[i]))
  return (
    <CurveChart
      title="Off model"
      note="Share of hotels adjusted off the model, split into volume and rate, by trading week."
      format={(v) => `${Math.round(v)}%`}
      minSpan={20}
      marker={`This week · ${off[0]}%`}
      series={[
        { name: 'Rate', values: rate, kind: 'required' },
        { name: 'Volume', values: volume, kind: 'ly' },
        { name: 'Off model', values: off, kind: 'ty' },
      ]}
    />
  )
}
