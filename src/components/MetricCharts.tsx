import { useId, useState } from 'react'
import { hash } from '../flow'
import { fmtPct, fmtPts, segmentOf, segmentRows, type Trading } from '../insights'
import type { EstateHotel } from '../flow'
import { cx } from './ui'

const WEEKS = ['FW42', '43', '44', '45', '46', '47', '48', '49']
const SELECTED = 4
const VB_W = 640
const PAD_L = 76
const PAD_R = 16
const PLOT_W = VB_W - PAD_L - PAD_R

const moneyTone = (n: number) => (n > 0 ? 'text-positive' : n < 0 ? 'text-red-600' : 'text-gray-900')

/** £ thousands as £0.44m once the figure is large enough to read that way. */
function fmtChartRev(thousands: number) {
  const sign = thousands >= 0 ? '+' : '−'
  const abs = Math.abs(thousands)
  if (abs >= 100) return `${sign}£${(abs / 1000).toFixed(2)}m`
  if (abs >= 10) return `${sign}£${Math.round(abs)}k`
  return `${sign}£${abs.toFixed(1)}k`
}

function niceStep(span: number) {
  const raw = span / 3 || 1
  const pow = Math.pow(10, Math.floor(Math.log10(raw)))
  const n = raw / pow
  const f = n < 1.5 ? 1 : n < 3.5 ? 2 : n < 7.5 ? 5 : 10
  return f * pow
}

function axisMoney(n: number) {
  if (Math.abs(n) < 0.5) return '£0'
  const sign = n > 0 ? '+' : '−'
  const abs = Math.abs(n)
  if (abs >= 1000) return `${sign}£${(abs / 1000).toFixed(abs >= 10000 ? 0 : 1)}m`
  return `${sign}£${Math.round(abs)}k`
}

/** Split a total across named parts. The smallest part flips sign when there are several, so the bars still add up. */
function splitSigned(names: string[], weights: number[], total: number, seed: string) {
  const sumW = weights.reduce((a, b) => a + b, 0) || 1
  const parts = weights.map((w) => Math.round((total * w) / sumW))
  parts[0] += total - parts.reduce((a, b) => a + b, 0)
  if (parts.length >= 3 && parts.every((p) => p >= 0) && hash(seed + 'flip') % 2 === 0) {
    const last = parts.length - 1
    const cut = Math.max(1, Math.round(Math.abs(parts[last]) * 0.55 + Math.abs(total) * 0.04))
    parts[0] += parts[last] + cut
    parts[last] = -cut
  }
  return names.map((name, i) => ({ name, value: parts[i] }))
}

function WeekShade({ top, height }: { top: number; height: number }) {
  const step = PLOT_W / (WEEKS.length - 1)
  const shadeW = step * (SELECTED - 1) + step * 0.45
  return (
    <g>
      <rect x={PAD_L} y={top} width={shadeW} height={height} className="fill-gray-100" />
      <text x={PAD_L + shadeW / 2} y={top + 14} textAnchor="middle" className="fill-gray-500 text-[11px]">Selected FW42–45</text>
    </g>
  )
}

function PeriodTicks({ y }: { y: number }) {
  const x = (i: number) => PAD_L + (i / (WEEKS.length - 1)) * PLOT_W
  return (
    <g className="fill-gray-400 text-[11px]">
      <text x={(x(1) + x(2)) / 2} y={y} textAnchor="middle">P11</text>
      <text x={(x(5) + x(6)) / 2} y={y} textAnchor="middle">P12</text>
    </g>
  )
}

/* ----------------------------------- Pace ----------------------------------- */

