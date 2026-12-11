import { useState, type ReactNode } from 'react'
import { cx } from './ui'

/** Compact trend line for KPI tiles. */
export function Sparkline({ data, tone = 'stroke-brand-500', className }: { data: number[]; tone?: string; className?: string }) {
  const w = 100, h = 28
  const min = Math.min(...data), max = Math.max(...data)
  const pts = data.map((v, i) => [(i / (data.length - 1)) * w, h - 2 - ((v - min) / (max - min || 1)) * (h - 4)])
  return (
    <svg viewBox={`0 0 ${w} ${h}`} preserveAspectRatio="none" className={cx('h-7 w-full overflow-visible', className)} aria-hidden>
      <polyline points={pts.map((p) => p.join(',')).join(' ')} fill="none" className={tone} strokeWidth={1.75} vectorEffect="non-scaling-stroke" strokeLinejoin="round" />
      <circle cx={pts[pts.length - 1][0]} cy={pts[pts.length - 1][1]} r={2.25} className={tone.replace('stroke-', 'fill-')} />
    </svg>
  )
}

/** Actual vs plan line chart with a hover tooltip. */
export function TrendChart({ actual, plan, labels, fmt }: { actual: number[]; plan: number[]; labels: string[]; fmt: (v: number) => string }) {
  const [hover, setHover] = useState<number | null>(null)
  const w = 320, h = 120, pad = 6
  const all = [...actual, ...plan]
  const min = Math.min(...all), max = Math.max(...all)
  const x = (i: number) => pad + (i / (actual.length - 1)) * (w - pad * 2)
  const y = (v: number) => h - pad - ((v - min) / (max - min || 1)) * (h - pad * 2)
  const line = (d: number[]) => d.map((v, i) => `${x(i)},${y(v)}`).join(' ')
  const i = hover ?? actual.length - 1
  return (
    <div className="relative h-full min-h-0 w-full">
      <svg viewBox={`0 0 ${w} ${h}`} preserveAspectRatio="none" className="h-full w-full" onMouseLeave={() => setHover(null)}>
        {[0.25, 0.5, 0.75].map((f) => <line key={f} x1={0} x2={w} y1={h * f} y2={h * f} className="stroke-gray-100" vectorEffect="non-scaling-stroke" />)}
        <polygon points={`${x(0)},${h} ${line(actual)} ${x(actual.length - 1)},${h}`} className="fill-brand-500/10" />
        <polyline points={line(plan)} fill="none" className="stroke-gray-400" strokeDasharray="4 3" strokeWidth={1.25} vectorEffect="non-scaling-stroke" />
        <polyline points={line(actual)} fill="none" className="stroke-brand-600" strokeWidth={2} vectorEffect="non-scaling-stroke" strokeLinejoin="round" />
        <line x1={x(i)} x2={x(i)} y1={0} y2={h} className="stroke-gray-300" vectorEffect="non-scaling-stroke" />
        {actual.map((_, j) => <rect key={j} x={x(j) - (w / actual.length) / 2} y={0} width={w / actual.length} height={h} fill="transparent" onMouseEnter={() => setHover(j)} />)}
      </svg>
      <span className="pointer-events-none absolute size-2.5 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-surface bg-brand-600 shadow" style={{ left: `${(x(i) / w) * 100}%`, top: `${(y(actual[i]) / h) * 100}%` }} />
      <div className="pointer-events-none absolute top-0 rounded-md border border-gray-200 bg-surface px-2 py-1 text-[11px] shadow-sm" style={{ left: `${Math.min(70, Math.max(0, (x(i) / w) * 100 - 15))}%` }}>
        <div className="font-medium text-gray-900">{labels[i]}</div>
        <div className="text-gray-600 tabular">Actual <b className="font-semibold text-gray-900">{fmt(actual[i])}</b> · plan {fmt(plan[i])}</div>
      </div>
    </div>
  )
}

export interface Seg { label: string; value: number; tone: string }

