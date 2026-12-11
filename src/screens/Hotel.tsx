import { Check, Gauge, ShieldCheck } from 'lucide-react'
import { codeInfo, confColor, gate, hotels, ladder, riskOf, sgn, shortName, type AppState, type Change, type SetState } from '../data'
import { Badge, Bar, Button, Card, Row, Segments, Sub, Table, cx } from '../components/ui'
import { CodeChip } from './Estate'

const dates = ['Fri 19 Dec', 'Sat 20 Dec', 'Sun 21 Dec', 'Mon 22 Dec', 'Tue 23 Dec', 'Wed 24 Dec', 'Thu 25 Dec']
const curOff = [0, 6, -4, -8, -6, 2, 8]
const pat = [1, 1.3, 0.7, 0.4, 0.3, 0.6, 0.8]
const confOff = [4, 0, -5, 6, 8, 3, -2]
const dem = [70, 88, 56, 40, 36, 60, 74]
const drivers: [string, number][] = [
  ['Booking pace', 0.45],
  ['Competitor rates', 0.3],
  ['Local events', 0.3],
  ['Weather and flights', 0.05],
  ['Price elasticity', -0.1],
]

export default function Hotel({ st, set }: { st: AppState; set: SetState }) {
  const H = hotels[st.hotel]
  const cs = st.changes
  const floor = Math.round(H.adr * 0.75)
  const cap = Math.round(H.adr * 1.35)
  const keyOf = (n: number) => st.hotel + '-' + n
  const setProp = (n: number, v: number | null) => {
    const p = { ...st.props }
    if (v === null) delete p[keyOf(n)]
    else p[keyOf(n)] = v
    return p
  }

  const N = dates.map((date, n) => {
    const cur = H.adr + curOff[n]
    const rec = Math.round(cur + H.d * pat[n])
    const conf = Math.max(35, Math.min(95, H.conf + confOff[n]))
    const g = gate(conf, st.autoT, st.manualT)
    const p: number | undefined = st.props[keyOf(n)]
    const ns = st.nstat[keyOf(n)]
    const used = p != null ? p : rec
    const r = riskOf(((used - cur) / cur) * 100)
    const oob = p != null && (p < floor || p > cap)
    const stt = ns === 'Dismissed' ? 'Dismissed' : p != null ? (p === rec ? 'Accepted' : 'Override') : 'Open'
    return { n, date, cur, rec, conf, g, p, oob, stt, r, manual: conf < st.manualT }
  })
  const accept = (n: number, rec: number) => set({ props: setProp(n, rec), nstat: { ...st.nstat, [keyOf(n)]: '' } })

  const xs = N[st.selN] || N[0]
  const dd = xs.rec - xs.cur
  const audit = [
    { t: '08:02', e: 'Demand model v3.2 generated suggestion' },
    { t: '08:02', e: 'Guardrails checked: passed' },
    xs.stt === 'Open' ? { t: 'Now', e: 'Awaiting decision by John Smith' } : { t: 'Now', e: xs.stt + ' by John Smith' },
  ]
  const gateWhy = xs.conf >= st.autoT ? 'High confidence. Eligible for bulk acceptance.' : xs.conf >= st.manualT ? 'Medium confidence. Review before accepting.' : 'Low confidence. Manual decision only, accepting is disabled.'

  const chosen = N.filter((o) => o.p != null) as (typeof N[number] & { p: number })[]
  const anyOv = chosen.some((o) => o.p !== o.rec)
  const oob = chosen.find((o) => o.oob)
  const needNote = anyOv && st.note.trim().length < 4
  const blocked = chosen.length === 0 || !!oob || needNote
  const msg = chosen.length === 0 ? 'Accept or enter a rate for at least one night.' : oob ? `Rate for ${oob.date} is outside floor £${floor} or cap £${cap}.` : needNote ? 'Add a reason for the override.' : 'Within floors and caps. Ready to submit.'
  const maxR = Math.max(1, ...chosen.map((o) => riskOf(((o.p - o.cur) / o.cur) * 100)))

  const submit = () => {
    const avg = (a: number[]) => Math.round(a.reduce((t, c) => t + c, 0) / a.length)
    const ch: Change = {
      hotel: shortName(H.name),
      title: `${chosen.length} night${chosen.length > 1 ? 's' : ''} · ${chosen[0].date}${chosen.length > 1 ? ' to ' + chosen[chosen.length - 1].date : ''}`,
      from: '£' + avg(chosen.map((o) => o.cur)) + ' avg',
      to: '£' + avg(chosen.map((o) => o.p)) + ' avg',
      risk: maxR,
      by: 'You (John Smith)',
      route: 'Regional RM ' + H.region,
      status: 'Pending',
      checks: [[1, 'Passes rate sheet'], [1, 'Within floors and caps'], [1, 'Approver differs from creator']],
      why: `Risk level ${maxR}, ${H.region} region.`,
      log: [['Now', 'Submitted by John Smith' + (anyOv ? ' with override reason' : '')]],
      intended: '£' + avg(chosen.map((o) => o.p)),
      live: '£' + avg(chosen.map((o) => o.cur)),
      type: 'Rate override',
      run: 'Hourly run',
      msgs: chosen.length * 2,
      origin: 'Exception: ' + (st.thread ? st.thread.name : H.name),
    }
    const p = { ...st.props }
    N.forEach((o) => delete p[keyOf(o.n)])
    set({ changes: [...cs, ch], props: p, note: '', screen: 'changes', reviewTab: 'audit', cfilter: 'approval', selC: cs.length })
  }
  const acceptAll = () => {
    const p = { ...st.props }
    N.forEach((o) => {
      if (o.conf >= st.autoT && p[keyOf(o.n)] == null) p[keyOf(o.n)] = o.rec
    })
    set({ props: p })
  }
  const noStrat = H.strategy.startsWith('None')
  const L = ladder(st, st.hotel)
  const cols = '110px 90px 70px 170px 190px 80px'
  const stTone: Record<string, string> = { Open: 'text-gray-500', Accepted: 'text-positive', Override: 'text-brand-700', Dismissed: 'text-gray-400 line-through' }

  return (
    <div className="grid grid-cols-1 items-start gap-6 xl:grid-cols-[minmax(0,1fr)_360px]">
      <div className="flex min-w-0 flex-col gap-4">
        <div className="flex flex-wrap items-center gap-2 text-[13px]">
          <span className="rounded-lg border border-gray-200 bg-surface px-3 py-1.5">
            Room type: <b className="font-semibold text-gray-900">Double</b>
          </span>
          <span className="flex items-center gap-2 rounded-lg border border-gray-200 bg-surface py-1 pr-1 pl-3">
            Strategy <CodeChip code={L.code} />
            <span className="pr-2 text-gray-500">
              {codeInfo[L.code].label} · −{L.lim.down} / +{L.lim.up} steps
            </span>
          </span>
          <span className="flex items-center gap-2 rounded-lg border border-gray-200 bg-surface px-3 py-1.5 tabular">
            BAR {L.from} → <b className="font-semibold text-gray-900">BAR {L.to}</b>
            {L.capped && <span className="text-amber-700">· engine wants BAR {L.target}</span>}
          </span>
          <span className="flex items-center gap-2 rounded-lg border border-gray-200 bg-surface py-1 pr-1 pl-3">
            Calendar <Badge variant={noStrat ? 'warning' : 'success'}>{H.strategy}</Badge>
          </span>
          <span className="rounded-lg border border-gray-200 bg-surface px-3 py-1.5 tabular">
            Floor £{floor} · cap £{cap}
          </span>
          <Button variant="outline" size="sm" onClick={acceptAll} icon={<Check />} className="ml-auto">
            Accept all auto-eligible
          </Button>
        </div>

        <Table cols={cols} head={['Night', 'Demand', 'Current', 'Suggested', 'Your rate', 'Risk']} minWidth={780}>
          {N.map((o) => (
            <Row key={o.n} cols={cols} onClick={() => set({ selN: o.n })} active={o.n === st.selN}>
              <span className="whitespace-nowrap">
                <div className="font-medium text-gray-900">{o.date}</div>
                <div className={cx('text-[11px] font-medium', stTone[o.stt])}>{o.stt}</div>
              </span>
              <Bar pct={dem[o.n]} />
              <span>£{o.cur}</span>
              <span className="flex flex-col items-start gap-1 whitespace-nowrap">
                <span>
                  <b className="font-semibold text-gray-900">£{o.rec}</b> <span className="text-xs text-gray-500">{sgn(o.rec - o.cur)}</span>
                </span>
                <Badge variant={o.g[1]}>
                  {o.conf}% · {o.g[0]}
                </Badge>
              </span>
              <span className="flex items-center gap-1.5" onClick={(e) => e.stopPropagation()}>
                <span className="text-gray-500">£</span>
                <input
                  type="number"
                  value={o.p ?? ''}
                  placeholder="Rate"
                  onChange={(e) => {
                    const v = e.target.value
                    set({ props: setProp(o.n, v === '' ? null : +v), nstat: { ...st.nstat, [keyOf(o.n)]: '' } })
                  }}
                  className={cx('h-8 w-[72px] rounded-lg border bg-surface px-2 text-sm', o.oob ? 'border-red-400' : 'border-gray-200')}
                />
                <Button variant="ghost" size="sm" disabled={o.manual} onClick={() => accept(o.n, o.rec)}>
                  Accept
                </Button>
              </span>
              <span>
                <Badge variant={o.r >= 5 ? 'destructive' : o.r >= 3 ? 'warning' : 'success'}>Risk {o.r}</Badge>
              </span>
            </Row>
          ))}
        </Table>

        <Card className="flex flex-col gap-3 p-5">
          <div className="flex flex-wrap justify-between gap-2">
            <b className="text-[15px] font-semibold text-gray-900">
              {chosen.length} night{chosen.length === 1 ? '' : 's'} ready to submit
            </b>
            <span className="text-[13px] text-gray-500">Routes to Regional RM {H.region}</span>
          </div>
          <textarea
            value={st.note}
            onChange={(e) => set({ note: e.target.value })}
            placeholder="Reason, required when your rate differs from the suggestion"
            className="min-h-16 resize-y rounded-lg border border-gray-200 p-3 text-sm placeholder:text-gray-400"
          />
          <div className="flex flex-wrap items-center gap-3">
            <Button disabled={blocked} onClick={submit}>
              Submit for approval
            </Button>
            <span className={cx('text-[13px]', blocked ? 'text-gray-500' : 'font-medium text-positive')}>{msg}</span>
          </div>
        </Card>
      </div>

      <Card className="flex flex-col gap-5 p-6 xl:sticky xl:top-0">
        <div>
          <div className="eyebrow">Why this price · {xs.date}</div>
          <div className="mt-3 flex items-end gap-4">
            <div>
              <Sub>Current</Sub>
              <div className="text-xl font-medium text-gray-600 tabular">£{xs.cur}</div>
            </div>
            <span className="pb-1 text-gray-300">→</span>
            <div>
              <Sub>Suggested</Sub>
              <div className="text-[34px] leading-none font-semibold tracking-tight text-positive tabular">£{xs.rec}</div>
            </div>
          </div>
        </div>
        <div>
          <div className="mb-2 flex justify-between text-[13px]">
            <b className="flex items-center gap-1.5 font-semibold text-gray-900">
              <Gauge className="size-4 text-gray-500" />
              Confidence {xs.conf}%
            </b>
            <span className="text-gray-500 tabular">
              Range £{floor}–£{cap}
            </span>
          </div>
          <Segments conf={xs.conf} tone={confColor(xs.conf, st.autoT, st.manualT)} big />
          <div className="mt-2 text-xs text-gray-500">{gateWhy}</div>
        </div>
        <div className="border-t border-gray-100 pt-5">
          <div className="mb-2 text-sm font-semibold text-gray-900">What moved the price</div>
          {drivers.map(([l, w]) => (
            <div key={l} className="grid grid-cols-[130px_1fr_56px] items-center gap-2 py-1.5 text-[13px]">
              <span className="text-gray-700">{l}</span>
              <Bar pct={(Math.abs(w) / 0.45) * 100} tone={w >= 0 ? 'bg-brand-500' : 'bg-amber-400'} />
              <span className="text-right tabular">
                {w * dd >= 0 ? '+' : '−'}£{Math.abs(w * dd).toFixed(1)}
              </span>
            </div>
          ))}
          <div className="mt-1 text-xs text-gray-500">Competitor set refreshed 11 min ago</div>
        </div>
        <div className="flex gap-3 rounded-xl border border-gray-200 bg-gray-50/70 p-4 text-[13px] leading-relaxed text-gray-700">
          <ShieldCheck className="mt-0.5 size-4 flex-none text-brand-600" />
          <span>
            <b className="font-semibold text-gray-900">Guardrails:</b> inside floor £{floor} and cap £{cap}. Move of {sgn(dd)} is under the 20% limit.
          </span>
        </div>
        <div>
          <div className="mb-2 text-sm font-semibold text-gray-900">Audit trail</div>
          {audit.map((a, i) => (
            <div key={i} className="flex gap-3 py-1 text-[13px]">
              <span className="w-11 flex-none text-gray-500 tabular">{a.t}</span>
              <span className="text-gray-700">{a.e}</span>
            </div>
          ))}
        </div>
        <div className="flex gap-2">
          <Button disabled={xs.manual} onClick={() => accept(xs.n, xs.rec)} className="flex-1">
            Accept suggestion
          </Button>
          <Button variant="outline" onClick={() => set({ props: setProp(xs.n, null), nstat: { ...st.nstat, [keyOf(xs.n)]: 'Dismissed' } })}>
            Dismiss
          </Button>
        </div>
        <div className="-mt-2 text-xs text-gray-500">To override, type your own rate in the table.</div>
      </Card>
    </div>
  )
}
