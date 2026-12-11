import { useState, type ReactNode } from 'react'
import { ArrowLeft, ChevronDown, ChevronRight, Lock, Plus, Trash2, Users } from 'lucide-react'
import { codeInfo, codeOrder, type AppState, type SetState } from '../data'
import { objectives, objKeys, type ObjKey, approvalNeed, estateHotels, models, ops, personas, who, portfolioOf, recentMoves, ruleText, signalsList, signalUnit, thenOptions, tradingDirector, type Rule, type Thresholds } from '../flow'
import { Badge, Button, Card, Sub, Toggle, cx, inputCls } from '../components/ui'
import { StackedBar, UKMap } from '../components/charts'
import { CodeChip } from './Estate'

type P = { st: AppState; set: SetState }

const owners: Record<string, { cl: string; pm: string; delegates: [string, string][] }> = {
  london: { cl: personas.cl.name, pm: personas.pm.name, delegates: [['Dan Moss', `for ${personas.cl.name}`], ['Tom Reid', `for ${personas.pm.name}`]] },
  north: { cl: 'Rowan Nkemelu', pm: 'Aisha Khan', delegates: [['Sara Okafor', 'for Aisha Khan']] },
  midlands: { cl: 'D. Ferreira', pm: 'Dan Moss', delegates: [['Lena Price', 'for D. Ferreira'], ['Sam Ortiz', 'for Dan Moss']] },
  south: { cl: 'S. Chowdhury', pm: 'Tom Reid', delegates: [['Jo Evans', 'for Tom Reid']] },
}

export default function Logic({ st, set }: P) {
  return st.logicView === 'model' ? <ModelLogic st={st} set={set} /> : <Overview st={st} set={set} />
}

function Locked({ children, why }: { children: ReactNode; why: string }) {
  return (
    <span className="group relative inline-flex">
      {children}
      <span className="pointer-events-none absolute right-0 bottom-full z-20 mb-2 w-60 rounded-lg bg-ink px-3 py-2 text-[11.5px] leading-snug text-white opacity-0 shadow-lg transition-opacity group-hover:opacity-100">{why}</span>
    </span>
  )
}

function LockedButton({ label, why }: { label: string; why: string }) {
  return (
    <Locked why={why}>
      <button disabled className="inline-flex h-8 cursor-not-allowed items-center gap-1.5 rounded-lg border border-gray-200 bg-gray-50 px-3 text-[13px] font-medium text-gray-400"><Lock className="size-3.5" />{label}</button>
    </Locked>
  )
}

