import { useState } from 'react'
import { Building2, ChevronDown, ChevronRight, TrendingUp, FlaskConical, Inbox, LayoutGrid, Sparkles } from 'lucide-react'
import { initialState, hotels, shortName, type AppState, type Screen } from './data'
import { inPortfolio, isMine, portfolioOf, who, type Persona } from './flow'
import { cx } from './components/ui'
import Home from './screens/Home'
import Approvals from './screens/Approvals'
import Estate from './screens/Estate'
import Hotel from './screens/Hotel'
import Review from './screens/Review'
import Workspace, { WorkspaceActions } from './screens/Workspace'
import SettingsScreen from './screens/Settings'
import { DecisionStats } from './screens/Approvals'
import Email from './components/Email'
import StoryBar from './components/StoryBar'
import DataStatus from './components/DataStatus'
import ThemeToggle from './components/ThemeToggle'
import UserMenu from './components/UserMenu'
import Notifications from './components/Notifications'
import { useTheme } from './theme'

export default function App() {
  // Deep link: ?change=<id> opens that pricing change in Changes.
  const [st, setSt] = useState<AppState>(() => {
    const id = new URLSearchParams(window.location.search).get('change')
    return id && initialState.lchanges.some((c) => c.id === id) ? { ...initialState, screen: 'approvals', selL: id, lfilter: 'all' } : initialState
  })
  const [theme, setTheme] = useTheme()
  const country = st.wsScope[0] ?? 'Whole estate'
  const setCountry = (c: string) => set({ wsScope: c === 'Whole estate' ? [] : [c] })
  const set = (p: Partial<AppState>) => setSt((s) => ({ ...s, ...p }))
  const scr = st.screen
  const H = hotels[st.hotel]
  const me = who(st)
  const pf = portfolioOf(st.portfolio)
  const nMine = st.lchanges.filter((c) => inPortfolio(c, st.portfolio) && isMine(c, st.persona, st.thresholds)).length
  const navCur = scr === 'hotel' || scr === 'estate' ? 'home' : scr

  const heads: Record<Screen, [string, string]> = {
    home: ['Overview', ''],
    approvals: ['Decisions', 'Strategy changes above your thresholds, with the insight needed to decide. Everything else is applied automatically.'],
    logic: ['Settings', ''],
    estate: ['Portfolio detail', 'Segments, strategies and parameters across your portfolio.'],
    workspace: ['Workspace', ''],
    hotel: [shortName(H.name), 'Next 7 nights. Accept, edit or dismiss each suggestion, then submit for approval.'],
    changes: ['Progress', ''],
    settings: ['Settings', 'Manage guardrails, approval rules and who can access each part of the estate.'],
  }
  const [title] = heads[scr]
  const wsSub = ({ rates: 'Build a change', build: 'Build a change', compare: 'Compare scenarios', explore: '' } as Record<string, string>)[st.wsMode]
  const go = (s: Screen) => set({ screen: s === 'settings' ? 'logic' : s, builder: false, approveOpen: false, wsReturn: null, ...(s === 'logic' || s === 'settings' ? { logicView: 'overview' } : {}) })
  const switchPersona = (p: Persona) => set({ persona: p, lfilter: 'all' })

  const nav = [
    { k: 'home' as Screen, l: 'Overview', icon: LayoutGrid, n: 0, alert: false },
    { k: 'approvals' as Screen, l: 'Decisions', icon: Inbox, n: nMine, alert: true },
    { k: 'workspace' as Screen, l: 'Workspace', icon: FlaskConical, n: 0, alert: false },
    { k: 'changes' as Screen, l: 'Progress', icon: TrendingUp, n: 0, alert: false },
  ]

  return (
    <div className="flex h-full min-w-0 flex-col bg-canvas">
      <header className="flex-none border-b border-gray-200 bg-surface">
        <div className="flex h-[68px] items-center gap-4 px-5 md:gap-5 md:px-8">
          <div className="flex items-center gap-3">
            <span className="flex size-10 items-center justify-center rounded-xl bg-brand-600 text-white shadow-sm"><Sparkles className="size-5" /></span>
            <div className="leading-tight">
              <div className="text-[18px] font-semibold tracking-tight text-gray-900">RMS</div>
              <div className="mt-0.5 text-[10px] font-medium tracking-[0.14em] text-gray-500 uppercase">REVENUE MANAGEMENT SYSTEM</div>
            </div>
          </div>
          <label className="relative hidden sm:block">
            <span className="sr-only">Region</span>
            <Building2 className="pointer-events-none absolute top-3 left-3 size-4 text-gray-500" />
            <select value={country} onChange={(e) => setCountry(e.target.value)} className="h-10 cursor-pointer appearance-none rounded-xl border border-gray-200 bg-surface pr-9 pl-9 text-[14px] font-medium text-gray-900 hover:bg-gray-50">
              {['Whole estate', 'United Kingdom', 'Republic of Ireland', 'Germany'].map((c) => <option key={c} value={c}>{c}</option>)}
            </select>
            <ChevronDown className="pointer-events-none absolute top-3 right-3 size-4 text-gray-500" />
          </label>
          <div className="ml-auto flex items-center gap-2.5">
            <DataStatus />
            <Notifications set={set} />
            <ThemeToggle theme={theme} onChange={setTheme} />
            <UserMenu st={st} onSwitch={switchPersona} onSettings={() => go('settings')} />
          </div>
        </div>
        <div className="flex items-end justify-between gap-6 px-5 md:px-8">
          <nav className="flex gap-1 overflow-x-auto">
            {nav.map(({ k, l, icon: Icon, n, alert }) => {
              const on = navCur === k
              return (
                <button key={k} onClick={() => go(k)} className={cx('flex cursor-pointer items-center gap-2 border-b-2 px-3.5 pt-1.5 pb-3 text-[14.5px] font-medium whitespace-nowrap transition-colors', on ? 'border-brand-600 text-brand-700' : 'border-transparent text-gray-600 hover:text-gray-900')}>
                  <Icon className="size-[17px]" />
                  {l}
                  {!!n && <span className={cx('min-w-5 rounded-md px-1.5 text-center text-xs font-semibold leading-5', alert ? 'bg-red-600 text-white' : on ? 'bg-brand-600 text-white' : 'bg-gray-100 text-gray-700')}>{n}</span>}
                </button>
              )
            })}
          </nav>
        </div>
      </header>

      <main className="min-h-0 min-w-0 flex-1 overflow-auto">
        {scr === 'home' ? (
          <Home st={st} set={set} />
        ) : (
          <div className="mx-auto max-w-[1440px] px-5 py-6 md:px-8">
            <div className="mb-5 flex flex-wrap items-start justify-between gap-4">
              <h1 className="flex flex-wrap items-center gap-x-2 text-[28px] leading-tight font-semibold tracking-tight text-gray-900">
                {scr === 'workspace' && wsSub ? (
                  <>
                    <button onClick={() => set({ wsMode: 'explore', reviseOf: null, wsReturn: null })} className="cursor-pointer text-gray-500 hover:text-gray-900 hover:underline">Workspace</button>
                    <ChevronRight className="size-6 text-gray-400" aria-label="then" />
                    {wsSub}
                  </>
                ) : title}
              </h1>
              {scr === 'approvals' && (
                <div className="flex items-center gap-8">
                  <DecisionStats st={st} />
                </div>
              )}
              {scr === 'workspace' && st.wsMode === 'explore' && <WorkspaceActions st={st} set={set} />}
            </div>
            {scr === 'approvals' && <Approvals st={st} set={set} />}
            {scr === 'estate' && <Estate st={st} set={set} />}
            {scr === 'hotel' && <Hotel st={st} set={set} />}
            {scr === 'workspace' && <Workspace st={st} set={set} />}
            {scr === 'changes' && <Review st={st} set={set} />}
            {(scr === 'settings' || scr === 'logic') && <SettingsScreen st={st} set={set} />}
          </div>
        )}
      </main>
      <StoryBar st={st} set={set} />
      <Email st={st} set={set} />
    </div>
  )
}
