import { useState } from 'react'
import { ArrowRight, Building2, Check, ChevronRight, History, LineChart, Target, TriangleAlert, X } from 'lucide-react'
import { codeInfo, codeName, codeOrder, codeTone, type AppState, type Change, type Code, type SetState } from '../data'
import { Badge, Bar, Button, Card, Pill, Sub, Tabs, cx } from '../components/ui'
import { Params, StrategyBuilder, Strategies } from './Rules'
import { portfolioOf } from '../flow'

export function CodeChip({ code, big }: { code: Code; big?: boolean }) {
  return (
    <span title={codeName(code)} className={cx('inline-flex items-center justify-center rounded-md border font-semibold tracking-wide whitespace-nowrap', codeTone[code], big ? 'h-8 min-w-11 px-2 text-sm' : 'h-5 min-w-8 px-1.5 text-[11px]')}>
      {codeInfo[code].tier}
    </span>
  )
}

/** Strategy tier chip followed by its plain-language name. */
export function StrategyTag({ code }: { code: Code }) {
  return (
    <span className="inline-flex items-center gap-1.5">
      <CodeChip code={code} />
      <span>{codeInfo[code].label}</span>
    </span>
  )
}

const segments = [
  { name: 'London', hotels: 84, profpar: 108.6, plan: 115.2, revpar: '+5.8%', occ: '88.2%', arr: '£168 · +4.1%', rate: '+3.2%', index: 104, status: 'Watch', tone: 'warning' as const, code: 'RV' as Code, pace: 91, required: 94, alert: 'Christmas pace is softening at 12 central hotels', stake: '£184k' },
  { name: 'Scotland', hotels: 66, profpar: 98.7, plan: 94.8, revpar: '+7.1%', occ: '84.6%', arr: '£142 · +6.3%', rate: '+1.8%', index: 108, status: 'Ahead', tone: 'success' as const, code: 'VR' as Code, pace: 96, required: 91, alert: 'Edinburgh New Year is selling faster than strategy', stake: '£96k' },
  { name: 'North', hotels: 138, profpar: 73.3, plan: 80.4, revpar: '−1.9%', occ: '72.1%', arr: '£96 · −0.8%', rate: '−4.0%', index: 94, status: 'Off plan', tone: 'destructive' as const, code: 'V' as Code, pace: 77, required: 86, alert: 'Manchester supply shock creates a rate opportunity', stake: '£121k' },
  { name: 'Midlands', hotels: 120, profpar: 89.6, plan: 87.2, revpar: '+3.6%', occ: '88.0%', arr: '£118 · +2.4%', rate: '+0.6%', index: 102, status: 'Ahead', tone: 'success' as const, code: 'VR' as Code, pace: 93, required: 90, alert: 'NEC block bookings are missing from forecast', stake: '£74k' },
  { name: 'Wales', hotels: 58, profpar: 76.8, plan: 84.6, revpar: '−2.7%', occ: '79.4%', arr: '£104 · +1.1%', rate: '−6.2%', index: 91, status: 'Off plan', tone: 'destructive' as const, code: 'V' as Code, pace: 81, required: 92, alert: 'Cardiff concert demand is not covered by strategy', stake: '£148k' },
  { name: 'South', hotels: 124, profpar: 81.2, plan: 82.5, revpar: '+0.4%', occ: '76.3%', arr: '£112 · +2.0%', rate: '+1.1%', index: 99, status: 'Watch', tone: 'warning' as const, code: 'VR' as Code, pace: 87, required: 89, alert: 'Storm risk is weakening weekend demand', stake: '£42k' },
]

type Segment = typeof segments[number]


export default function Estate({ st, set }: { st: AppState; set: SetState }) {
  return (
    <div className="flex flex-col gap-6">
      <Tabs
        items={[
          ['portfolio', 'Portfolio'],
          ['strats', 'Strategy calendar'],
          ['params', 'Parameters'],
        ]}
        value={st.rulesTab}
        onChange={(v) => set({ rulesTab: v, builder: false })}
      />
      {st.rulesTab === 'portfolio' && <Portfolio st={st} set={set} />}
      {st.rulesTab === 'strats' && (st.builder ? <StrategyBuilder st={st} set={set} /> : <Strategies st={st} set={set} />)}
      {st.rulesTab === 'params' && <Params st={st} set={set} />}
    </div>
  )
}