export function PaceChart({ seed, hotels, paceYoY }: { seed: string; hotels: EstateHotel[]; paceYoY: number }) {
  const days = ['Sat 5', 'Sun 6', 'Mon 7', 'Tue 8', 'Wed 9', 'Thu 10', 'Fri 11']
  const sign = hash(seed + 'pace-sign') % 5 === 0 ? -1 : 1
  const total = sign * Math.max(24, Math.round(hotels.length * (3.4 + (hash(seed + 'pace-scale') % 16) / 10)))
  const shape = [0.27, 0.18, -0.09, 0.34, 0.14, -0.07, 0.23]
  const deltas = shape.map((s) => Math.round(total * s))
  deltas[3] += total - deltas.reduce((a, b) => a + b, 0)

  const rows = segmentRows(hotels)
  const ranked = [...rows].sort((a, b) => b.hotels.length - a.hotels.length)
  const top = ranked.slice(0, 4)
  const rest = ranked.slice(4)
  const names = [...top.map((r) => r.segment), ...(rest.length ? ['Other'] : [])]
  const weights = [
    ...top.map((r) => r.hotels.length * (0.7 + (hash(seed + r.segment) % 60) / 100)),
    ...(rest.length ? [rest.reduce((a, r) => a + r.hotels.length, 0) * 0.5] : []),
  ]
  const segments = splitSigned(names, weights, total, seed).sort((a, b) => b.value - a.value)
  const maxSeg = Math.max(...segments.map((s) => Math.abs(s.value)), 1)

  const points = deltas.reduce<number[]>((acc, v) => { acc.push((acc.at(-1) ?? 0) + v); return acc }, [0])
  const domain = [...points, 0]
  const min = Math.min(...domain)
  const max = Math.max(...domain)
  const topPad = 28
  const baseY = 132
  const plotH = 96
  const y = (v: number) => topPad + ((max - v) / (max - min || 1)) * plotH
  const slot = PLOT_W / 8

  return (
    <div>
      <div className="text-[15px] font-semibold leading-5 text-gray-900">Pace</div>
      <p className="mt-1.5 text-xs text-gray-500">Revenue pace across the last 7 snapshots, and where it comes from.</p>
      <div className="mt-4 flex flex-wrap gap-8">
        <div>
          <div className={cx('text-[28px] leading-none font-semibold tracking-tight tabular', moneyTone(total))}>{fmtChartRev(total)}</div>
          <div className="mt-1 text-xs text-gray-500">last 7 snapshots</div>
        </div>
        <div>
          <div className="text-[28px] leading-none font-semibold tracking-tight text-gray-900 tabular">{fmtPts(paceYoY)}</div>
          <div className="mt-1 text-xs text-gray-500">pace position vs last year</div>
        </div>
      </div>
      <div className="mt-4 text-[11px] text-gray-400">£k per snapshot</div>
      <svg viewBox={`0 0 ${VB_W} 168`} className="mt-1 w-full">
        <line x1={PAD_L} x2={VB_W - PAD_R} y1={y(0)} y2={y(0)} className="stroke-gray-200" strokeWidth={1} />
        {deltas.map((v, i) => {
          const y0 = points[i]
          const y1 = points[i + 1]
          const topY = y(Math.max(y0, y1))
          const h = Math.max(2, Math.abs(y(y0) - y(y1)))
          const x = PAD_L + i * slot + slot * 0.22
          const w = slot * 0.56
          return (
            <g key={days[i]}>
              <rect x={x} y={topY} width={w} height={h} rx={2} className={v >= 0 ? 'fill-emerald-600' : 'fill-red-600'} />
              <text x={x + w / 2} y={topY - 6} textAnchor="middle" className="fill-gray-700 text-[11px] font-medium">{v >= 0 ? `+${v}` : `−${Math.abs(v)}`}</text>
              <text x={x + w / 2} y={baseY + 16} textAnchor="middle" className="fill-gray-500 text-[11px]">{days[i]}</text>
            </g>
          )
        })}
        {(() => {
          const x = PAD_L + 7 * slot + slot * 0.18
          const w = slot * 0.64
          const topY = y(Math.max(0, total))
          const h = Math.max(2, Math.abs(y(0) - y(total)))
          return (
            <g>
              <rect x={x} y={topY} width={w} height={h} rx={2} className="fill-gray-900" />
              <text x={x + w / 2} y={topY - 6} textAnchor="middle" className="fill-gray-900 text-[11px] font-semibold">{total >= 0 ? `+${total}` : `−${Math.abs(total)}`}</text>
              <text x={x + w / 2} y={baseY + 16} textAnchor="middle" className="fill-gray-500 text-[11px]">Total</text>
            </g>
          )
        })()}
      </svg>
      <div className="mt-6 text-[13px] font-semibold text-gray-900">Pace by segment, £k</div>
      <div className="mt-3 flex flex-col gap-2.5">
        {segments.map((s) => (
          <div key={s.name} className="grid grid-cols-[140px_minmax(0,1fr)_64px] items-center gap-3">
            <span className="truncate text-[13px] text-gray-700">{s.name}</span>
            <span className="flex h-3.5 overflow-hidden rounded-sm bg-gray-50">
              <span className={cx('h-full rounded-sm', s.value >= 0 ? 'bg-emerald-600' : 'bg-red-600')} style={{ width: `${(Math.abs(s.value) / maxSeg) * 100}%` }} />
            </span>
            <span className={cx('text-right text-[13px] font-medium tabular', s.value >= 0 ? 'text-gray-900' : 'text-red-600')}>{s.value >= 0 ? `+${s.value}` : `−${Math.abs(s.value)}`}</span>
          </div>
        ))}
      </div>
    </div>
  )
}

