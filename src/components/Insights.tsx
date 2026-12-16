import { useState } from 'react'
import { ArrowRight, ChevronDown, Lightbulb, SlidersHorizontal } from 'lucide-react'
import { FlexChart, OffModelChart, PaceChart, RevenueChart } from './MetricCharts'
import type { SetState, Variant } from '../data'
import type { EstateHotel } from '../flow'
import type { Baseline } from '../data'
import { bands, drillFor, fmtPct, fmtPts, fmtRev, insightsFor, offModelOf, offWeeks, scored, segmentRows, tradingFor, type FlexState, type Lens, type OccState, type PaceState, type Trading } from '../insights'
import { Badge, Button, Card, cx } from './ui'

/* ------------------------------ 3x3x3 position ------------------------------ */

const occTone: Record<OccState, Variant> = { Ahead: 'success', 'On track': 'brand', Behind: 'destructive' }
const flexTone: Record<FlexState, Variant> = { Up: 'success', Flat: 'brand', Back: 'warning' }
const paceTone: Record<PaceState, Variant> = { Gaining: 'success', Holding: 'brand', Falling: 'destructive' }

export const tones = { occ: occTone, flex: flexTone, pace: paceTone }

/** Occupancy, flex rate and pace against last year, each as a three-way state. */
export function Triple({ t, labels }: { t: Trading; labels?: boolean }) {
  const item = (l: string, v: ReturnType<typeof Badge>) => (labels ? <span className="flex flex-col items-start gap-0.5"><span className="text-[10px] font-medium tracking-wide text-gray-500 uppercase">{l}</span>{v}</span> : v)
  return (
    <span className="flex flex-wrap items-center gap-1.5">
      {item('Occupancy', <Badge variant={occTone[t.occState]}>{t.occState}</Badge>)}
      {item('Flex rate', <Badge variant={flexTone[t.flexState]}>{t.flexState}</Badge>)}
      {item('Pace', <Badge variant={paceTone[t.paceState]}>{t.paceState}</Badge>)}
    </span>
  )
}

/* ------------------------------ Headline metrics ----------------------------- */

function lenses(baseline: Baseline) {
  const s = (t: Trading) => scored(t, baseline)
  const vs = baseline === 'fcst' ? 'vs forecast' : 'vs last year'
  return [
    { k: 'occ' as const, label: 'Occupancy', hint: `Occupancy ${vs}`, value: (t: Trading) => fmtPts(s(t).occ), note: () => vs, n: (t: Trading) => s(t).occ },
    { k: 'flex' as const, label: 'Flex rate', hint: `Average flex rate paid ${vs}`, value: (t: Trading) => fmtPct(s(t).flex), note: () => vs, n: (t: Trading) => s(t).flex },
    { k: 'pace' as const, label: 'Pace position', hint: `Pickup ${vs}`, value: (t: Trading) => fmtPts(s(t).pace), note: () => (baseline === 'fcst' ? 'pickup vs forecast' : 'pickup vs last year'), n: (t: Trading) => s(t).pace },
    { k: 'rev' as const, label: 'Revenue', hint: `Revenue ${vs}`, value: (t: Trading) => fmtRev(s(t).revK), note: () => vs, n: (t: Trading) => s(t).revK },
    { k: 'off' as const, label: 'Off model', hint: 'Hotels adjusted off the calculated strategy', value: (t: Trading) => `${t.offPct}%`, note: (t: Trading) => `${t.offVolume} volume · ${t.offRate} rate`, n: () => 0 },
  ]
}

/** The old status tag, drawn as the colour of the figure being scored. Off model stays black. */
function metricTone(k: Lens, n: number) {
  if (k === 'occ') return n >= bands.occ ? 'text-positive' : n <= -bands.occ ? 'text-red-600' : 'text-gray-900'
  if (k === 'flex') return n >= bands.flex ? 'text-positive' : n <= -bands.flex ? 'text-red-600' : 'text-gray-900'
  if (k === 'pace') return n >= bands.pace ? 'text-positive' : n <= -bands.pace ? 'text-red-600' : 'text-gray-900'
  if (k === 'rev') return n > 0 ? 'text-positive' : n < 0 ? 'text-red-600' : 'text-gray-900'
  return 'text-gray-900'
}