function Portfolio({ st, set }: { st: AppState; set: SetState }) {
  const [selected, setSelected] = useState<string[]>([])
  const [detail, setDetail] = useState<Segment | null>(null)
  const [draft, setDraft] = useState(false)
  const [nextCode, setNextCode] = useState<Code>('VR')
  const [anchors, setAnchors] = useState({ volume: '', rate: '', cap: '' })
  const [group, setGroup] = useState('All')
  const portfolio = portfolioOf(st.portfolio)
  const visible = segments.filter((s) => portfolio.regions.includes(s.name)).filter((s) => group === 'All' || (group === 'Off plan' ? s.status === 'Off plan' : s.status !== 'Off plan'))
  const picked = segments.filter((s) => selected.includes(s.name))
  const toggle = (name: string) => setSelected((v) => v.includes(name) ? v.filter((x) => x !== name) : [...v, name])

  const pushDraft = () => {
    const names = picked.map((s) => s.name).join(', ')
    const ch: Change = {
      hotel: `${names} · ${picked.reduce((n, s) => n + s.hotels, 0)} hotels`,
      title: `Portfolio strategy change · ${codeName(nextCode)}`,
      from: [...new Set(picked.map((s) => codeName(s.code)))].join(' / '),
      to: nextCode === 'OFF' ? `Off model · Volume ${anchors.volume} · Rate ${anchors.rate} · Cap ${anchors.cap}` : codeName(nextCode),
      risk: nextCode === 'OFF' || nextCode === 'XR' || nextCode === 'XV' ? 5 : nextCode === 'RV' || nextCode === 'R' ? 4 : 3,
      by: 'You (John Smith)',
      route: 'Head of Revenue',
      status: 'Pending',
      checks: [[1, nextCode === 'OFF' ? 'Manual Volume, Rate and Cap anchors entered' : 'Impact preview completed'], [1, 'Portfolio guardrails retained'], [1, 'Approver differs from creator']],
      why: nextCode === 'OFF' ? 'Off-model anchors replace model-calculated values and require Head of Revenue approval.' : 'Multi-segment strategy change requires Head of Revenue approval.',
      log: [['Now', 'Drafted from Portfolio by John Smith']],
      intended: codeName(nextCode),
      live: [...new Set(picked.map((s) => codeName(s.code)))].join(' / '),
      type: 'Portfolio strategy',
      run: 'Overnight run',
      msgs: picked.reduce((n, s) => n + s.hotels, 0) * 2,
      origin: 'Portfolio: gap vs plan',
    }
    set({ changes: [...st.changes, ch], screen: 'changes', reviewTab: 'audit', chTab: 'changes', cfilter: 'approval', selC: st.changes.length })
  }

  const kpis = [
    { l: 'RevPAR vs plan', v: portfolio.revpar, d: portfolio.gap, c: portfolio.gap[0] === '+' ? 'text-positive' : 'text-red-600', main: true },
    { l: 'RevPAR vs last year', v: '£88.40', d: '+4.2% YoY', c: 'text-positive' },
    { l: 'Occupancy', v: '80.0%', d: '−1.1 pts vs plan', c: 'text-amber-700' },
    { l: 'ARR', v: '£123.30', d: '+2.6% YoY', c: 'text-positive' },
    { l: 'Rate vs competitors', v: '−1.8%', d: 'Below market median', c: 'text-red-600' },
    { l: 'Market index', v: '98.2', d: '−2.1 pts vs plan', c: 'text-amber-700' },
  ]

  return (
    <div className="flex flex-col gap-7">
      <Card className="border-brand-200 p-5 shadow-xs">
        <div className="flex flex-wrap items-end gap-5">
          <div className="min-w-[260px] flex-[1.4] pb-1">
            <div className="text-[15px] font-semibold text-gray-900">{portfolio.key === 'whole' ? 'Whole-estate view' : portfolio.label}</div>
            <div className="mt-0.5 text-[13px] text-gray-500">{portfolio.key === 'whole' ? portfolio.owner : `Managed by ${portfolio.owner}`}</div>
          </div>
          <div className="flex flex-[2] flex-wrap justify-end gap-2">
            {[['Hotels', portfolio.hotels], ['Rooms', portfolio.rooms], ['Open priorities', portfolio.open], ['Revenue opportunity', portfolio.opportunity]].map(([label, value]) => (
              <span key={label} className="rounded-lg border border-brand-100 bg-brand-50/70 px-3 py-2 text-xs text-gray-600">{label} <b className="ml-1 font-semibold text-gray-900 tabular">{value}</b></span>
            ))}
          </div>
        </div>
      </Card>
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-6">
        {kpis.map((k) => (
          <Card key={k.l} className={cx('p-4', k.main && 'border-brand-300 bg-brand-50/60')}>
            <div className={cx('eyebrow', k.main && '!text-brand-700')}>{k.l}</div>
            <div className="mt-2 text-[25px] leading-none font-semibold tracking-tight text-gray-900 tabular">{k.v}</div>
            <div className={cx('mt-2 text-xs font-medium', k.c)}>{k.d}</div>
          </Card>
        ))}
      </div>

      <section className="flex flex-col gap-3">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <h2 className="text-[19px] font-semibold tracking-tight text-gray-900">Portfolio detail</h2>
            <Sub>Segments are ranked by RevPAR gap to plan. Select rows to model a strategy change, or open one to investigate.</Sub>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {['All', 'Off plan', 'On plan'].map((v) => <Pill key={v} on={group === v} onClick={() => setGroup(v)}>{v}</Pill>)}
            <Button size="sm" disabled={!selected.length} onClick={() => setDraft(true)}>Change strategy{selected.length ? ` · ${selected.length}` : ''}</Button>
          </div>
        </div>

        <Card className="overflow-x-auto">
          <div className="min-w-[1080px]">
            <div className="grid grid-cols-[36px_1.35fr_1.15fr_1.2fr_1fr_90px] gap-4 border-b border-gray-200 bg-gray-50/80 px-4 py-2.5 eyebrow">
              <span />
              <span>Segment · gap vs plan</span>
              <span>Performance</span>
              <span>Position vs market</span>
              <span>Status</span>
              <span />
            </div>
            <div className="divide-y divide-gray-100">
              {visible.map((s) => {
                const gap = s.profpar - s.plan
                return (
                  <div key={s.name} onClick={() => setDetail(s)} className="grid cursor-pointer grid-cols-[36px_1.35fr_1.15fr_1.2fr_1fr_90px] items-center gap-4 px-4 py-4 transition-colors hover:bg-gray-50">
                    <span onClick={(e) => e.stopPropagation()}>
                      <input aria-label={`Select ${s.name}`} type="checkbox" checked={selected.includes(s.name)} onChange={() => toggle(s.name)} className="size-4 accent-brand-600" />
                    </span>
                    <span>
                      <div className="font-semibold text-gray-900">{s.name} <span className="font-normal text-gray-400">· {s.hotels} hotels</span></div>
                      <div className={cx('mt-1 text-[13px] font-medium', gap >= 0 ? 'text-positive' : 'text-red-600')}>RevPAR £{s.profpar.toFixed(1)} · {gap >= 0 ? '+' : '−'}£{Math.abs(gap).toFixed(1)} vs plan</div>
                    </span>
                    <span className="text-[13px] text-gray-700">
                      <div>RevPAR YoY <b className="font-semibold">{s.revpar}</b></div>
                      <div className="mt-1 text-gray-500">Occ. {s.occ} · ARR {s.arr}</div>
                    </span>
                    <span className="text-[13px] text-gray-700">
                      <div>Rate gap <b className={s.rate[0] === '−' ? 'text-red-600' : 'text-positive'}>{s.rate}</b></div>
                      <div className="mt-1 text-gray-500">Market index {s.index}</div>
                    </span>
                    <span>
                      <Badge variant={s.tone} dot>{s.status}</Badge>
                      <div className="mt-1.5 text-xs text-gray-500">{s.alert}</div>
                    </span>
                    <span className="flex items-center justify-end gap-1 text-[13px] font-medium text-brand-700">Explore <ChevronRight className="size-4" /></span>
                  </div>
                )
              })}
            </div>
          </div>
        </Card>
      </section>

      {detail && <SegmentPanel segment={detail} onClose={() => setDetail(null)} onHotel={() => set({ screen: 'hotel', hotel: Math.max(0, segments.indexOf(detail)), selN: 0, note: '', thread: null })} />}
      {draft && <StrategyDraft picked={picked} code={nextCode} setCode={setNextCode} anchors={anchors} setAnchors={setAnchors} onClose={() => setDraft(false)} onPush={pushDraft} />}
    </div>
  )
}

