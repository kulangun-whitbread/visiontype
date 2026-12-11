import { ArrowLeft, ChevronDown, ChevronUp, Plus, TriangleAlert } from 'lucide-react'
import { codeInfo, codeOrder, conflictsList, enforceItems, limits, mixes, paramValue, params, roles, tierForRisk, type AppState, type Builder, type Change, type SetState } from '../data'
import { AgentCard, Badge, Button, Card, Field, Pill, Row, Sub, Table, Toggle, cx, inputCls } from '../components/ui'
import { CodeChip, StrategyTag } from './Estate'

type P = { st: AppState; set: SetState }

const barTones = ['bg-brand-200 text-brand-900', 'bg-violet-200 text-violet-900', 'bg-sky-200 text-sky-900', 'bg-amber-200 text-amber-900', 'bg-emerald-200 text-emerald-900']

export function Strategies({ st, set }: P) {
  const L = st.order.map((i) => st.strats[i])
  const mv = (i: number, d: number) => () => {
    const o = st.order.slice()
    const j = i + d
    if (j < 0 || j >= o.length) return
    ;[o[i], o[j]] = [o[j], o[i]]
    set({ order: o })
  }
  const conflicts = conflictsList(st)
  const cols = '1.6fr 1.3fr .8fr .9fr 1.2fr 1.1fr .9fr 1.3fr'
  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <span className="text-sm text-gray-500">A calendar strategy applies a strategy tier to a scope for a set window, such as an event or holiday.</span>
        <Button size="sm" icon={<Plus />} onClick={() => set({ builder: true })}>
          New strategy
        </Button>
      </div>
      <Card className="p-6">
        <div className="text-[17px] font-semibold text-gray-900">December timeline and priority</div>
        <div className="mt-0.5 mb-5 text-[13px] text-gray-500">Reorder to set priority. Where scope and dates overlap, the higher priority sets the levers.</div>
        <div className="overflow-x-auto">
          <div className="grid min-w-[720px] grid-cols-[280px_1fr] items-center gap-x-4 gap-y-2.5">
            <div />
            <div className="flex justify-between text-[11px] font-medium text-gray-400">
              {['1 Dec', '8', '15', '22', '31'].map((d) => (
                <span key={d}>{d}</span>
              ))}
            </div>
            {L.map((y, i) => (
              <div key={y.name} className="contents">
                <div className="flex items-center gap-2 text-[13px]">
                  <span className="flex size-6 flex-none items-center justify-center rounded-full border border-gray-300 text-[11px] font-semibold text-gray-700">{i + 1}</span>
                  <span className="min-w-0 flex-1 truncate font-medium text-gray-900">{y.name}</span>
                  <button aria-label="Move up" onClick={mv(i, -1)} disabled={i === 0} className="flex size-6 cursor-pointer items-center justify-center rounded-md border border-gray-200 text-gray-500 hover:bg-gray-50 disabled:opacity-40">
                    <ChevronUp className="size-3.5" />
                  </button>
                  <button aria-label="Move down" onClick={mv(i, 1)} disabled={i === L.length - 1} className="flex size-6 cursor-pointer items-center justify-center rounded-md border border-gray-200 text-gray-500 hover:bg-gray-50 disabled:opacity-40">
                    <ChevronDown className="size-3.5" />
                  </button>
                </div>
                <div className="relative h-8 rounded-lg bg-gray-50">
                  <div
                    className={cx('absolute top-1 h-6 overflow-hidden rounded-md px-2 text-[11px] leading-6 font-medium whitespace-nowrap', barTones[i % 5])}
                    style={{ left: ((y.s - 1) / 31) * 100 + '%', width: ((y.e - y.s + 1) / 31) * 100 + '%' }}
                  >
                    {y.scope.join(', ')}
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      </Card>
      {conflicts.length > 0 && (
        <AgentCard title={`Overlaps detected · ${conflicts.length} ${conflicts.length === 1 ? 'overlap' : 'overlaps'}`}>
          <ul className="space-y-1.5 text-sm text-gray-700">
            {conflicts.map((c) => (
              <li key={c} className="flex gap-2">
                <TriangleAlert className="mt-0.5 size-4 flex-none text-amber-500" />
                {c}
              </li>
            ))}
          </ul>
          <div className="mt-3 text-xs text-gray-500">Open question for Whitbread: should the stricter guardrail always win, or the guardrail of the winning strategy?</div>
        </AgentCard>
      )}
      <Table cols={cols} head={['Name', 'Strategy tier', 'Trigger', 'Window', 'Objective', 'Owner', 'Status', 'Outcome']} minWidth={1040}>
        {L.map((x) => (
          <Row key={x.name} cols={cols} className="text-[13px]">
            <span className="font-semibold text-gray-900">{x.name}</span>
            <span title={codeInfo[x.tier].desc}><StrategyTag code={x.tier} /></span>
            <span>{x.trigger}</span>
            <span>
              {x.s}–{x.e} Dec
            </span>
            <span>{x.obj}</span>
            <span>{x.owner}</span>
            <span>
              <Badge variant={x.status === 'Active' ? 'success' : 'warning'} dot>
                {x.status}
              </Badge>
            </span>
            <span className="text-gray-500">{x.outcome}</span>
          </Row>
        ))}
      </Table>
      <TierGuide />
    </div>
  )
}

/** Reference for the strategy tiers, ordered from volume-focused to rate-focused. */
export function TierGuide() {
  const model = codeOrder.filter((c) => c !== 'OFF')
  return (
    <Card className="p-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <div className="text-[17px] font-semibold text-gray-900">Strategy tiers</div>
          <Sub>What each tier does, and when to use it.</Sub>
        </div>
        <div className="flex items-center gap-2 text-xs text-gray-500">
          <span>Prioritise occupancy</span>
          <span className="h-1.5 w-28 rounded-full bg-gradient-to-r from-sky-300 via-violet-300 to-orange-300" />
          <span>Prioritise rate</span>
        </div>
      </div>
      <div className="mt-5 grid grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-3">
        {model.map((c) => (
          <div key={c} className="flex flex-col gap-2 rounded-xl border border-gray-200 p-4">
            <div className="flex items-center gap-2">
              <CodeChip code={c} big />
              <b className="text-sm font-semibold text-gray-900">{codeInfo[c].label}</b>
            </div>
            <p className="text-[13px] leading-relaxed text-gray-700">{codeInfo[c].desc}</p>
            <p className="mt-auto border-t border-gray-100 pt-2 text-xs leading-relaxed text-gray-500">
              <b className="font-semibold text-gray-700">When to use:</b> {codeInfo[c].when}
            </p>
          </div>
        ))}
      </div>
      <div className="mt-3 flex flex-col gap-2 rounded-xl border border-dashed border-gray-300 bg-gray-50/70 p-4 sm:flex-row sm:items-start sm:gap-4">
        <div className="flex flex-none items-center gap-2">
          <CodeChip code="OFF" big />
          <b className="text-sm font-semibold text-gray-900">{codeInfo.OFF.label}</b>
        </div>
        <div className="text-[13px] leading-relaxed text-gray-700">
          {codeInfo.OFF.desc} <span className="text-gray-500"><b className="font-semibold text-gray-700">When to use:</b> {codeInfo.OFF.when}</span>
        </div>
      </div>
    </Card>
  )
}

export function StrategyBuilder({ st, set }: P) {
  const b = st.b
  const cs = st.changes
  const upd = (p: Partial<Builder>) => set({ b: { ...b, ...p } })
  const opts: [keyof Builder, string, string[]][] = [
    ['trigger', 'Trigger', ['Date', 'Event', 'Demand threshold', 'Manual']],
    ['scope', 'Scope', ['All hotels', 'London', 'Wales', 'Scotland', 'Midlands', 'South']],
    ['objective', 'Objective', ['Protect rate', 'Maximise RevPAR', 'Fill rooms', 'Net contribution']],
  ]
  const rk = (l: number) => {
    const adr = 108 + l * 5, occ = 88 - l * 2.4
    return { occ, rev: (adr * occ) / 100, spill: 9 - l * 1.2, spoil: 3 + l * 1.6 }
  }
  const revs = [1, 2, 3, 4, 5, 6].map((l) => rk(l).rev)
  const mxr = Math.max(...revs)
  const cr = rk(b.risk)
  const behaviour = `For ${b.scope} at risk level ${b.risk}, the engine will ${mixes[b.mix].carry}, aiming to ${b.objective.toLowerCase()}, never outside £${b.floor}–£${b.cap} or beyond ${b.move}% per run. Where it overlaps a lower priority strategy, this one sets the levers.`

  const newStrat = (outcome: string) => {
    const dS = +b.start.slice(8, 10) || 1, dE = +b.end.slice(8, 10) || dS, inDec = b.start.slice(5, 7) === '12'
    return { dS, dE, s: { name: b.name, trigger: b.trigger, s: inDec ? dS : 1, e: inDec ? Math.max(dS, dE) : 31, scope: [b.scope === 'All hotels' ? 'All' : b.scope], obj: b.objective, owner: b.owner, status: 'Draft', outcome, tier: tierForRisk(b.risk) } }
  }
  const save = () => {
    const { s } = newStrat('—')
    set({ strats: [...st.strats, s], order: [...st.order, st.strats.length], builder: false })
  }
  const submit = () => {
    const { s, dS, dE } = newStrat('In review')
    const ch: Change = { hotel: b.scope, title: `${b.name} strategy · ${dS}–${dE} Dec`, from: 'No strategy', to: `${codeInfo[tierForRisk(b.risk)].label} (${tierForRisk(b.risk)}), ${b.objective.toLowerCase()}`, risk: b.risk, by: 'You (John Smith)', route: b.risk >= 5 ? 'Head of Revenue' : 'Regional RM', status: 'Pending', checks: [[1, 'Passes rate sheet'], [1, `Floor £${b.floor}, cap £${b.cap} valid`], [1, 'Approver differs from creator']], why: `Risk level ${b.risk}.`, log: [['Now', 'Submitted by John Smith']], intended: b.objective, live: 'No strategy', type: 'Strategy', run: 'Overnight run', msgs: 120, origin: 'Insight: ' + (st.thread ? st.thread.name : b.name) }
    set({ strats: [...st.strats, s], order: [...st.order, st.strats.length], builder: false, changes: [...cs, ch], screen: 'changes', reviewTab: 'audit', cfilter: 'approval', selC: cs.length })
  }

  return (
    <div className="flex flex-col gap-4">
      <button onClick={() => set({ builder: false })} className="flex w-fit cursor-pointer items-center gap-1.5 text-[13px] font-medium text-brand-700 hover:underline">
        <ArrowLeft className="size-4" /> Strategies
      </button>
      <div className="grid grid-cols-1 items-start gap-6 xl:grid-cols-[minmax(0,1fr)_440px]">
        <Card className="flex flex-col gap-6 p-6">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <Field label="Name">
              <input value={b.name} onChange={(e) => upd({ name: e.target.value })} className={inputCls} />
            </Field>
            <Field label="Owner">
              <input value={b.owner} onChange={(e) => upd({ owner: e.target.value })} className={inputCls} />
            </Field>
          </div>
          {opts.slice(0, 1).map(([k, l, list]) => (
            <OptRow key={k} label={l} list={list} value={b[k] as string} onPick={(v) => upd({ [k]: v })} />
          ))}
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <Field label="Starts">
              <input type="date" value={b.start} onChange={(e) => upd({ start: e.target.value })} className={inputCls} />
            </Field>
            <Field label="Ends">
              <input type="date" value={b.end} onChange={(e) => upd({ end: e.target.value })} className={inputCls} />
            </Field>
          </div>
          {opts.slice(1).map(([k, l, list]) => (
            <OptRow key={k} label={l} list={list} value={b[k] as string} onPick={(v) => upd({ [k]: v })} />
          ))}
          <div className="rounded-xl border border-gray-200 p-5">
            <div className="flex items-baseline justify-between gap-3">
              <b className="text-sm font-semibold text-gray-900">Strategy tier</b>
              <span className="flex items-center gap-2 text-[17px] font-semibold tracking-tight text-gray-900">
                <CodeChip code={tierForRisk(b.risk)} big />
                {codeInfo[tierForRisk(b.risk)].label}
              </span>
            </div>
            <div className="mt-0.5 mb-3 text-xs text-gray-500">Move left to prioritise occupancy, right to prioritise rate.</div>
            <input type="range" min={1} max={6} step={1} value={b.risk} onChange={(e) => upd({ risk: +e.target.value })} className="w-full" aria-label="Strategy tier" />
            <div className="mt-1 grid grid-cols-6 text-center text-[11px] font-medium text-gray-500">
              {codeOrder.slice(0, 6).map((c) => (
                <span key={c} className={cx(tierForRisk(b.risk) === c && 'text-brand-700')}>{c}</span>
              ))}
            </div>
            <div className="mt-3 rounded-lg bg-gray-50 p-3 text-xs leading-relaxed text-gray-600">
              {codeInfo[tierForRisk(b.risk)].desc} <span className="text-gray-500"><b className="font-semibold text-gray-700">When to use:</b> {codeInfo[tierForRisk(b.risk)].when}</span>
            </div>
          </div>
          <div className="rounded-xl border border-gray-200 bg-gray-50/70 p-5">
            <div className="mb-3 eyebrow">Guardrails</div>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              {(
                [
                  ['floor', 'Floor (£)'],
                  ['cap', 'Cap (£)'],
                  ['move', 'Max move per run (%)'],
                ] as [keyof Builder, string][]
              ).map(([k, l]) => (
                <Field key={k} label={l}>
                  <input type="number" value={b[k] as number} onChange={(e) => upd({ [k]: +e.target.value })} className={inputCls} />
                </Field>
              ))}
            </div>
          </div>
          <div className="flex flex-wrap gap-2">
            <Button onClick={submit}>Submit for approval</Button>
            <Button variant="outline" onClick={save}>
              Save as draft
            </Button>
            <Button variant="ghost" onClick={() => set({ builder: false })}>
              Cancel
            </Button>
          </div>
        </Card>

        <div className="flex flex-col gap-4">
          <Card className="p-5">
            <AgentCard title="What the engine will do">
              <p className="text-[13px] leading-relaxed text-gray-700">{behaviour}</p>
            </AgentCard>
          </Card>
          <Card className="p-5">
            <div className="text-sm font-semibold text-gray-900">Effect of risk appetite</div>
            <Sub>Estimated RevPAR, London group</Sub>
            <div className="mt-4 flex h-32 items-end gap-2.5">
              {revs.map((v, i) => (
                <div key={i} className="flex h-full flex-1 flex-col items-center justify-end gap-1">
                  <span className="text-[11px] text-gray-600 tabular">£{v.toFixed(0)}</span>
                  <div className={cx('w-full rounded-t-md', i + 1 === b.risk ? 'bg-brand-600' : 'bg-brand-200')} style={{ height: (v / mxr) * 72 + '%' }} />
                  <span className={cx('text-[11px]', i + 1 === b.risk ? 'font-semibold text-brand-700' : 'text-gray-500')}>L{i + 1}</span>
                </div>
              ))}
            </div>
            <div className="mt-4 flex justify-between border-t border-gray-100 pt-3 text-xs text-gray-500">
              {[
                ['Occ.', cr.occ.toFixed(0) + '%'],
                ['Spill', cr.spill.toFixed(1) + '%'],
                ['Spoil', cr.spoil.toFixed(1) + '%'],
              ].map(([k, v]) => (
                <span key={k}>
                  {k} <b className="font-semibold text-gray-900">{v}</b>
                </span>
              ))}
            </div>
            <div className="mt-2 text-[11px] text-gray-400">Illustrative. Spill and spoil need Whitbread's definitions.</div>
          </Card>
          <Card className="p-5">
            <div className="text-sm font-semibold text-gray-900">Lever mix</div>
            <Sub>Which levers to pull, compared by net contribution</Sub>
            <div className="mt-3 flex flex-col gap-2">
              {mixes.map((m, i) => (
                <button
                  key={m.name}
                  onClick={() => upd({ mix: i })}
                  className={cx(
                    'grid cursor-pointer grid-cols-[1fr_auto] gap-x-3 gap-y-0.5 rounded-lg border px-3.5 py-2.5 text-left text-[13px] tabular transition-colors',
                    i === b.mix ? 'border-brand-300 bg-brand-50 ring-1 ring-brand-300' : 'border-gray-200 bg-surface hover:border-gray-300',
                  )}
                >
                  <span className="flex items-center gap-2">
                    <b className="font-semibold text-gray-900">{m.name}</b>
                    {i === 1 && <Badge variant="brand">Recommended</Badge>}
                  </span>
                  <b className="font-semibold text-positive">£{m.net}k net</b>
                  <span className="text-xs text-gray-500">{m.desc}</span>
                  <span className="text-xs text-gray-500">RevPAR £{m.rev}</span>
                </button>
              ))}
            </div>
            <div className="mt-3 text-xs text-gray-500">Highest RevPAR is not the best mix: discounting lifts RevPAR but costs more to deliver.</div>
          </Card>
        </div>
      </div>
    </div>
  )
}

function OptRow({ label, list, value, onPick }: { label: string; list: string[]; value: string; onPick: (v: string) => void }) {
  return (
    <div>
      <div className="mb-2 text-[13px] font-medium text-gray-700">{label}</div>
      <div className="flex flex-wrap gap-2">
        {list.map((l) => (
          <Pill key={l} on={value === l} onClick={() => onPick(l)}>
            {l}
          </Pill>
        ))}
      </div>
    </div>
  )
}

export function Params({ st, set }: P) {
  const cs = st.changes
  const cols = '1.7fr .9fr .9fr 1.4fr 1.3fr 1fr 140px'
  return (
    <div className="flex flex-col gap-3">
      <p className="max-w-[90ch] text-sm text-pretty text-gray-500">
        The standing settings the engine reads: anchors, limits and restrictions. Current values come live from RMS, so there is nothing to export and check by hand. Anchors and limits apply on the overnight run, restrictions on the hourly run. Values are illustrative.
      </p>
      <Table cols={cols} head={['Parameter', 'Type', 'Current', 'Proposed', 'Requested by', 'Applies', '']} minWidth={960}>
        {params.map((p, i) => {
          const raw = st.pv[i] != null ? st.pv[i] : p.def
          const v = paramValue(p, raw)
          const done = !!st.pdone[i]
          const go = () => {
            if (done) return
            const hotel = p.h.split(' · ')[0]
            const ch: Change = { hotel, title: `${p.k} · ${p.cur} to ${v}`, from: p.cur, to: v, risk: p.risk, by: 'You (John Smith)', route: p.risk >= 5 ? 'Head of Revenue' : 'Regional RM', status: 'Pending', checks: [[1, 'Passes rate sheet'], [1, 'Within limits'], [1, 'Approver differs from creator']], why: `Risk level ${p.risk}.`, log: [['Now', 'Submitted by John Smith']], intended: v, live: p.cur, type: p.t === 'Restriction' ? 'Restriction' : 'Parameter', run: p.run, msgs: p.msgs, origin: 'Request from ' + p.by }
            set({ pdone: { ...st.pdone, [i]: true }, changes: [...cs, ch], screen: 'changes', reviewTab: 'audit', cfilter: 'approval', selC: cs.length, thread: { name: `${p.k} · ${hotel}` } })
          }
          return (
            <Row key={p.k} cols={cols}>
              <span>
                <div className="font-semibold text-gray-900">{p.k}</div>
                <Sub>{p.h}</Sub>
              </span>
              <span>
                <Badge>{p.t}</Badge>
              </span>
              <span>{p.cur}</span>
              <span>
                {p.options ? (
                  <span className="relative inline-flex">
                    <select
                      value={raw}
                      onChange={(e) => set({ pv: { ...st.pv, [i]: e.target.value } })}
                      className="h-8 w-full max-w-44 cursor-pointer appearance-none rounded-lg border border-gray-200 bg-surface pr-8 pl-2 text-sm shadow-xs"
                    >
                      {p.options.map((o) => (
                        <option key={o}>{o}</option>
                      ))}
                    </select>
                    <ChevronDown className="pointer-events-none absolute top-2 right-2 size-4 text-gray-400" />
                  </span>
                ) : (
                  <span className="flex items-center gap-1.5 text-sm text-gray-600">
                    {p.pre && <span>{p.pre}</span>}
                    <input
                      type="number"
                      min={0}
                      value={raw}
                      aria-label={`${p.k} proposed value`}
                      onChange={(e) => set({ pv: { ...st.pv, [i]: e.target.value } })}
                      className="h-8 w-16 rounded-lg border border-gray-200 px-2 text-sm text-gray-900 tabular"
                    />
                    {p.suf && <span>{p.suf}</span>}
                  </span>
                )}
              </span>
              <span className="text-[13px]">{p.by}</span>
              <span className="text-[13px]">{p.run}</span>
              <span>
                <Button variant="outline" size="sm" disabled={done} onClick={go}>
                  {done ? 'Proposed' : 'Propose change'}
                </Button>
              </span>
            </Row>
          )
        })}
      </Table>
    </div>
  )
}

export function Guard({ st, set }: P) {
  const cols = '1.4fr 1fr 1.3fr 1fr 1fr'
  return (
    <div className="grid grid-cols-1 items-start gap-6 xl:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)]">
      <Table cols={cols} head={['Role', 'Region', 'Can do', 'Approves up to', 'Max move']} minWidth={640}>
        {roles.map((r) => (
          <Row key={r.role} cols={cols}>
            <span>
              <div className="font-semibold text-gray-900">{r.role}</div>
              <Sub>{r.n}</Sub>
            </span>
            <span>{r.region}</span>
            <span className="text-[13px]">{r.can}</span>
            <span>{r.lim}</span>
            <span>{r.move}</span>
          </Row>
        ))}
      </Table>
      <div className="flex flex-col gap-4">
        <Card className="p-5">
          <div className="mb-2 text-[15px] font-semibold text-gray-900">Floors, caps and maximum move</div>
          {limits.map((l) => (
            <div key={l.k} className="flex justify-between border-t border-gray-100 py-3 text-sm first-of-type:border-t-0">
              <span className="text-gray-600">{l.k}</span>
              <span className="font-semibold text-gray-900 tabular">{l.v}</span>
            </div>
          ))}
        </Card>
        <Card className="p-5">
          <div className="mb-2 text-[15px] font-semibold text-gray-900">Enforced on every change</div>
          {enforceItems.map((t, i) => (
            <div key={t} className="flex items-center justify-between py-2 text-[13px] text-gray-700">
              <span>{t}</span>
              <Toggle on={!!st.tog[i]} onClick={() => set({ tog: { ...st.tog, [i]: !st.tog[i] } })} />
            </div>
          ))}
        </Card>
      </div>
    </div>
  )
}