function Overview({ st, set }: P) {
  const key = st.portfolio === 'whole' ? 'london' : st.portfolio
  const pf = portfolioOf(key)
  const own = owners[key]
  const region = { london: 'UK · London', north: 'UK · North and Scotland', midlands: 'UK · Midlands', south: 'UK · South and Wales' }[key]
  const open = () => set({ logicView: 'model' })
  const active = st.rules.filter((r) => r.active).length
  const noPerm = `Only the trading director (${tradingDirector}) can change this.`

  return (
    <div className="flex flex-col gap-5">
      {st.portfolio === 'whole' && <div className="rounded-lg border border-brand-200 bg-brand-50/60 px-4 py-2.5 text-[13px] text-brand-900">Decision Logic is set per portfolio. Showing your default portfolio: <b className="font-semibold">{pf.label}</b>.</div>}
      <div className="grid grid-cols-1 gap-5 xl:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)]">
        <Card className="p-6">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <div className="eyebrow">Portfolio</div>
              <h2 className="mt-1 text-[22px] font-semibold tracking-tight text-gray-900">{pf.label}</h2>
              <p className="text-[13px] text-gray-500">{region}</p>
            </div>
            <LockedButton label="Change assigned hotels" why={`Hotels are assigned to portfolios by the trading director (${tradingDirector}).`} />
          </div>
          <div className="mt-5 grid grid-cols-1 gap-6 md:grid-cols-[180px_minmax(0,1fr)]">
            <div className="h-64">
              <UKMap points={estateHotels.map((h) => ({ id: h.name, lon: h.lon, lat: h.lat, tone: h.portfolio === key ? 'fill-brand-600' : 'fill-gray-300', dim: h.portfolio !== key, r: h.portfolio === key ? 5 : 3.5, tip: <><div className="font-semibold text-gray-900">{h.name}</div><div className="text-gray-500">{h.portfolio === key ? pf.label : 'Other portfolio'}</div></> }))} />
            </div>
            <div className="flex flex-col gap-5">
              <div className="grid grid-cols-3 gap-3">
                {[['Hotels', pf.hotels], ['Rooms', pf.rooms], ['Control hotels', Math.round(pf.hotels * 0.05)]].map(([k, v]) => (
                  <div key={k} className="rounded-xl border border-gray-200 p-3"><Sub>{k}</Sub><div className="mt-0.5 text-[22px] font-semibold tracking-tight text-gray-900 tabular">{v}</div></div>
                ))}
              </div>
              <div>
                <div className="mb-2 flex items-center gap-2 text-[13px] font-semibold text-gray-900"><Users className="size-4 text-gray-500" />People</div>
                <div className="divide-y divide-gray-100 rounded-xl border border-gray-200">
                  {[['Commercial lead', own.cl, 'Owns this portfolio and its decision logic'], ['Pricing manager', own.pm, 'Runs pricing day to day'], ...own.delegates.map(([n, f]) => ['Delegate', n, f])].map(([r, n, d]) => (
                    <div key={r + n} className="flex items-center gap-3 px-3 py-2 text-[13px]">
                      <span className="flex size-7 flex-none items-center justify-center rounded-full bg-gray-100 text-[11px] font-semibold text-gray-700">{n.split(' ').map((x) => x[0]).join('').slice(0, 2)}</span>
                      <span className="min-w-0 flex-1"><b className="font-semibold text-gray-900">{n}</b> <span className="text-gray-500">· {r}</span></span>
                      <span className="hidden text-xs text-gray-500 sm:inline">{d}</span>
                    </div>
                  ))}
                </div>
              </div>
              <p className="text-[11.5px] text-gray-500">Control hotels run on the default logic with no portfolio-level changes, so the impact of your decision logic can be measured.</p>
            </div>
          </div>
        </Card>

        <div className="flex flex-col gap-5">
          <Card className="p-5">
            <div className="text-[15px] font-semibold text-gray-900">Models live in this portfolio</div>
            <Sub>Assigned per hotel by revenue data science</Sub>
            <div className="mt-4 flex flex-col gap-4 text-[13px]">
              <div className="flex justify-between"><span className="text-gray-600">Pricing logic models</span><b className="font-semibold text-gray-900">1 · {models.logic}</b></div>
              <div>
                <div className="mb-1.5 flex justify-between"><span className="text-gray-600">Forecast models</span><b className="font-semibold text-gray-900">2</b></div>
                <StackedBar segs={[{ label: models.forecast, value: 80, tone: 'bg-brand-500' }, { label: `${models.challenger} (challenger)`, value: 20, tone: 'bg-violet-400' }]} />
              </div>
              <div className="flex justify-between"><span className="text-gray-600">Price elasticity models</span><b className="font-semibold text-gray-900">1 · {models.elasticity}</b></div>
              <div className="text-[11px] text-gray-400">Model names are examples.</div>
            </div>
          </Card>
          <Card className="p-5">
            <div className="flex items-start justify-between gap-3">
              <div><div className="text-[15px] font-semibold text-gray-900">Guardrails</div><Sub>Set by the trading director</Sub></div>
              <LockedButton label="Change" why={noPerm} />
            </div>
            <div className="mt-3 divide-y divide-gray-100 text-[13px]">
              {[['Floor price', '£59'], ['Peak (cap) price', '£249'], ['Max price move per day', '25%'], ['RevPAR target', `${pf.revpar} per room night`]].map(([k, v]) => (
                <div key={k} className="flex justify-between py-2"><span className="text-gray-600">{k}</span><b className="font-semibold text-gray-900 tabular">{v}</b></div>
              ))}
            </div>
          </Card>
        </div>
      </div>

      <Card className="flex flex-wrap items-center gap-6 border-brand-200 bg-brand-50/40 p-6">
        <div className="min-w-0 flex-1">
          <div className="eyebrow !text-brand-700">Decision Logic · {models.logic}</div>
          <div className="mt-1 text-[17px] font-semibold text-gray-900">The engine moves hotels between strategies using your rules, and only asks when a change exceeds your thresholds.</div>
          <div className="mt-3 flex flex-wrap gap-x-6 gap-y-1 text-[13px] text-gray-600">
            <span><b className="font-semibold text-gray-900">{active}</b> active rules</span>
            <span>Approval above <b className="font-semibold text-gray-900">{st.thresholds.pm}%</b> (pricing manager) and <b className="font-semibold text-gray-900">{st.thresholds.cl}%</b> (commercial lead)</span>
            <span>Last changed {st.logicHistory[0]?.[0]} by {st.logicHistory[0]?.[1]}</span>
          </div>
        </div>
        <Button onClick={open} iconRight={<ChevronRight />}>Set decision logic for pricing model</Button>
      </Card>
    </div>
  )
}