function SegmentPanel({ segment: s, onClose, onHotel }: { segment: Segment; onClose: () => void; onHotel: () => void }) {
  const gap = s.pace - s.required
  return (
    <div className="fixed inset-0 z-40 flex justify-end bg-scrim/20" onClick={onClose}>
      <aside className="h-full w-full max-w-[500px] overflow-y-auto border-l border-gray-200 bg-surface p-6 shadow-2xl" onClick={(e) => e.stopPropagation()}>
        <div className="flex items-start justify-between gap-4">
          <div><div className="eyebrow">{s.hotels} hotels · segment detail</div><h2 className="mt-1 text-2xl font-semibold tracking-tight text-gray-900">{s.name}</h2></div>
          <button aria-label="Close" onClick={onClose} className="flex size-9 cursor-pointer items-center justify-center rounded-lg border border-gray-200 hover:bg-gray-50"><X className="size-4" /></button>
        </div>
        <div className="mt-6 grid grid-cols-2 gap-3">
          <Card className="p-4"><Sub>RevPAR vs plan</Sub><div className="mt-1 text-xl font-semibold text-red-600">−£{Math.abs(s.profpar - s.plan).toFixed(1)}</div></Card>
          <Card className="p-4"><Sub>Value at stake</Sub><div className="mt-1 text-xl font-semibold text-gray-900">{s.stake}</div></Card>
        </div>
        <PanelSection icon={<LineChart />} title="Performance drivers">
          {[['Occupancy mix', 72], ['Average room rate', 58], ['Cost to serve', 36]].map(([l, v]) => <div key={l as string} className="grid grid-cols-[130px_1fr_40px] items-center gap-3 py-1.5 text-[13px]"><span>{l}</span><Bar pct={v as number} /><span className="text-right text-gray-500">{v}%</span></div>)}
        </PanelSection>
        <PanelSection icon={<Target />} title="Forward pace vs required">
          <div className="mb-2 flex justify-between text-[13px]"><span>Current pace {s.pace}%</span><span>Required {s.required}%</span></div>
          <Bar pct={s.pace} tone={gap >= 0 ? 'bg-emerald-500' : 'bg-red-500'} h="h-2" />
          <p className="mt-2 text-xs text-gray-500">{gap >= 0 ? `${gap} points ahead of the pace needed to meet plan.` : `${Math.abs(gap)} points behind the pace needed to meet plan.`}</p>
        </PanelSection>
        <PanelSection icon={<Building2 />} title="Competitive positioning">
          <div className="flex items-end justify-between"><div><Sub>Rate position</Sub><div className="text-lg font-semibold text-gray-900">{s.rate}</div></div><div className="text-right"><Sub>Market index</Sub><div className="text-lg font-semibold text-gray-900">{s.index}</div></div></div>
          <p className="mt-2 text-xs text-gray-500">The segment is priced below the competitor median on 9 of the next 21 nights.</p>
        </PanelSection>
        <PanelSection icon={<TriangleAlert />} title="Alerts">
          <div className="rounded-lg border border-amber-200 bg-amber-50 p-3 text-[13px] text-amber-900">{s.alert}</div>
        </PanelSection>
        <PanelSection icon={<History />} title="Change history">
          <div className="space-y-2 text-[13px]"><div><span className="text-gray-500">Today, 08:15</span> · Engine refreshed forward view</div><div><span className="text-gray-500">Yesterday</span> · Regional strategy approved</div><div><span className="text-gray-500">28 Nov</span> · Market position threshold updated</div></div>
        </PanelSection>
        <Card className="mt-5 p-4">
          <div className="flex items-start justify-between gap-4">
            <div>
              <div className="text-sm font-semibold text-gray-900">Current strategy: {codeInfo[s.code].label}</div>
              <div className="mt-1 text-xs leading-relaxed text-gray-600">{codeInfo[s.code].desc}</div>
              <div className="mt-2 text-xs text-gray-500">Drill down to inspect ladder settings, pricing anchors and site nights.</div>
            </div>
            <CodeChip code={s.code} big />
          </div>
          <Button className="mt-4 w-full" onClick={onHotel} iconRight={<ArrowRight />}>View hotels and site nights</Button>
        </Card>
      </aside>
    </div>
  )
}

