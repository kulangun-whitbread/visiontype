import { useState } from 'react'
import { Bell, CheckCheck, CircleAlert, CircleCheck, Clock, Radio, TrendingDown, TrendingUp, TriangleAlert } from 'lucide-react'
import type { AppState, SetState } from '../data'
import { WEMBLEY, hotelByName, scopeOf } from '../flow'
import { cx } from './ui'
import { useMenu } from './useMenu'

type Tone = 'red' | 'amber' | 'green' | 'blue'
type Alert = { id: string; icon: typeof Bell; tone: Tone; title: string; body: string; when: string; go: Partial<AppState> }

/** Dummy alerts for the prototype. Each one opens the screen it is about. */
const alerts: Alert[] = [
  { id: 'a1', icon: TriangleAlert, tone: 'red', title: 'Approval needed: Fall Out Boy Concert, North London', body: 'Push rate, from Volume-leaning to Extreme Rate, for Fri 4 – Sun 6 Jun is waiting for your decision.', when: '12 min ago', go: { screen: 'approvals', selL: WEMBLEY, lfilter: 'all' } },
  { id: 'a2', icon: TrendingDown, tone: 'red', title: 'Aberdeen City is 12.4% behind plan', body: 'Offshore energy conference moved away. Open it in Workspace to model options.', when: '38 min ago', go: { screen: 'workspace', wsMode: 'explore', wsHotel: 'Aberdeen City', wsScope: scopeOf(hotelByName('Aberdeen City')), reviseOf: null } },
  { id: 'a3', icon: TrendingUp, tone: 'amber', title: 'Competitor rates up 26% in North London', body: 'The comp set lifted rates after Fall Out Boy Concert. We are £41 below the median.', when: '1 hr ago', go: { screen: 'approvals', selL: WEMBLEY } },
  { id: 'a4', icon: Clock, tone: 'amber', title: 'Germany data is 31 minutes old', body: 'Demand feed for the Germany portfolio is delayed. Forecasts may lag slightly.', when: '1 hr ago', go: {} },
  { id: 'a5', icon: CircleCheck, tone: 'green', title: 'Pricing change live: Birmingham NEC', body: 'Your NEC exhibition change finished processing and is now live.', when: '2 hrs ago', go: { screen: 'changes', reviewTab: 'status', rfilter: 'all' } },
  { id: 'a6', icon: Radio, tone: 'blue', title: 'Review due: Edinburgh Princes St', body: 'The 14-day check on your tracked change is due. See how it performed against intent.', when: 'Yesterday', go: { screen: 'changes', reviewTab: 'status', rfilter: 'tracked' } },
  { id: 'a7', icon: CircleAlert, tone: 'amber', title: 'Rate parity warning: Booking.com', body: 'Cardiff Bay is showing a lower rate on Booking.com than on PI Direct.', when: 'Yesterday', go: { screen: 'workspace', wsMode: 'explore', wsHotel: 'Cardiff Bay', wsScope: scopeOf(hotelByName('Cardiff Bay')), reviseOf: null } },
]

const tones: Record<Tone, string> = {
  red: 'bg-red-50 text-red-600',
  amber: 'bg-amber-50 text-amber-600',
  green: 'bg-emerald-50 text-emerald-600',
  blue: 'bg-brand-50 text-brand-600',
}

export default function Notifications({ set }: { set: SetState }) {
  const [read, setRead] = useState<Set<string>>(new Set())
  const { open, setOpen, wrap, trigger, close } = useMenu()
  const unread = alerts.filter((a) => !read.has(a.id)).length
  const markAll = () => setRead(new Set(alerts.map((a) => a.id)))
  const openAlert = (a: Alert) => {
    setRead(new Set([...read, a.id]))
    if (Object.keys(a.go).length) set({ builder: false, approveOpen: false, wsReturn: null, ...a.go })
    close(false)
  }

  return (
    <div ref={wrap} className="relative">
      <button ref={trigger} type="button" aria-haspopup="dialog" aria-expanded={open} aria-label={unread > 0 ? `Notifications, ${unread} unread` : 'Notifications'} onClick={() => setOpen(!open)} className={cx('relative flex size-10 cursor-pointer items-center justify-center rounded-xl border border-gray-200 text-gray-600 hover:bg-gray-50', open && 'bg-gray-50')}>
        <Bell className="size-[18px]" />
        {unread > 0 && <span aria-hidden className="absolute -top-1 -right-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-ink px-1 text-[10px] font-semibold text-white ring-2 ring-surface">{unread}</span>}
      </button>
      {open && (
        <div role="dialog" aria-label="Notifications" className="absolute top-full right-0 z-50 mt-1 w-[400px] max-w-[calc(100vw-2rem)] overflow-hidden rounded-xl border border-gray-200 bg-surface shadow-lg">
          <div className="flex items-center justify-between border-b border-gray-100 px-4 py-3">
            <div className="text-[14px] font-semibold text-gray-900">Notifications{unread > 0 && <span className="ml-2 text-xs font-medium text-gray-500">{unread} unread</span>}</div>
            <button type="button" disabled={unread === 0} onClick={markAll} className="flex cursor-pointer items-center gap-1 text-xs font-medium text-brand-700 hover:underline disabled:cursor-default disabled:text-gray-400 disabled:no-underline"><CheckCheck className="size-3.5" />Mark all as read</button>
          </div>
          <ul className="max-h-[70vh] divide-y divide-gray-100 overflow-y-auto">
            {alerts.map((a) => {
              const Icon = a.icon
              const isNew = !read.has(a.id)
              return (
                <li key={a.id}>
                  <button type="button" onClick={() => openAlert(a)} className={cx('flex w-full cursor-pointer items-start gap-3 px-4 py-3 text-left hover:bg-gray-50', isNew && 'bg-brand-50/40')}>
                    <span className={cx('mt-0.5 flex size-8 flex-none items-center justify-center rounded-full', tones[a.tone])}><Icon className="size-4" /></span>
                    <span className="min-w-0 flex-1">
                      <span className={cx('block text-[13px] text-gray-900', isNew ? 'font-semibold' : 'font-medium')}>{a.title}</span>
                      <span className="mt-0.5 block text-xs leading-snug text-gray-600">{a.body}</span>
                      <span className="mt-1 block text-[11px] text-gray-500">{a.when}</span>
                    </span>
                    {isNew && <span aria-label="Unread" className="mt-2 size-2 flex-none rounded-full bg-brand-600" />}
                  </button>
                </li>
              )
            })}
          </ul>
        </div>
      )}
    </div>
  )
}