/** Horizontal stacked bar for proportions, with a legend and hover detail. */
export function StackedBar({ segs, unit = '', h = 'h-3', legend = true }: { segs: Seg[]; unit?: string; h?: string; legend?: boolean }) {
  const [hover, setHover] = useState<number | null>(null)
  const total = segs.reduce((t, s) => t + s.value, 0) || 1
  return (
    <div>
      <div className={cx('flex w-full overflow-hidden rounded-full bg-gray-100', h)}>
        {segs.map((s, i) => (
          <span
            key={s.label}
            title={`${s.label}: ${s.value}${unit} (${Math.round((s.value / total) * 100)}%)`}
            onMouseEnter={() => setHover(i)}
            onMouseLeave={() => setHover(null)}
            className={cx('h-full transition-opacity', s.tone, hover !== null && hover !== i && 'opacity-40', i > 0 && 'border-l-2 border-surface')}
            style={{ width: `${(s.value / total) * 100}%` }}
          />
        ))}
      </div>
      {legend && (
        <div className="mt-1.5 flex flex-wrap gap-x-3 gap-y-0.5 text-[11px] text-gray-600">
          {segs.map((s, i) => (
            <span key={s.label} className={cx('flex items-center gap-1.5 transition-opacity', hover !== null && hover !== i && 'opacity-50')} onMouseEnter={() => setHover(i)} onMouseLeave={() => setHover(null)}>
              <span className={cx('size-2 rounded-sm', s.tone)} />
              {s.label} <b className="font-semibold text-gray-900 tabular">{Math.round((s.value / total) * 100)}%</b>
            </span>
          ))}
        </div>
      )}
    </div>
  )
}

/** Simple column chart with hover values. */
export function Columns({ data, labels, fmt = (v) => String(v), highlight, tone = 'bg-brand-500', soft = 'bg-brand-200', compare }: { data: number[]; labels: string[]; fmt?: (v: number) => string; highlight?: number[]; tone?: string; soft?: string; compare?: number[] }) {
  const [hover, setHover] = useState<number | null>(null)
  const max = Math.max(...data, ...(compare || []))
  return (
    <div className="flex h-full min-h-0 flex-col">
      <div className="relative flex min-h-0 flex-1 items-end gap-1.5">
        {data.map((v, i) => {
          const on = highlight ? highlight.includes(i) : true
          return (
            <div key={i} className="relative flex h-full flex-1 items-end justify-center gap-0.5" onMouseEnter={() => setHover(i)} onMouseLeave={() => setHover(null)}>
              {compare && <div className="w-1/2 rounded-t-sm bg-gray-300" style={{ height: `${(compare[i] / max) * 100}%` }} />}
              <div className={cx('rounded-t-sm transition-colors', compare ? 'w-1/2' : 'w-full', on ? tone : soft, hover === i && 'brightness-90')} style={{ height: `${(v / max) * 100}%` }} />
              {hover === i && (
                <div className="pointer-events-none absolute -top-1 z-10 -translate-y-full rounded-md border border-gray-200 bg-surface px-2 py-1 text-[11px] whitespace-nowrap shadow-sm">
                  <b className="font-semibold text-gray-900">{labels[i]}</b> · {fmt(v)}{compare && <span className="text-gray-500"> vs {fmt(compare[i])}</span>}
                </div>
              )}
            </div>
          )
        })}
      </div>
      <div className="mt-1 flex gap-1.5">
        {labels.map((l, i) => <span key={i} className="flex-1 truncate text-center text-[10px] text-gray-500">{l}</span>)}
      </div>
    </div>
  )
}

/* --------------------------------- UK map --------------------------------- */

// Simplified coastline of Great Britain as [longitude, latitude].
const coast: [number, number][] = [
  [-3.0, 58.64], [-1.8, 57.6], [-2.07, 57.14], [-2.5, 56.6], [-2.6, 56.3], [-3.1, 56.0], [-2.0, 55.8], [-1.6, 55.3], [-1.4, 54.9], [-1.1, 54.6], [-0.4, 54.3], [-0.1, 53.6], [0.3, 53.1], [0.5, 52.95],
  [1.7, 52.7], [1.7, 52.1], [1.3, 51.85], [0.9, 51.45], [1.4, 51.35], [1.4, 51.1], [0.9, 50.92], [0.3, 50.77], [-0.8, 50.74], [-1.3, 50.8], [-2.0, 50.6], [-3.0, 50.7], [-3.5, 50.4],
  [-4.2, 50.35], [-5.0, 50.0], [-5.7, 50.05], [-5.0, 50.55], [-4.5, 51.0], [-3.4, 51.2], [-2.95, 51.38], [-2.7, 51.55], [-3.2, 51.45], [-4.0, 51.58], [-5.1, 51.72], [-4.6, 52.1],
  [-4.1, 52.5], [-4.6, 52.8], [-4.5, 53.4], [-3.4, 53.35], [-3.0, 53.4], [-3.0, 53.8], [-3.2, 54.1], [-3.6, 54.6], [-3.2, 54.95], [-4.4, 54.7], [-5.0, 54.8], [-4.9, 55.4], [-4.8, 55.9],
  [-5.6, 55.4], [-5.6, 56.4], [-6.2, 56.7], [-5.7, 57.3], [-5.8, 57.9], [-5.0, 58.6],
]
const proj = (lon: number, lat: number): [number, number] => [(lon + 6) * 0.58 * 40, (59 - lat) * 40]
export const MAP_W = 8 * 0.58 * 40
export const MAP_H = 9 * 40