const bands = ['Below 55%', '55–65%', '65–75%', '75–85%', '85–92%', 'Above 92%']

function ModelLogic({ st, set }: P) {
  const [more, setMore] = useState(false)
  const [param, setParam] = useState('Forecast occupancy (demand band)')
  const [up, setUp] = useState(85)
  const [down, setDown] = useState(60)
  const [anchors, setAnchors] = useState(() => Object.fromEntries(codeOrder.slice(0, 6).map((c, i) => [c, { volume: 18 + i * 4, rate: 26 + i * 5, cap: 40 + i * 6 }])) as Record<string, { volume: number; rate: number; cap: number }>)
  const [th, setTh] = useState<Thresholds>(st.thresholds)
  const me = who(st).name
  const log = (what: string, extra: Partial<AppState> = {}) => set({ logicHistory: [['Just now', me, what], ...st.logicHistory], ...extra })
  const d = st.ruleDraft
  const setD = (p: Partial<Rule>) => d && set({ ruleDraft: { ...d, ...p } })
  const startRule = () => set({ ruleDraft: { id: '', from: 'Any', signal: 'Forecast occupancy', op: '≥', value: '', then: 'R', active: true, intent: 'occupancy' } })
  const applyRule = () => {
    if (!d) return
    const r = { ...d, id: `r${st.rules.length + 1}-${d.signal.length}${d.value}` }
    log(`Added rule: ${ruleText(r)}`, { rules: [...st.rules, r], ruleDraft: null, email: 'logic' })
  }
  const counts = { none: 0, pm: 0, cl: 0 }
  recentMoves.forEach((m) => counts[approvalNeed(m, th)]++)
  const thChanged = JSON.stringify(th) !== JSON.stringify(st.thresholds)
  const num = 'h-8 w-16 rounded-lg border border-gray-200 bg-surface px-2 text-sm text-gray-900 tabular shadow-xs'

  return (
    <div className="flex flex-col gap-5">
      <button onClick={() => set({ logicView: 'overview', ruleDraft: null })} className="flex w-fit cursor-pointer items-center gap-1.5 text-[13px] font-medium text-brand-700 hover:underline"><ArrowLeft className="size-4" />Decision Logic overview</button>

      <Card className="p-6">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <div className="eyebrow">Section 1 · How the pricing logic works</div>
            <h2 className="mt-1 text-[19px] font-semibold tracking-tight text-gray-900">{models.logic}: the pricing ladder</h2>
            <p className="mt-1 max-w-[80ch] text-[13px] text-gray-600">Each hotel sits on one of six strategies, tied to a demand band. As demand moves between bands, the engine moves the hotel up or down the ladder, and your decision rules can move it directly when specific signals occur.</p>
          </div>
          <Button variant="ghost" size="sm" onClick={() => setMore(!more)} iconRight={<ChevronDown className={cx('transition-transform', more && 'rotate-180')} />}>{more ? 'Hide detail' : 'Detailed description'}</Button>
        </div>
        <div className="mt-5 grid grid-cols-6 items-end gap-2">
          {codeOrder.slice(0, 6).map((c, i) => (
            <div key={c} className="flex flex-col gap-1.5">
              <div className="rounded-t-lg border border-b-0 border-gray-200 bg-gradient-to-t from-gray-50 to-surface px-2.5 pt-2" style={{ height: 44 + i * 16 }}>
                <CodeChip code={c} />
              </div>
              <div className="text-[12.5px] font-semibold text-gray-900">{codeInfo[c].label}</div>
              <div className="text-[11px] text-gray-500">Demand {bands[i]}</div>
            </div>
          ))}
        </div>
        <div className="mt-2 flex justify-between text-[11px] text-gray-500"><span>← Prioritise occupancy</span><span>Prioritise rate →</span></div>
        {more && (
          <div className="mt-5 grid grid-cols-1 gap-3 border-t border-gray-100 pt-5 md:grid-cols-2">
            {codeOrder.map((c) => (
              <div key={c} className="flex gap-3 text-[12.5px]">
                <span className="w-16 flex-none"><CodeChip code={c} /></span>
                <span><b className="font-semibold text-gray-900">{codeInfo[c].label}.</b> <span className="text-gray-700">{codeInfo[c].desc}</span> <span className="text-gray-500">When to use: {codeInfo[c].when}</span></span>
              </div>
            ))}
            <div className="rounded-lg bg-gray-50 p-3 text-[12px] text-gray-600 md:col-span-2"><b className="font-semibold text-gray-800">How to use this page.</b> Set how the engine reads demand, the anchors for each strategy, and rules for moving between strategies. Then set when a change needs approval. Everything inside your thresholds is applied automatically and appears in the audit trail.</div>
          </div>
        )}
      </Card>

      <div className="eyebrow -mb-2">Section 2 · What you can set</div>

      <Card className="p-6">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h3 className="text-[17px] font-semibold text-gray-900">Rules for moving between strategies</h3>
            <Sub>IF a signal meets a condition, THEN move the hotel to a strategy. Rules apply within guardrails.</Sub>
          </div>
          {!d && <Button size="sm" icon={<Plus />} onClick={startRule}>Create rule</Button>}
        </div>
        <div className="mt-4 divide-y divide-gray-100 rounded-xl border border-gray-200">
          {st.rules.map((r) => (
            <div key={r.id} className={cx('flex items-center gap-3 px-4 py-2.5 text-[13px]', !r.active && 'opacity-50')}>
              <RuleSentence r={r} />
              <span className="ml-auto flex items-center gap-2">
                <Toggle on={r.active} onClick={() => { set({ rules: st.rules.map((x) => (x.id === r.id ? { ...x, active: !x.active } : x)) }); log(`${r.active ? 'Paused' : 'Resumed'} rule: ${ruleText(r)}`) }} />
                <button aria-label="Delete rule" onClick={() => log(`Removed rule: ${ruleText(r)}`, { rules: st.rules.filter((x) => x.id !== r.id) })} className="flex size-7 cursor-pointer items-center justify-center rounded-md text-gray-400 hover:bg-gray-100 hover:text-gray-700"><Trash2 className="size-3.5" /></button>
              </span>
            </div>
          ))}
        </div>
        {d && (
          <div className="mt-4 rounded-xl border border-brand-300 bg-brand-50/50 p-4">
            <div className="text-[13px] font-semibold text-gray-900">New rule</div>
            <div className="mt-3 flex flex-wrap items-center gap-2 text-[13px] font-medium text-gray-700">
              <span>When on</span>
              <Sel value={d.from} onChange={(v) => setD({ from: v })} options={['Any', ...codeOrder.slice(0, 6)]} label="Current strategy" />
              <span className="rounded bg-ink px-1.5 py-0.5 text-[11px] font-bold text-white">IF</span>
              <Sel value={d.signal} onChange={(v) => setD({ signal: v })} options={signalsList} label="Input signal" />
              <Sel value={d.op} onChange={(v) => setD({ op: v })} options={ops} label="Operator" />
              <input aria-label="Value" value={d.value} onChange={(e) => setD({ value: e.target.value })} placeholder="Value" className={cx(inputCls, 'h-9 w-24')} />
              {signalUnit[d.signal] && <span className="text-gray-500">{signalUnit[d.signal]}</span>}
              <span className="rounded bg-ink px-1.5 py-0.5 text-[11px] font-bold text-white">THEN</span>
              <Sel value={d.then} onChange={(v) => setD({ then: v })} options={thenOptions} label="Move to" />
            </div>
            <div className="mt-3 flex flex-wrap items-center gap-2 text-[13px] font-medium text-gray-700">
              <span>Intent</span>
              <select aria-label="Intent" value={d.intent} onChange={(e) => setD({ intent: e.target.value as ObjKey })} className="h-9 cursor-pointer rounded-lg border border-gray-200 bg-surface px-2.5 text-[13px] font-medium text-gray-900 shadow-xs">
                {objKeys.map((k) => <option key={k} value={k}>{objectives[k].label}</option>)}
              </select>
              <span className="font-normal text-gray-500">Judged on {objectives[d.intent].metric.toLowerCase()} for every change this rule makes.</span>
            </div>
            {d.value && <div className="mt-3 text-[12.5px] text-gray-600">Reads as: <b className="font-semibold text-gray-900">{ruleText(d)}</b>{codeOrder.includes(d.then as never) && <> · {codeInfo[d.then as keyof typeof codeInfo].desc}</>}</div>}
            <div className="mt-4 flex gap-2">
              <Button size="sm" disabled={!d.value} onClick={applyRule}>Apply rule</Button>
              <Button size="sm" variant="ghost" onClick={() => set({ ruleDraft: null })}>Cancel</Button>
              <span className="ml-auto self-center text-xs text-gray-500">Applying notifies the pricing manager and trading director.</span>
            </div>
          </div>
        )}
      </Card>

      <Card className="p-6">
        <h3 className="text-[17px] font-semibold text-gray-900">When a change needs approval</h3>
        <Sub>Changes inside these thresholds are applied automatically. Larger changes wait for a decision.</Sub>
        <div className="mt-4 grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,0.9fr)]">
          <div className="flex flex-col gap-3 text-[13px] text-gray-700">
            {([['pm', 'pmGbp', 'Pricing manager', personas.pm.name], ['cl', 'clGbp', 'Commercial lead', personas.cl.name]] as const).map(([p, g, role, name]) => (
              <div key={p} className="flex flex-wrap items-center gap-2 rounded-xl border border-gray-200 p-3">
                <span className="rounded bg-ink px-1.5 py-0.5 text-[11px] font-bold text-white">IF</span>
                price changes by more than
                <input aria-label={`${role} percentage threshold`} type="number" value={th[p]} onChange={(e) => setTh({ ...th, [p]: +e.target.value })} className={num} />%
                or
                <span className="flex items-center gap-1">£<input aria-label={`${role} value threshold`} type="number" value={th[g]} onChange={(e) => setTh({ ...th, [g]: +e.target.value })} className={num} /></span>
                <span className="rounded bg-ink px-1.5 py-0.5 text-[11px] font-bold text-white">THEN</span>
                request approval from <b className="font-semibold text-gray-900">{role}</b> <span className="text-gray-500">({name})</span>
              </div>
            ))}
            <div className="flex items-center gap-2">
              <Button size="sm" disabled={!thChanged || th.cl <= th.pm} onClick={() => log(`Changed approval thresholds: pricing manager above ${th.pm}% or £${th.pmGbp}, commercial lead above ${th.cl}% or £${th.clGbp}`, { thresholds: th })}>Apply thresholds</Button>
              {th.cl <= th.pm && <span className="text-xs text-red-600">The commercial lead threshold must be higher than the pricing manager threshold.</span>}
            </div>
          </div>
          <div className="rounded-xl bg-gray-50 p-4">
            <div className="text-[13px] font-semibold text-gray-900">With these thresholds</div>
            <div className="mb-3 text-xs text-gray-500">Applied to the {recentMoves.length} strategy moves of the last 4 weeks</div>
            <StackedBar h="h-4" segs={[{ label: 'Auto-applied', value: counts.none, tone: 'bg-emerald-500' }, { label: 'Pricing manager', value: counts.pm, tone: 'bg-amber-400' }, { label: 'Commercial lead', value: counts.cl, tone: 'bg-red-400' }]} unit=" moves" />
            <div className="mt-3 text-[12.5px] text-gray-700">About <b className="font-semibold text-gray-900">{Math.round((counts.pm + counts.cl) / 28)}</b> decisions a day would come to people. <b className="font-semibold text-gray-900">{Math.round((counts.none / recentMoves.length) * 100)}%</b> would be handled automatically.</div>
          </div>
        </div>
      </Card>

      <div className="grid grid-cols-1 gap-5 xl:grid-cols-2">
        <Card className="p-6">
          <h3 className="text-[17px] font-semibold text-gray-900">Moving between ladder steps</h3>
          <Sub>The input the engine reads, and when it moves one step</Sub>
          <div className="mt-4 flex flex-col gap-3 text-[13px] text-gray-700">
            <label className="flex flex-col gap-1.5"><span className="font-medium">Input parameter</span>
              <select value={param} onChange={(e) => setParam(e.target.value)} className={cx(inputCls, 'cursor-pointer')}>
                {['Forecast occupancy (demand band)', 'Booking pace vs last year', 'Pickup in the last 7 days'].map((o) => <option key={o}>{o}</option>)}
              </select>
            </label>
            <div className="flex flex-wrap items-center gap-2">Move up one step when it is at or above <input aria-label="Move up threshold" type="number" value={up} onChange={(e) => setUp(+e.target.value)} className={num} />%</div>
            <div className="flex flex-wrap items-center gap-2">Move down one step when it is at or below <input aria-label="Move down threshold" type="number" value={down} onChange={(e) => setDown(+e.target.value)} className={num} />%</div>
            <Button size="sm" variant="outline" className="w-fit" onClick={() => log(`Ladder movement: ${param}, up at ${up}%, down at ${down}%`)}>Apply</Button>
          </div>
        </Card>
        <Card className="p-6">
          <h3 className="text-[17px] font-semibold text-gray-900">Anchor points per strategy</h3>
          <Sub>BAR levels used by each strategy</Sub>
          <div className="mt-3 grid grid-cols-[1.3fr_1fr_1fr_1fr] gap-x-3 gap-y-1.5 text-[12.5px]">
            <span className="eyebrow">Strategy</span><span className="eyebrow">Volume</span><span className="eyebrow">Rate</span><span className="eyebrow">Cap</span>
            {codeOrder.slice(0, 6).map((c) => (
              <div key={c} className="contents">
                <span className="flex items-center gap-1.5"><CodeChip code={c} /><span className="truncate text-gray-700">{codeInfo[c].label}</span></span>
                {(['volume', 'rate', 'cap'] as const).map((k) => (
                  <input key={k} aria-label={`${codeInfo[c].label} ${k} anchor`} type="number" value={anchors[c][k]} onChange={(e) => setAnchors({ ...anchors, [c]: { ...anchors[c], [k]: +e.target.value } })} className="h-7 w-full rounded-md border border-gray-200 px-2 text-[12.5px] tabular" />
                ))}
              </div>
            ))}
          </div>
          <Button size="sm" variant="outline" className="mt-4" onClick={() => log('Updated anchor points per strategy')}>Apply anchors</Button>
        </Card>
      </div>

      <Card className="p-6">
        <h3 className="text-[17px] font-semibold text-gray-900">Change history</h3>
        <div className="mt-3 divide-y divide-gray-100">
          {st.logicHistory.map(([when, who, what], i) => (
            <div key={i} className="grid grid-cols-[90px_140px_minmax(0,1fr)] gap-3 py-2 text-[13px]">
              <span className="text-gray-500">{when}</span>
              <span className="font-medium text-gray-900">{who}</span>
              <span className="text-gray-700">{what}{i === 0 && when === 'Just now' && <Badge variant="brand">New</Badge>}</span>
            </div>
          ))}
        </div>
      </Card>
    </div>
  )
}