/* --------------------------------- Flex rate -------------------------------- */

export function FlexChart({ seed, flexYoY }: { seed: string; flexYoY: number }) {
  const base = 118 + (hash(seed + 'adr') % 24)
  const shape = [0.84, 0.89, 0.97, 1, 0.9, 0.845, 0.825, 0.815]
  const ly = shape.map((s, i) => Math.round(base * s + ((hash(seed + 'ly' + i) % 5) - 2)))
  const factor = 1 + flexYoY / 100
  const ty = ly.map((v, i) => (i < SELECTED ? Math.round(v * factor) : Math.round(v * (1 + flexYoY / 180) + ((hash(seed + 'ty' + i) % 5) - 2))))
  const avg = Math.round(ty.slice(0, SELECTED).reduce((a, b) => a + b, 0) / SELECTED)
  const all = [...ly, ...ty]
  const min = Math.min(...all) - 6
  const max = Math.max(...all) + 8
  const plotTop = 28
  const plotH = 150
  const y = (v: number) => plotTop + ((max - v) / (max - min || 1)) * plotH
  const x = (i: number) => PAD_L + (i / (WEEKS.length - 1)) * PLOT_W
  const line = (d: number[]) => d.map((v, i) => `${x(i)},${y(v)}`).join(' ')
  const peak = ty.slice(0, SELECTED).reduce((best, v, i, arr) => (v > arr[best] ? i : best), 0)
  const ticks = [Math.round(min + 4), Math.round((min + max) / 2), Math.round(max - 6)]

  return (
    <div>
      <div className="text-[15px] font-semibold leading-5 text-gray-900">Flex rate</div>
      <p className="mt-1.5 text-xs text-gray-500">Average flex rate this year vs last year, by financial week.</p>
      <div className="mt-4 flex flex-wrap gap-8">
        <div>
          <div className={cx('text-[28px] leading-none font-semibold tracking-tight tabular', moneyTone(flexYoY))}>{fmtPct(flexYoY)}</div>
          <div className="mt-1 text-xs text-gray-500">vs last year, FW42–45</div>
        </div>
        <div>
          <div className="text-[28px] leading-none font-semibold tracking-tight text-gray-900 tabular">£{avg}</div>
          <div className="mt-1 text-xs text-gray-500">average flex rate, FW42–45</div>
        </div>
      </div>
      <svg viewBox={`0 0 ${VB_W} 240`} className="mt-3 w-full">
        <WeekShade top={plotTop} height={plotH} />
        {ticks.map((v) => (
          <g key={v}>
            <line x1={PAD_L} x2={VB_W - PAD_R} y1={y(v)} y2={y(v)} className="stroke-gray-200" strokeWidth={1} />
            <text x={PAD_L - 8} y={y(v) + 4} textAnchor="end" className="fill-gray-400 text-[11px]">£{v}</text>
          </g>
        ))}
        <polyline points={line(ly)} fill="none" className="stroke-gray-400" strokeWidth={2} strokeLinejoin="round" strokeLinecap="round" />
        <polyline points={line(ty)} fill="none" className="stroke-gray-900" strokeWidth={2.25} strokeLinejoin="round" strokeLinecap="round" />
        <text x={x(peak)} y={y(ty[peak]) - 10} textAnchor="middle" className="fill-gray-700 text-[12px]">New Year</text>
        {WEEKS.map((w, i) => (
          <text key={w} x={x(i)} y={plotTop + plotH + 22} textAnchor="middle" className="fill-gray-500 text-[11px]">{w}</text>
        ))}
        <PeriodTicks y={plotTop + plotH + 40} />
      </svg>
      <div className="mt-1 flex flex-wrap items-center gap-x-5 gap-y-1 text-xs text-gray-600">
        <span className="flex items-center gap-2"><span className="h-0.5 w-5 bg-gray-900" />This year</span>
        <span className="flex items-center gap-2"><span className="h-0.5 w-5 bg-gray-400" />Last year</span>
        <span className="text-gray-500">Weeks beyond FW45 are the rate on sale now</span>
      </div>
    </div>
  )
}