/** The maps cover Great Britain only; hotels elsewhere (Ireland, Germany) are left off. */
const onGB = <T extends { lon: number; lat: number }>(pts: T[]) => pts.filter((p) => p.lon > -6 && p.lon < 2 && p.lat > 49.8 && p.lat < 59)

export interface MapPoint { id: string; lon: number; lat: number; tone: string; dim?: boolean; tip: ReactNode; r?: number; onClick?: () => void }

/** Great Britain outline with colour-coded points and hover tooltips. */
export function UKMap({ points: all, className }: { points: MapPoint[]; className?: string }) {
  const points = onGB(all)
  const [hover, setHover] = useState<string | null>(null)
  const hp = points.find((p) => p.id === hover)
  const hpos = hp ? proj(hp.lon, hp.lat) : null
  return (
    <div className={cx('relative aspect-[232/360] h-full max-w-full', className)}>
      <svg viewBox={`0 0 ${MAP_W} ${MAP_H}`} className="h-full w-full" onMouseLeave={() => setHover(null)}>
        <polygon points={coast.map(([lo, la]) => proj(lo, la).join(',')).join(' ')} className="fill-gray-100 stroke-gray-300" strokeWidth={1} strokeLinejoin="round" />
        {points.map((p) => {
          const [cx2, cy] = proj(p.lon, p.lat)
          return (
            <circle
              key={p.id}
              cx={cx2}
              cy={cy}
              r={(p.r ?? 5) + (hover === p.id ? 2 : 0)}
              className={cx(p.tone, 'cursor-pointer stroke-surface transition-all', p.dim && 'opacity-25')}
              strokeWidth={1.5}
              onMouseEnter={() => setHover(p.id)}
              onClick={p.onClick}
            />
          )
        })}
      </svg>
      {hp && hpos && (
        <div
          className="pointer-events-none absolute z-20 w-max max-w-56 -translate-y-full rounded-lg border border-gray-200 bg-surface px-2.5 py-1.5 text-[11px] shadow-md"
          style={{ left: `${(hpos[0] / MAP_W) * 100}%`, top: `calc(${(hpos[1] / MAP_H) * 100}% - 10px)`, transform: `translate(${hpos[0] / MAP_W > 0.6 ? '-90%' : '-10%'}, -100%)` }}
        >
          {hp.tip}
        </div>
      )}
    </div>
  )
}

/** Five-step performance palette, worst to best. */
export const perfFill = ['fill-red-500', 'fill-orange-400', 'fill-amber-300', 'fill-lime-500', 'fill-emerald-600']
export const perfBg = ['bg-red-500', 'bg-orange-400', 'bg-amber-300', 'bg-lime-500', 'bg-emerald-600']
export const perfIndex = (v: number, min: number, max: number) => Math.min(4, Math.max(0, Math.floor(((v - min) / (max - min || 1)) * 5)))

/* -------------------------------- Heat map -------------------------------- */

export interface HeatPoint { id: string; lon: number; lat: number; gap: number; tip: ReactNode; onClick?: () => void }

/** Red (under plan) through amber to green (ahead of plan). */
const heatColor = (gap: number) => {
  const t = Math.max(0, Math.min(1, (gap + 8) / 14))
  const stops: [number, number, number][] = [[220, 38, 38], [251, 191, 36], [22, 163, 74]]
  const [a, b, f] = t < 0.5 ? [stops[0], stops[1], t * 2] : [stops[1], stops[2], (t - 0.5) * 2]
  return `rgb(${a.map((v, i) => Math.round(v + (b[i] - v) * f)).join(',')})`
}