/** Headline metrics. Each opens its own drill-down. Revenue sits to the right of pace, then Off model. */
function Headline({ t, sel, onSel, baseline }: { t: Trading; sel: Lens | null; onSel: (l: Lens) => void; baseline: Baseline }) {
  return (
    <div className="grid grid-cols-2 gap-3 lg:grid-cols-3 xl:grid-cols-5">
      {lenses(baseline).map((l) => {
        const on = sel === l.k
        return (
          <button key={l.k} onClick={() => onSel(l.k)} aria-pressed={on} title={l.hint} className={cx('flex cursor-pointer flex-col gap-1 rounded-xl border p-4 text-left transition-all', on ? 'border-brand-400 bg-brand-50/50 ring-2 ring-brand-100' : 'border-gray-200 hover:border-gray-300')}>
            <span className="eyebrow">{l.label}</span>
            <span className={cx('text-[26px] leading-tight font-semibold tracking-tight tabular', metricTone(l.k, l.n(t)))}>{l.value(t)}</span>
            <span className="truncate text-xs text-gray-500">{l.note(t)}</span>
          </button>
        )
      })}
    </div>
  )
}

/* ---------------------------------- Drill-down ---------------------------------- */

const signed = (n: number, unit = '') => `${n >= 0 ? '+' : '−'}${Math.abs(n)}${unit}`
const tone = (n: number) => (n > 0 ? 'text-positive' : n < 0 ? 'text-red-600' : 'text-gray-600')

function Tabs<T extends string>({ items, value, onChange }: { items: [T, string][]; value: T; onChange: (v: T) => void }) {
  return (
    <div className="flex h-8 w-fit items-center rounded-lg border border-gray-200 bg-surface p-0.5">
      {items.map(([k, l]) => <button key={k} onClick={() => onChange(k)} className={cx('flex h-full cursor-pointer items-center rounded-md px-3 text-[13px] font-medium transition-colors', value === k ? 'bg-brand-50 text-brand-700' : 'text-gray-500 hover:text-gray-900')}>{l}</button>)}
    </div>
  )
}

function Head({ cols }: { cols: string[] }) {
  return <div className="grid gap-3 border-b border-gray-200 pb-2 eyebrow" style={{ gridTemplateColumns: `minmax(0,1.6fr) ${cols.slice(1).map(() => 'minmax(0,1fr)').join(' ')}` }}>{cols.map((c, i) => <span key={c} className={i > 0 ? 'text-right' : ''}>{c}</span>)}</div>
}
const rowCls = 'grid items-center gap-3 border-b border-gray-100 py-2 text-[13px] tabular last:border-b-0'
const rowStyle = (n: number) => ({ gridTemplateColumns: `minmax(0,1.6fr) ${Array.from({ length: n - 1 }, () => 'minmax(0,1fr)').join(' ')}` })