/* ---------------------------------- Revenue --------------------------------- */

export function RevenueChart({ seed, t }: { seed: string; t: Trading }) {
  const selectedTotal = Math.round(t.revK * 0.62) || (hash(seed + 'rev0') % 2 ? -80 : 40)
  const barShape = [0.18, 0.16, 0.4, 0.26]
  const barsSelected = barShape.map((s) => Math.round(selectedTotal * s))
  barsSelected[2] += selectedTotal - barsSelected.reduce((a, b) => a + b, 0)
  const fade = [0.42, 0.28, 0.18, 0.08]
  const barsProjected = fade.map((s, i) => Math.round(selectedTotal * s * (hash(seed + 'pj' + i) % 3 === 0 ? 0.4 : 1)))
  const bars = [...barsSelected, ...barsProjected]
  const yoyTotal = Math.round(t.revK * -0.28 + (hash(seed + 'yoy') % 80) + t.flexYoY * 12)
  const yoyShape = [-0.2, -0.08, 0.42, 0.86, 0.55, 0.28, 0.1, 0]
  const selectedWeight = yoyShape.slice(0, SELECTED).reduce((a, b) => a + b, 0) || 1
  const yoy = yoyShape.map((s, i) => (i < SELECTED ? Math.round((yoyTotal * s) / selectedWeight) : Math.round(yoyTotal * s * 0.35)))
  yoy[SELECTED - 1] += yoyTotal - yoy.slice(0, SELECTED).reduce((a, b) => a + b, 0)
  const selectedYoy = yoy.slice(0, SELECTED).reduce((a, b) => a + b, 0)
  const selectedSum = barsSelected.reduce((a, b) => a + b, 0)

  const all = [...bars, ...yoy, 0]
  const min = Math.min(...all)
  const max = Math.max(...all)
  const pad = Math.max(10, (max - min) * 0.18)
  const lo = min - pad
  const hi = max + pad
  const plotTop = 22
  const plotH = 150
  const y = (v: number) => plotTop + ((hi - v) / (hi - lo || 1)) * plotH
  const slot = PLOT_W / WEEKS.length
  const step = niceStep(hi - lo)
  const tickStart = Math.ceil(lo / step) * step
  const ticks: number[] = []
  for (let v = tickStart; v <= hi + step * 0.01; v += step) ticks.push(Math.round(v))

  return (
    <div>
      <div className="text-[15px] font-semibold leading-5 text-gray-900">Revenue</div>
      <p className="mt-1.5 text-xs text-gray-500">Weekly gap to forecast, with the gap to last year, by financial week.</p>
      <div className="mt-4 flex flex-wrap gap-8">
        <div>
          <div className={cx('text-[28px] leading-none font-semibold tracking-tight tabular', moneyTone(selectedSum))}>{fmtChartRev(selectedSum)}</div>
          <div className="mt-1 text-xs text-gray-500">vs forecast, FW42–45</div>
        </div>
        <div>
          <div className={cx('text-[28px] leading-none font-semibold tracking-tight tabular', moneyTone(selectedYoy))}>{fmtChartRev(selectedYoy)}</div>
          <div className="mt-1 text-xs text-gray-500">vs last year, FW42–45</div>
        </div>
      </div>
      <svg viewBox={`0 0 ${VB_W} 230`} className="mt-3 w-full">
        <WeekShade top={plotTop} height={plotH} />
        {ticks.map((v) => (
          <g key={v}>
            <line x1={PAD_L} x2={VB_W - PAD_R} y1={y(v)} y2={y(v)} className={v === 0 ? 'stroke-gray-300' : 'stroke-gray-100'} strokeWidth={1} />
            <text x={PAD_L - 8} y={y(v) + 4} textAnchor="end" className="fill-gray-400 text-[11px]">{axisMoney(v)}</text>
          </g>
        ))}
        {bars.map((v, i) => {
          const top = y(Math.max(0, v))
          const h = Math.max(1.5, Math.abs(y(0) - y(v)))
          const projected = i >= SELECTED
          return <rect key={WEEKS[i]} x={PAD_L + i * slot + slot * 0.22} y={top} width={slot * 0.56} height={h} rx={1.5} className={projected ? 'fill-rose-300' : v >= 0 ? 'fill-emerald-600' : 'fill-red-600'} />
        })}
        <polyline points={yoy.map((v, i) => `${PAD_L + i * slot + slot / 2},${y(v)}`).join(' ')} fill="none" className="stroke-gray-900" strokeWidth={2.25} strokeLinejoin="round" strokeLinecap="round" />
        {WEEKS.map((w, i) => (
          <text key={w} x={PAD_L + i * slot + slot / 2} y={plotTop + plotH + 22} textAnchor="middle" className="fill-gray-500 text-[11px]">{w}</text>
        ))}
        <PeriodTicks y={plotTop + plotH + 40} />
      </svg>
      <div className="mt-1 flex flex-wrap items-center gap-x-5 gap-y-1 text-xs text-gray-600">
        <span className="flex items-center gap-2"><span className="size-2.5 rounded-sm bg-red-600" />Gap to forecast (£k)</span>
        <span className="flex items-center gap-2"><span className="h-0.5 w-5 bg-gray-900" />Gap to last year (£k)</span>
        <span className="flex items-center gap-2"><span className="size-2.5 rounded-sm bg-rose-300" />Projected at current course</span>
      </div>
    </div>
  )
}