function Sel({ value, onChange, options, label }: { value: string; onChange: (v: string) => void; options: string[]; label: string }) {
  return (
    <select aria-label={label} value={value} onChange={(e) => onChange(e.target.value)} className="h-9 cursor-pointer rounded-lg border border-gray-200 bg-surface px-2.5 text-[13px] font-medium text-gray-900 shadow-xs">
      {options.map((o) => <option key={o} value={o}>{codeOrder.includes(o as never) ? `${o} · ${codeInfo[o as keyof typeof codeInfo].label}` : o}</option>)}
    </select>
  )
}

function RuleSentence({ r }: { r: Rule }) {
  const unit = r.signal !== 'Event category' ? signalUnit[r.signal] : ''
  const isTier = codeOrder.includes(r.then as never)
  return (
    <span className="flex flex-wrap items-center gap-1.5 text-gray-700">
      {r.from !== 'Any' && <><span className="text-gray-500">When on</span><CodeChip code={r.from as never} /></>}
      <span className="rounded bg-gray-100 px-1.5 py-0.5 text-[10.5px] font-bold text-gray-700">IF</span>
      <b className="font-semibold text-gray-900">{r.signal}</b> {r.op} <b className="font-semibold text-gray-900">{r.value}{unit}</b>
      <span className="rounded bg-gray-100 px-1.5 py-0.5 text-[10.5px] font-bold text-gray-700">THEN</span>
      {isTier ? <><span>move to</span><CodeChip code={r.then as never} /><span className="text-gray-500">{codeInfo[r.then as keyof typeof codeInfo].label}</span></> : <b className="font-semibold text-gray-900">{r.then.toLowerCase()}</b>}
      <span className="rounded-md bg-brand-50 px-1.5 py-0.5 text-[11px] font-medium text-brand-700">{objectives[r.intent].label}</span>
    </span>
  )
}