function Drilldown({ lens, t, seed, many, hotels, tab0, occExtra, baseline }: { lens: Lens; t: Trading; seed: string; many: boolean; hotels: EstateHotel[]; tab0?: 'anchors' | 'bands' | 'discounts' | null; occExtra?: React.ReactNode; baseline: Baseline }) {
  const d = drillFor(seed, t)
  const gap = scored(t, baseline)
  const occShift = gap.occ - t.occYoY
  const flexShift = gap.flex - t.flexYoY
  const paceShift = gap.pace - t.paceYoY
  const [flexTab, setFlexTab] = useState<'bands' | 'discounts'>(tab0 === 'discounts' ? 'discounts' : 'bands')
  const [offTab, setOffTab] = useState<'where' | 'week'>('where')
  const avg = many ? 'Average across the hotels in view. ' : ''
  const vs = gap.vs

  if (lens === 'flex') {
    return (
      <div>
        <FlexChart seed={seed} flexYoY={t.flexYoY} baseline={baseline} />
        <div className="mt-8 flex flex-wrap items-center justify-between gap-3 border-t border-gray-100 pt-6">
          <div><div className="text-[15px] font-semibold leading-5 text-gray-900">What is behind flex rate</div><div className="mt-1.5 text-xs text-gray-500">{avg}Price bands and the discount model.</div></div>
          <Tabs items={[['bands', 'Price bands'], ['discounts', 'Discount model']]} value={flexTab} onChange={setFlexTab} />
        </div>
        <div className="mt-4">
          {flexTab === 'bands' && (
            <>
              <Head cols={['Price band', 'Site nights', 'Overpriced', 'Priced correctly', 'Underpriced']} />
              {d.bands.map((b) => (
                <div key={b.label} className={rowCls} style={rowStyle(5)}>
                  <span className="font-medium text-gray-900">{b.label}</span><span className="text-right text-gray-600">{b.share}%</span>
                  <span className={cx('text-right', b.over > 15 && 'font-semibold text-red-600')}>{b.over}%</span><span className="text-right">{b.correct}%</span><span className={cx('text-right', b.under > 20 && 'font-semibold text-amber-700')}>{b.under}%</span>
                </div>
              ))}
              <div className="mt-3"><div className="flex h-2 overflow-hidden rounded-full"><span className="bg-red-400" style={{ width: `${t.over}%` }} /><span className="bg-emerald-500" style={{ width: `${t.correct}%` }} /><span className="bg-amber-400" style={{ width: `${t.under}%` }} /></div>
                <div className="mt-1.5 flex justify-between text-xs text-gray-500"><span>Overpriced {t.over}%</span><span>Priced correctly {t.correct}%</span><span>Underpriced {t.under}%</span></div></div>
            </>
          )}
          {flexTab === 'discounts' && (
            <>
              <Head cols={['Discounted rate', 'Room nights', 'Rate vs Flex', 'Share vs last year']} />
              {d.discounts.map((x) => (
                <div key={x.label} className={rowCls} style={rowStyle(4)}>
                  <span className="font-medium text-gray-900">{x.label}</span><span className="text-right">{x.share}%</span><span className="text-right text-red-600">{x.vsFlex}%</span><span className={cx('text-right font-semibold', tone(-x.shareYoY))}>{x.shareYoY >= 0 ? '+' : '−'}{Math.abs(x.shareYoY)} pts</span>
                </div>
              ))}
              <p className="mt-2 text-xs text-gray-500">{t.disc}% of room nights are on discounted rates. A rising share with falling flex rate means discounts are diluting ARR.</p>
            </>
          )}
        </div>
      </div>
    )
  }

  if (lens === 'rev') {
    const rows = many ? segmentRows(hotels) : []
    return (
      <div>
        <RevenueChart seed={seed} t={t} baseline={baseline} />
        <div className="mt-8 border-t border-gray-100 pt-6">
        <div className="text-[15px] font-semibold leading-5 text-gray-900">Revenue {vs}</div>
        <div className="mt-1.5 text-xs text-gray-500">{avg}Occupancy against {baseline === 'fcst' ? 'the forecast' : 'last year'}, and the net revenue gap.</div>
        <div className="mt-4">
          <Head cols={['Driver', 'Position', 'Revenue']} />
          {d.revenue.map((row) => {
            const money = t.revK === 0 ? 0 : row.money * (gap.revK / t.revK)
            return (
            <div key={row.label} className={rowCls} style={rowStyle(3)}>
              <span className="font-medium text-gray-900">{baseline === 'fcst' ? row.label : 'Occupancy vs last year'}</span>
              <span className={cx('text-right font-semibold', tone(gap.occ))}>{fmtPts(gap.occ)}</span>
              <span className={cx('text-right font-semibold', tone(money))}>{fmtRev(money)}</span>
            </div>
            )
          })}
          <div className={rowCls} style={rowStyle(3)}>
            <span className="font-medium text-gray-900">Net {vs}</span>
            <span className={cx('text-right font-semibold', tone(gap.revPct))}>{fmtPct(gap.revPct)}</span>
            <span className={cx('text-right font-semibold', tone(gap.revK))}>{fmtRev(gap.revK)}</span>
          </div>
        </div>
        {many && (
          <div className="mt-6">
            <div className="text-[15px] font-semibold leading-5 text-gray-900">By location type</div>
            <div className="mt-3">
              <Head cols={['Location type', 'Hotels', 'Revenue', vs]} />
              {rows.map(({ segment, hotels: hs, t: tr }) => {
                const g = scored(tr, baseline)
                return (
                <div key={segment} className={rowCls} style={rowStyle(4)}>
                  <span className="font-medium text-gray-900">{segment}</span>
                  <span className="text-right text-gray-600">{hs.length}</span>
                  <span className={cx('text-right font-semibold', tone(g.revK))}>{fmtRev(g.revK)}</span>
                  <span className={cx('text-right font-semibold', tone(g.revPct))}>{fmtPct(g.revPct)}</span>
                </div>
                )
              })}
            </div>
          </div>
        )}
        </div>
      </div>
    )
  }

  if (lens === 'off') {
    const weeks = offWeeks(seed, t.offVolume, t.offRate)
    const segments = segmentRows(hotels).map(({ segment, hotels: hs }) => {
      const volume = hs.filter((h) => offModelOf(h).volume).length
      const rate = hs.filter((h) => offModelOf(h).rate).length
      return { segment, hotels: hs.length, volume, rate, pct: hs.length ? Math.round(((volume + rate) / hs.length) * 100) : 0 }
    }).filter((r) => r.volume || r.rate)
    const anchors = [
      { label: 'Low anchor (Volume)', side: 'Volume', off: t.offVolume > 0 },
      { label: 'Mid anchor (Rate)', side: 'Rate', off: t.offRate > 0 },
      { label: 'High anchor (Cap)', side: 'Rate', off: false },
    ]
    return (
      <div>
        <OffModelChart seed={seed} hotels={hotels} t={t} />
        <div className="mt-8 border-t border-gray-100 pt-6">
        <div className="flex flex-wrap items-center justify-end gap-3">
          <Tabs items={many ? [['where', 'Segment'], ['week', 'Week']] : [['where', 'Anchors'], ['week', 'Week']]} value={offTab} onChange={setOffTab} />
        </div>
        <div className="mt-4">
          {offTab === 'where' && many && (
            segments.length === 0 ? <p className="text-sm text-gray-600">Nothing in this view is off the model.</p> : (
              <>
                <Head cols={['Location type', 'Hotels', 'Volume', 'Rate', 'Share']} />
                {segments.map((r) => (
                  <div key={r.segment} className={rowCls} style={rowStyle(5)}>
                    <span className="font-medium text-gray-900">{r.segment}</span>
                    <span className="text-right text-gray-600">{r.hotels}</span>
                    <span className="text-right">{r.volume}</span>
                    <span className="text-right">{r.rate}</span>
                    <span className="text-right font-semibold">{r.pct}%</span>
                  </div>
                ))}
              </>
            )
          )}
          {offTab === 'where' && !many && (
            <>
              <Head cols={['Anchor', 'Side', 'Set by']} />
              {anchors.map((a) => (
                <div key={a.label} className={rowCls} style={rowStyle(3)}>
                  <span className="font-medium text-gray-900">{a.label}</span>
                  <span className="text-right text-gray-600">{a.side}</span>
                  <span className="text-right">{a.off ? <Badge variant="info">Off model</Badge> : <span className="text-gray-500">Model</span>}</span>
                </div>
              ))}
            </>
          )}
          {offTab === 'week' && (
            weeks.length === 0 ? <p className="text-sm text-gray-600">Nothing in this view is off the model.</p> : (
              <>
                <Head cols={['Week', 'Volume', 'Rate']} />
                {weeks.map((w) => (
                  <div key={w.label} className={rowCls} style={rowStyle(3)}>
                    <span className="font-medium text-gray-900">{w.label}</span>
                    <span className="text-right">{w.volume}</span>
                    <span className="text-right">{w.rate}</span>
                  </div>
                ))}
              </>
            )
          )}
        </div>
        </div>
      </div>
    )
  }

  if (lens === 'pace') {
    const rows = [...d.channels].sort((a, b) => a.pace - b.pace)
    return (
      <div>
        <PaceChart seed={seed} hotels={hotels} paceYoY={t.paceYoY} baseline={baseline} />
        <div className="mt-8 border-t border-gray-100 pt-6">
        <div className="text-[15px] font-semibold leading-5 text-gray-900">Pace by channel</div>
        <div className="mt-1.5 text-xs text-gray-500">{avg}Pickup {vs} in each sales channel, weakest first. {t.stall}% of site nights are stalled by OTA restrictions.</div>
        <div className="mt-4">
          <Head cols={['Channel', 'Share of rooms', `Pace ${vs}`, 'Position']} />
          {rows.map((c) => {
            const pace = Math.round((c.pace + paceShift) * 10) / 10
            const s = pace >= 0.5 ? 'Gaining' : pace <= -0.5 ? 'Falling' : 'Holding'
            return (
              <div key={c.name} className={rowCls} style={rowStyle(4)}>
                <span className="font-medium text-gray-900">{c.name}{c.ota && <span className="ml-1.5 text-[11px] font-normal text-gray-500">OTA</span>}</span><span className="text-right text-gray-600">{c.share}%</span>
                <span className={cx('text-right font-semibold', tone(pace))}>{fmtPts(pace)}</span>
                <span className="text-right"><Badge variant={paceTone[s as PaceState]}>{s}</Badge></span>
              </div>
            )
          })}
        </div>
        </div>
      </div>
    )
  }

  return (
    <div className={occExtra ? 'xl:grid xl:grid-cols-[minmax(0,1fr)_auto] xl:items-start xl:gap-x-10 xl:gap-y-3' : undefined}>
      {occExtra}
      <div className={occExtra ? 'contents' : undefined}>
        <div className={occExtra ? 'max-xl:mt-8 xl:col-start-2 xl:row-start-1' : undefined}>
          <div className="text-[15px] font-semibold leading-5 text-gray-900">By day of week</div>
          {many && <div className="mt-1.5 text-xs text-gray-500">Average across the hotels in view.</div>}
        </div>
        <table className={cx('mt-3 w-max border-collapse text-[13px] tabular', occExtra ? 'xl:col-start-2 xl:row-start-2 xl:mt-0' : undefined)}>
          <thead>
            <tr className="border-b border-gray-200 eyebrow">
              <th className="py-1.5 pr-4 text-left font-semibold">Day</th>
              <th className="px-3 py-1.5 text-right font-semibold whitespace-nowrap">Occupancy {baseline === 'fcst' ? 'vs forecast' : 'vs LY'}</th>
              <th className="py-1.5 pl-3 text-right font-semibold whitespace-nowrap">Flex rate {baseline === 'fcst' ? 'vs forecast' : 'vs LY'}</th>
            </tr>
          </thead>
          <tbody>
            {d.dow.map((x) => (
              <tr key={x.d} className="border-b border-gray-100 last:border-b-0">
                <td className="py-2 pr-6 font-medium text-gray-900">{x.d}</td>
                <td className={cx('px-4 py-2 text-right font-semibold', tone(x.occ + occShift))}>{fmtPts(x.occ + occShift)}</td>
                <td className={cx('py-2 pl-4 text-right font-semibold', tone(x.flex + flexShift))}>{fmtPct(x.flex + flexShift)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  )
}

/* ------------------------------------ Panel ----------------------------------- */

/**
 * The Workspace body: the headline metrics, what the rules say to do about them,
 * and the drill-down behind whichever metric is open. Works for one hotel or any group.
 */
export function InsightsBlock({ hotels, set, seed, lens0, onLens, tab0, occExtra, onBuild, baseline = 'ly' }: { hotels: EstateHotel[]; set: SetState; seed: string; lens0?: Lens | null; onLens?: (lens: Lens) => void; tab0?: 'anchors' | 'bands' | 'discounts' | null; occExtra?: React.ReactNode; onBuild?: (names: string[], ruleId: string) => void; baseline?: Baseline }) {
  const t = tradingFor(hotels)
  const insights = insightsFor(hotels).slice(0, 2)
  const [pick, setPick] = useState<Lens>(lens0 ?? 'occ')
  const [insightsOpen, setInsightsOpen] = useState(false)
  /** One metric is always open, occupancy by default. Insights stay the same whichever metric is open. */
  const sel = pick
  const choose = (l: Lens) => { setPick(l); onLens?.(l) }
  const worst = (hs: EstateHotel[]) => [...hs].sort((a, b) => a.gap - b.gap)[0]?.name
  const many = hotels.length > 1

  return (
    <div className="flex flex-col gap-6">
      <Headline t={t} sel={sel} onSel={choose} baseline={baseline} />

      <div className="rounded-xl border border-gray-200 p-5"><Drilldown key={sel + baseline} lens={sel} t={t} seed={seed} many={many} hotels={hotels} tab0={tab0} occExtra={occExtra} baseline={baseline} /></div>

      <div>
        <button type="button" aria-expanded={insightsOpen} onClick={() => setInsightsOpen(!insightsOpen)} className="flex cursor-pointer items-center gap-2 text-[15px] font-semibold text-gray-900">
          Insights<Lightbulb className="size-4 text-amber-600" />
          <ChevronDown className={cx('size-4 text-gray-400 transition-transform', insightsOpen && 'rotate-180')} />
        </button>
        {insightsOpen && insights.length === 0 && <p className="mt-2 text-sm text-gray-600">No insights for this view right now.</p>}
        {insightsOpen && insights.length > 0 && (
          <div className="mt-3 flex flex-col gap-3">
            {insights.map(({ rule, hotels: hit, t: it }) => (
              <Card key={rule.id} className="flex flex-col gap-3 p-4 md:flex-row md:items-start md:justify-between">
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className={cx('size-2 flex-none rounded-full', rule.sev === 3 ? 'bg-red-500' : rule.sev === 2 ? 'bg-amber-400' : 'bg-sky-400')} />
                    <b className="text-sm font-semibold text-gray-900">{rule.title}</b>
                    {many && <span className="text-xs text-gray-500">{hit.length} of {hotels.length} hotels</span>}
                  </div>
                  <p className="mt-1.5 text-[13px] leading-relaxed text-gray-700">{rule.then}</p>
                  <p className="mt-1.5 text-xs text-gray-500"><b className="font-semibold text-gray-700">{rule.id}</b> · If {rule.when.charAt(0).toLowerCase() + rule.when.slice(1)}. Now: flex rate {fmtPct(it.flexYoY)}, occupancy {fmtPts(it.occYoY)}, pace {fmtPts(it.paceYoY)}.</p>
                </div>
                <div className="flex flex-none gap-2">
                  {rule.action === 'build'
                    ? <Button size="sm" iconRight={<ArrowRight />} onClick={() => { const names = hit.map((h) => h.name); onBuild ? onBuild(names, rule.id) : set({ wsGroup: names, wsPicked: names, wsMode: 'rates', wsFrom: null, wsReturn: null }) }}>Build a change{many ? ` (${hit.length})` : ''}</Button>
                    : <Button size="sm" variant="outline" icon={<SlidersHorizontal />} onClick={() => set({ wsHotel: worst(hit) ?? hotels[0].name, wsMode: 'compare', wsReturn: null })}>Simulate scenario</Button>}
                </div>
              </Card>
            ))}
          </div>
        )}
      </div>
    </div>
  )
}