/* --------------------------------- Off model -------------------------------- */

type OffMode = 'week' | 'window'

function dialAt(t: number, bias: number) {
  const volume = t < 0.4 ? -0.25 - t * 0.7 : t < 0.58 ? -0.55 + ((t - 0.4) / 0.18) * 1.45 : t < 0.8 ? 0.9 : 0.9 * (1 - (t - 0.8) / 0.2)
  const rate = t < 0.5 ? 0.38 + Math.sin(t * 9) * 0.08 : t < 0.74 ? 0.78 : Math.max(0, 0.78 * (1 - (t - 0.74) / 0.16))
  const mix = (bias + 1) / 2
  return volume * (1 - mix) + rate * mix
}

function nightStacks(n: number, bias: number, seed: string) {
  return Array.from({ length: n }, (_, i) => {
    const t = n === 1 ? 0 : i / (n - 1)
    const h = hash(seed + 'stk' + i)
    const above = bias >= 0
      ? Math.round(10 + (1 - t) * 48 * Math.max(bias, 0.15) + (h % 8))
      : t > 0.48 ? Math.round(6 + (h % 14)) : 0
    const below = bias >= 0 ? Math.round(12 + (h % 6)) : Math.round((t < 0.45 ? 26 : 14) + (h % 7))
    let a = Math.max(0, Math.min(58, above))
    let b = Math.max(8, Math.min(36, below))
    if (a + b > 92) {
      const scale = 92 / (a + b)
      a = Math.round(a * scale)
      b = Math.round(b * scale)
    }
    return { above: a, below: b, at: 100 - a - b }
  })
}