function PanelSection({ icon, title, children }: { icon: React.ReactNode; title: string; children: React.ReactNode }) {
  return <section className="mt-6 border-t border-gray-100 pt-5"><div className="mb-3 flex items-center gap-2 font-semibold text-gray-900 [&_svg]:size-4 [&_svg]:text-gray-500">{icon}{title}</div>{children}</section>
}

type Anchors = { volume: string; rate: string; cap: string }
// Illustrative impact per model tier, from most volume-focused (XV) to most rate-focused (XR).
const tierImpact: Partial<Record<Code, { profpar: string; occ: string; rate: string; value: string }>> = {
  XV: { profpar: '−£5.4', occ: '84.1%', rate: '−6.2%', value: '£48k' },
  V: { profpar: '−£4.5', occ: '82.8%', rate: '−4.1%', value: '£96k' },
  VR: { profpar: '−£3.0', occ: '80.6%', rate: '−0.8%', value: '£164k' },
  RV: { profpar: '−£1.8', occ: '79.4%', rate: '+1.2%', value: '£218k' },
  R: { profpar: '−£2.4', occ: '77.9%', rate: '+3.4%', value: '£190k' },
  XR: { profpar: '−£4.2', occ: '75.2%', rate: '+6.1%', value: '£120k' },
}

