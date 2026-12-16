import { Mail, X } from 'lucide-react'
import { plainEvent, type AppState, type SetState } from '../data'
import { objectives, openHours, portfolioOf, ruleText, teams, tradingDirector, WEMBLEY } from '../flow'
import { Button, cx } from './ui'
import { CodeChip } from '../screens/Estate'

/** Email notifications shown in the story: approvals waiting, and decision logic changed. */
export default function Email({ st, set }: { st: AppState; set: SetState }) {
  if (!st.email) return null
  const close = () => set({ email: null })
  const personas = teams[st.team]
  const pf = portfolioOf(st.portfolio === 'whole' ? 'london' : st.portfolio)
  const isApprovals = st.email === 'approvals'
  const pending = st.lchanges.filter((c) => c.status === 'pending_cl' && c.portfolio === teams[st.team].portfolio).sort((a, b) => (a.id === WEMBLEY ? -1 : b.id === WEMBLEY ? 1 : 0))
  const rule = st.rules[st.rules.length - 1]
  const review = () => set({ email: null, screen: 'approvals', persona: 'cl', lfilter: 'mine', selL: WEMBLEY, ...(st.journey === 2 && st.jstep === 3 ? { jstep: 4 } : {}) })

  return (
    <div className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-scrim/30 p-5 pt-16" onClick={close}>
      <div className="w-full max-w-2xl overflow-hidden rounded-xl border border-gray-200 bg-surface shadow-2xl" onClick={(e) => e.stopPropagation()}>
        <div className="flex items-center gap-2 border-b border-gray-200 bg-gray-50 px-5 py-2.5 text-xs text-gray-500">
          <Mail className="size-4" /> Email · {isApprovals ? `${personas.cl.name}’s inbox` : 'Sent'}
          <button aria-label="Close email" onClick={close} className="ml-auto cursor-pointer rounded-md p-1 hover:bg-gray-200"><X className="size-4" /></button>
        </div>
        <div className="px-6 pt-5 pb-2">
          <h2 className="text-lg font-semibold text-gray-900">{isApprovals ? `${pending.length} pricing changes need your approval` : `Decision Logic updated for ${pf.label}`}</h2>
          <div className="mt-2 grid grid-cols-[48px_minmax(0,1fr)] gap-y-0.5 text-[13px]">
            <span className="text-gray-500">From</span><span className="text-gray-800">RMS &lt;notifications@rms.whitbread.co.uk&gt;</span>
            <span className="text-gray-500">To</span><span className="text-gray-800">{isApprovals ? `${personas.cl.name} (Commercial lead)` : `${personas.pm.name} (Pricing manager), ${tradingDirector} (Trading director)`}</span>
            <span className="text-gray-500">Sent</span><span className="text-gray-800">{isApprovals ? 'Mon 14 Dec 2026, 10:42' : 'Just now'}</span>
          </div>
        </div>
        <div className="px-6 py-4 text-[13.5px] leading-relaxed text-gray-700">
          {isApprovals ? (
            <>
              <p>Hi {personas.cl.first}, these changes are above your {st.thresholds.cl}% approval threshold and are waiting on your decision.</p>
              <div className="mt-4 overflow-hidden rounded-xl border border-gray-200">
                <div className="grid grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)_90px_minmax(0,1fr)] gap-3 bg-gray-50 px-4 py-2 eyebrow"><span>Decision</span><span>Change</span><span>Waiting</span><span>Suggested by</span></div>
                {pending.map((c) => (
                  <div key={c.id} className={cx('grid grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)_90px_minmax(0,1fr)] items-center gap-3 border-t border-gray-100 px-4 py-2.5 text-[13px]', c.id === WEMBLEY && 'bg-brand-50/50')}>
                    <span className="min-w-0"><b className="block truncate font-semibold text-gray-900">{c.hotel}</b><span className="block truncate text-xs text-gray-500">{c.intent ? `${objectives[c.intent.objective].label} · ` : ''}{plainEvent(c.event)}</span></span>
                    <span className="flex items-center gap-1"><CodeChip code={c.from} />→<CodeChip code={c.to} /><b className="ml-1 font-semibold tabular">+{c.delta}%</b></span>
                    <span className="tabular">{c.id === WEMBLEY ? 'Just now' : `${openHours(c, st.clock)}h`}</span>
                    <span className="truncate">{c.suggestedBy}</span>
                  </div>
                ))}
              </div>
            </>
          ) : (
            <>
              <p>{personas.cl.name} changed the decision logic for {pf.label}. The engine applies it from the next pricing run.</p>
              {rule && <div className="mt-3 rounded-lg border border-gray-200 bg-gray-50 px-4 py-3 font-medium text-gray-900">Added rule: {ruleText(rule)}</div>}
              <p className="mt-3 text-gray-600">Approval thresholds are unchanged: pricing manager above {st.thresholds.pm}%, commercial lead above {st.thresholds.cl}%. Changes within them are applied automatically and logged.</p>
            </>
          )}
        </div>
        <div className="flex items-center gap-2 border-t border-gray-100 px-6 py-4">
          {isApprovals ? <Button onClick={review}>Review in RMS</Button> : <Button onClick={() => set({ email: null, screen: 'logic', logicView: 'model' })}>View change history</Button>}
          <Button variant="ghost" onClick={close}>Close</Button>
        </div>
      </div>
    </div>
  )
}