export function OffModelChart({ seed, hotels, t }: { seed: string; hotels: EstateHotel[]; t: Trading }) {
  const [mode, setMode] = useState<OffMode>('window')
  const segs = [...new Set(hotels.map((h) => segmentOf(h)))]
  const scope = hotels.length === 1 ? hotels[0].name : segs.length === 1 ? segs[0] : null
  const adjusted = t.offVolume + t.offRate
  const bias = (t.offRate - t.offVolume) / Math.max(1, adjusted)
  const leans = [
    { n: t.offVolume, label: 'volume-leaning', tone: 'text-emerald-600' },
    { n: t.offRate, label: 'rate-leaning', tone: 'text-violet-600' },
  ].sort((a, b) => b.n - a.n)
  const buckets = mode === 'week' ? 8 : 16
  const sampleCount = mode === 'week' ? 8 : 24
  const samples = Array.from({ length: sampleCount }, (_, i) => dialAt(i / (sampleCount - 1), bias))
  const stacks = nightStacks(buckets, bias, seed + mode)
  const hatchId = useId().replace(/:/g, '')
  const plotTop = 28
  const plotH = 108
  const mid = plotTop + plotH / 2
  const y = (v: number) => mid - v * (plotH / 2 - 8)
  const x = (i: number, n: number) => PAD_L + (n === 1 ? PLOT_W / 2 : (i / (n - 1)) * PLOT_W)
  const shadeFrac = mode === 'week' ? 0.5 : 0.2
  const labels = mode === 'week' ? WEEKS : ['0', '60', '120', '180', '240', '300', '365']

  return (
    <div>
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <div className="text-[15px] font-semibold leading-5 text-gray-900">{scope ? `${scope}: dial position and contradictions` : 'Off model'}</div>
          {!scope && <p className="mt-1.5 text-xs text-gray-500">Dial position and contradictions for the hotels in view, over the booking window.</p>}
        </div>
        {scope && (
          <div className="flex h-8 flex-none items-center rounded-full bg-gray-100 p-0.5">
            {([['week', 'By financial week'], ['window', 'By booking window']] as const).map(([k, label]) => (
              <button key={k} onClick={() => setMode(k)} className={cx('h-7 cursor-pointer rounded-full px-3 text-[13px] font-medium', mode === k ? 'bg-surface text-gray-900 shadow-sm' : 'text-gray-500')}>{label}</button>
            ))}
          </div>
        )}
      </div>
      <div className="mt-4 grid gap-3 sm:grid-cols-3">
        <div className="rounded-xl border border-gray-200 px-4 py-3">
          <div className="text-[22px] leading-none font-semibold tracking-tight text-gray-900 tabular">{adjusted} of {hotels.length}</div>
          <div className="mt-1.5 text-xs text-gray-500">hotels adjusted ({t.offPct}%)</div>
        </div>
        {leans.map((l) => (
          <div key={l.label} className="rounded-xl border border-gray-200 px-4 py-3">
            <div className={cx('text-[22px] leading-none font-semibold tracking-tight tabular', l.tone)}>{l.n}</div>
            <div className="mt-1.5 text-xs text-gray-500">{l.label}</div>
          </div>
        ))}
      </div>
      <svg viewBox={`0 0 ${VB_W} ${plotTop + plotH + 6}`} className="mt-4 block w-full">
        <rect x={PAD_L} y={plotTop} width={PLOT_W * shadeFrac} height={plotH} className="fill-gray-100" />
        <text x={PAD_L + (PLOT_W * shadeFrac) / 2} y={16} textAnchor="middle" className="fill-gray-500 text-[11px]">FW42–45</text>
        <line x1={PAD_L} x2={VB_W - PAD_R} y1={mid} y2={mid} className="stroke-gray-400" strokeDasharray="4 4" strokeWidth={1.25} />
        <text x={PAD_L - 8} y={plotTop + 4} textAnchor="end" className="fill-violet-600 text-[11px] font-medium">Rate ↑</text>
        <text x={PAD_L - 8} y={mid + 4} textAnchor="end" className="fill-gray-500 text-[11px]">Model</text>
        <text x={PAD_L - 8} y={plotTop + plotH} textAnchor="end" className="fill-emerald-700 text-[11px] font-medium">Volume ↓</text>
        <polyline points={samples.map((v, i) => `${x(i, samples.length)},${y(v)}`).join(' ')} fill="none" className="stroke-gray-900" strokeWidth={2.4} strokeLinejoin="round" strokeLinecap="round" />
      </svg>
      <svg viewBox={`0 0 ${VB_W} 168`} className="block w-full">
        <defs>
          <pattern id={hatchId} width="5" height="5" patternUnits="userSpaceOnUse" patternTransform="rotate(32)">
            <rect width="5" height="5" className="fill-orange-50" />
            <line x1="0" y1="0" x2="0" y2="5" stroke="#c46b3a" strokeWidth="1.5" />
          </pattern>
        </defs>
        <rect x={PAD_L} y={18} width={PLOT_W * shadeFrac} height={112} className="fill-gray-100" />
        {([100, 50, 0] as const).map((pct) => {
          const yy = 18 + ((100 - pct) / 100) * 112
          return (
            <g key={pct}>
              <line x1={PAD_L} x2={VB_W - PAD_R} y1={yy} y2={yy} className="stroke-gray-100" strokeWidth={1} />
              <text x={PAD_L - 8} y={yy + 3} textAnchor="end" className="fill-gray-400 text-[10px]">{pct}%</text>
            </g>
          )
        })}
        <text x={8} y={28} className="fill-gray-500 text-[10px]">Nights vs</text>
        <text x={8} y={40} className="fill-gray-500 text-[10px]">model</text>
        {stacks.map((s, i) => {
          const slot = PLOT_W / buckets
          const bx = PAD_L + i * slot + slot * 0.14
          const bw = slot * 0.72
          const H = 112
          const top = 18
          const belowH = (s.below / 100) * H
          const atH = (s.at / 100) * H
          const aboveH = (s.above / 100) * H
          return (
            <g key={i}>
              <rect x={bx} y={top} width={bw} height={belowH} className="fill-red-500" />
              <rect x={bx} y={top + belowH} width={bw} height={atH} className="fill-gray-200" />
              {aboveH > 0 && <rect x={bx} y={top + belowH + atH} width={bw} height={aboveH} fill={`url(#${hatchId})`} />}
            </g>
          )
        })}
        {labels.map((label, i) => {
          const pos = mode === 'week'
            ? PAD_L + (i + 0.5) * (PLOT_W / buckets)
            : PAD_L + (Number(label) / 365) * PLOT_W
          return <text key={label} x={pos} y={150} textAnchor="middle" className="fill-gray-500 text-[11px]">{label}</text>
        })}
        <text x={PAD_L + PLOT_W / 2} y={164} textAnchor="middle" className="fill-gray-400 text-[11px]">{mode === 'week' ? 'Financial week' : 'Days to stay'}</text>
      </svg>
      <div className="mt-1 flex flex-wrap items-center gap-x-5 gap-y-1 text-xs text-gray-600">
        <span className="flex items-center gap-2"><span className="size-2.5 rounded-sm bg-red-500" />Priced below the model</span>
        <span className="flex items-center gap-2"><span className="size-2.5 rounded-sm bg-gray-200" />At the model</span>
        <span className="flex items-center gap-2"><span className="size-2.5 rounded-sm" style={{ background: 'repeating-linear-gradient(32deg, #c46b3a, #c46b3a 1.5px, #f8efe6 1.5px, #f8efe6 4px)' }} />Priced above the model</span>
      </div>
    </div>
  )
}