function StrategyDraft({ picked, code, setCode, anchors, setAnchors, onClose, onPush }: { picked: Segment[]; code: Code; setCode: (c: Code) => void; anchors: Anchors; setAnchors: (a: Anchors) => void; onClose: () => void; onPush: () => void }) {
  const n = picked.reduce((t, s) => t + s.hotels, 0)
  const current = [...new Set(picked.map((s) => s.code))]
  const impact = tierImpact[code]
  const off = code === 'OFF'
  const anchorsReady = !off || !!(anchors.volume && anchors.rate && anchors.cap)
  const unchanged = current.length === 1 && current[0] === code
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-scrim/25 p-5" onClick={onClose}>
      <div className="max-h-[92vh] w-full max-w-5xl overflow-y-auto rounded-xl border border-gray-200 bg-surface p-6 shadow-2xl" onClick={(e) => e.stopPropagation()}>
        <div className="flex items-start justify-between gap-4">
          <div>
            <div className="eyebrow">Draft strategy change</div>
            <h2 className="mt-1 text-xl font-semibold text-gray-900">{picked.map((s) => s.name).join(', ')}</h2>
            <div className="mt-1 flex flex-wrap items-center gap-2 text-xs text-gray-500">
              {n} hotels selected · currently {current.map((c) => <StrategyTag key={c} code={c} />)}
            </div>
          </div>
          <button aria-label="Close" onClick={onClose} className="cursor-pointer rounded-lg border border-gray-200 p-2 hover:bg-gray-50"><X className="size-4" /></button>
        </div>

        <div className="mt-6 grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,1fr)_340px]">
          <div>
            <div className="mb-2 flex items-center justify-between text-[13px]">
              <span className="font-medium text-gray-700">Proposed strategy</span>
              <span className="text-xs text-gray-500">Volume-focused → rate-focused</span>
            </div>
            <div className="flex flex-col gap-1.5">
              {codeOrder.map((c) => {
                const on = code === c
                return (
                  <button
                    key={c}
                    onClick={() => setCode(c)}
                    className={cx(
                      'grid cursor-pointer grid-cols-[72px_minmax(0,1fr)] items-start gap-3 rounded-xl border px-3.5 py-3 text-left transition-colors',
                      c === 'OFF' && 'mt-2',
                      on ? 'border-brand-400 bg-brand-50 ring-1 ring-brand-300' : 'border-gray-200 hover:border-gray-300',
                    )}
                  >
                    <span><CodeChip code={c} /></span>
                    <span className="min-w-0">
                      <span className="flex items-center gap-2">
                        <b className="text-sm font-semibold text-gray-900">{codeInfo[c].label}</b>
                        {current.includes(c) && <Badge>Current</Badge>}
                      </span>
                      <span className="mt-0.5 block text-xs leading-relaxed text-gray-600">{codeInfo[c].desc}</span>
                      {on && <span className="mt-2 block text-xs leading-relaxed text-gray-500"><b className="font-semibold text-gray-700">When to use:</b> {codeInfo[c].when}</span>}
                    </span>
                  </button>
                )
              })}
            </div>
          </div>

          <div className="flex flex-col gap-4 lg:sticky lg:top-0 lg:self-start">
            {off && (
              <Card className="p-5">
                <div className="eyebrow">Manual anchors</div>
                <p className="mt-1 text-xs text-gray-500">Replace model-calculated values for the selected hotels.</p>
                <div className="mt-4 grid grid-cols-3 gap-2">
                  {(['volume', 'rate', 'cap'] as const).map((k) => (
                    <label key={k} className="flex flex-col gap-1 text-xs font-medium text-gray-700 capitalize">
                      {k}
                      <span className="flex h-9 items-center gap-1 rounded-lg border border-gray-200 bg-surface px-2 text-sm shadow-xs focus-within:border-brand-500">
                        <span className="text-gray-400">BAR</span>
                        <input type="number" min={0} value={anchors[k]} onChange={(e) => setAnchors({ ...anchors, [k]: e.target.value })} className="w-full min-w-0 bg-transparent text-gray-900 tabular outline-none focus:outline-none" />
                      </span>
                    </label>
                  ))}
                </div>
              </Card>
            )}
            <Card className="bg-gray-50/70 p-5">
              <div className="eyebrow">Impact preview</div>
              {impact ? (
                <div className="mt-4 grid grid-cols-2 gap-4">
                  <Impact label="RevPAR vs plan" from="−£6.2" to={impact.profpar} />
                  <Impact label="Occupancy" from="78.5%" to={impact.occ} />
                  <Impact label="Rate vs competitors" from="−3.4%" to={impact.rate} />
                  <Impact label="Value recovered" from="—" to={impact.value} />
                </div>
              ) : (
                <p className="mt-3 text-[13px] text-gray-600">{anchorsReady ? 'Impact will be calculated from your manual anchors when the draft is reviewed.' : 'Enter Volume, Rate and Cap anchors to create this draft.'}</p>
              )}
            </Card>
          </div>
        </div>

        <div className="mt-5 flex gap-3 rounded-xl border border-brand-200 bg-brand-50/60 p-4 text-[13px] text-gray-700"><Check className="mt-0.5 size-4 flex-none text-brand-600" /><span>Preview uses the current forward curve, competitor position and portfolio guardrails. The change remains a draft until approved in Progress.</span></div>
        <div className="mt-5 flex items-center justify-end gap-3">
          {unchanged && <span className="text-xs text-gray-500">Selected rows already use this strategy.</span>}
          <Button variant="outline" onClick={onClose}>Cancel</Button>
          <Button disabled={!anchorsReady || unchanged} onClick={onPush} iconRight={<ArrowRight />}>Push to Progress</Button>
        </div>
      </div>
    </div>
  )
}

function Impact({ label, from, to }: { label: string; from: string; to: string }) {
  return <div><Sub>{label}</Sub><div className="mt-1 text-[13px] text-gray-500">{from} <span className="mx-1">→</span> <b className="font-semibold text-positive">{to}</b></div></div>
}