/** Thermal map of RevPAR vs plan. The view zooms to fit the hotels it is given. */
export function HeatMap({ points: all, className }: { points: HeatPoint[]; className?: string }) {
  const points = onGB(all)
  const [hover, setHover] = useState<string | null>(null)
  const ASPECT = 0.6 // height / width of the frame
  const xy = points.map((p) => proj(p.lon, p.lat))
  const xs = xy.length ? xy.map((p) => p[0]) : [MAP_W / 2], ys = xy.length ? xy.map((p) => p[1]) : [MAP_H / 2]
  const bw = Math.max(...xs) - Math.min(...xs), bh = Math.max(...ys) - Math.min(...ys)
  const full = points.length > 1 && bw > MAP_W * 0.45
  // Full view fits the whole country by height; other views keep generous margins around the hotels.
  const w = full ? MAP_H / ASPECT : Math.max(bw * 2.4, (bh * 2.4) / ASPECT, MAP_W * 0.6)
  const h = full ? MAP_H : w * ASPECT
  const cx0 = full ? MAP_W / 2 : (Math.max(...xs) + Math.min(...xs)) / 2
  const cy0 = full ? MAP_H / 2 : (Math.max(...ys) + Math.min(...ys)) / 2
  const vb = [cx0 - w / 2, cy0 - h / 2, w, h]
  const r = w * 0.2
  const hp = points.find((p) => p.id === hover)
  const hi = hp ? proj(hp.lon, hp.lat) : null
  return (
    <div className={cx('relative mx-auto w-full max-w-[640px] overflow-hidden rounded-xl bg-gray-50', className)} style={{ aspectRatio: `1 / ${ASPECT}` }}>
      <svg viewBox={vb.join(' ')} className="size-full" preserveAspectRatio="xMidYMid meet" onMouseLeave={() => setHover(null)} role="img" aria-label="Heat map of RevPAR vs plan">
        <defs>
          {points.map((p) => (
            <radialGradient key={p.id} id={`heat-${p.id.replace(/\W/g, '')}`}>
              <stop offset="0%" stopColor={heatColor(p.gap)} stopOpacity={0.85} />
              <stop offset="55%" stopColor={heatColor(p.gap)} stopOpacity={0.35} />
              <stop offset="100%" stopColor={heatColor(p.gap)} stopOpacity={0} />
            </radialGradient>
          ))}
        </defs>
        <polygon points={coast.map(([lo, la]) => proj(lo, la).join(',')).join(' ')} className="fill-surface stroke-gray-300" strokeWidth={w / 200} strokeLinejoin="round" />
        {points.map((p, i) => <circle key={p.id} cx={xy[i][0]} cy={xy[i][1]} r={r} fill={`url(#heat-${p.id.replace(/\W/g, '')})`} />)}
        {points.map((p, i) => (
          <circle key={p.id + 'dot'} cx={xy[i][0]} cy={xy[i][1]} r={w * 0.022} fill={heatColor(p.gap)} className="cursor-pointer stroke-surface" strokeWidth={w / 160} onMouseEnter={() => setHover(p.id)} onClick={p.onClick} />
        ))}
      </svg>
      {hp && hi && (
        <div className="pointer-events-none absolute z-20 w-max max-w-48 rounded-lg border border-gray-200 bg-surface px-2.5 py-1.5 text-[11px] shadow-md" style={{ left: `${((hi[0] - vb[0]) / w) * 100}%`, top: `${((hi[1] - vb[1]) / h) * 100}%`, transform: `translate(${(hi[0] - vb[0]) / w > 0.6 ? '-100%' : '0'}, -120%)` }}>
          {hp.tip}
        </div>
      )}
      <div className="absolute inset-x-2 bottom-2 flex items-center gap-2 rounded-lg bg-surface/90 px-2 py-1 text-[10px] text-gray-500">
        <span>Under plan</span><span className="h-1.5 flex-1 rounded-full" style={{ background: 'linear-gradient(90deg, rgb(220,38,38), rgb(251,191,36), rgb(22,163,74))' }} /><span>Ahead</span>
      </div>
    </div>
  )
}
