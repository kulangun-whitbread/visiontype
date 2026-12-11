import { useState } from 'react'
import { ChevronDown, ChevronLeft, ChevronRight, Clock3, Play, RotateCcw } from 'lucide-react'
import type { AppState, SetState } from '../data'
import { clockLabel, estateHotels, journeys, storyState, who, type Journey } from '../flow'
import { hotelsPricedAboveDemand, segmentOf } from '../insights'
import { cx } from './ui'

/** Presenter controls for walking through the user journeys. */
export default function StoryBar({ st, set }: { st: AppState; set: SetState }) {
  const [open, setOpen] = useState(false)
  const J = journeys[st.journey]
  const last = J.steps.length - 1
  const go = (j: Journey, s: number) => {
    const step = Math.max(0, Math.min(journeys[j].steps.length - 1, s))
    const next = storyState(j, step)
    if (j === 1 && step >= 2) {
      const names = hotelsPricedAboveDemand(estateHotels.filter((h) => segmentOf(h) === 'Coastal')).map((h) => h.name)
      next.wsGroup = names
      next.wsPicked = names
    }
    set(next)
  }
  const p = who(st)

  if (!open)
    return (
      <button onClick={() => setOpen(true)} className="fixed right-5 bottom-4 z-40 flex cursor-pointer items-center gap-2 rounded-full bg-ink px-4 py-2 text-[13px] font-medium text-white shadow-lg hover:bg-ink-hover">
        <Play className="size-3.5" /> User journey · step {st.jstep + 1} of {J.steps.length}
      </button>
    )

  return (
    <div className="flex-none border-t border-ink-line bg-ink text-white">
      <div className="flex items-center gap-4 px-5 py-2.5 md:px-8">
        <div className="flex flex-none rounded-lg bg-white/10 p-0.5 text-xs">
          {([1, 2] as const).map((j) => (
            <button key={j} onClick={() => go(j, 0)} className={cx('cursor-pointer rounded-md px-2.5 py-1 font-medium transition-colors', st.journey === j ? 'bg-white text-on-white' : 'text-white/70 hover:text-white')}>
              Journey {j}
            </button>
          ))}
        </div>
        <ol className="flex min-w-0 flex-1 items-center gap-1 overflow-x-auto">
          {J.steps.map((s, i) => (
            <li key={s} className="flex flex-none items-center gap-1">
              <button onClick={() => go(st.journey, i)} title={s} className={cx('flex cursor-pointer items-center gap-1.5 rounded-md px-2 py-1 text-xs whitespace-nowrap transition-colors', i === st.jstep ? 'bg-brand-600 font-semibold text-white' : i < st.jstep ? 'text-white/80 hover:bg-white/10' : 'text-white/45 hover:bg-white/10 hover:text-white/80')}>
                <span className={cx('flex size-4 items-center justify-center rounded-full text-[10px] font-bold', i === st.jstep ? 'bg-white text-brand-700' : i < st.jstep ? 'bg-white/80 text-on-white' : 'border border-white/40')}>{i + 1}</span>
                <span className={cx(i !== st.jstep && 'hidden 2xl:inline')}>{s}</span>
              </button>
              {i < last && <ChevronRight className="size-3 text-white/25" />}
            </li>
          ))}
        </ol>
        <div className="hidden flex-none items-center gap-3 text-xs text-white/70 lg:flex">
          <span className="flex items-center gap-1.5"><span className="flex size-5 items-center justify-center rounded-full bg-white/15 text-[9px] font-bold text-white">{p.initials}</span>{p.name} · {p.role}</span>
          <span className="flex items-center gap-1.5"><Clock3 className="size-3.5" />{st.clock === 'now' ? 'Now' : st.clock === '1h' ? '+1 hour' : '+14 days'}</span>
        </div>
        <div className="flex flex-none items-center gap-1">
          <button aria-label="Previous step" disabled={st.jstep === 0} onClick={() => go(st.journey, st.jstep - 1)} className="flex size-8 cursor-pointer items-center justify-center rounded-lg text-white/80 hover:bg-white/10 disabled:cursor-default disabled:opacity-30"><ChevronLeft className="size-4" /></button>
          {st.jstep < last ? (
            <button onClick={() => go(st.journey, st.jstep + 1)} className="flex h-8 cursor-pointer items-center gap-1.5 rounded-lg bg-white px-3 text-xs font-semibold text-on-white hover:bg-white/90">
              Next: {J.steps[st.jstep + 1]} <ChevronRight className="size-3.5" />
            </button>
          ) : (
            <button onClick={() => go(st.journey, 0)} className="flex h-8 cursor-pointer items-center gap-1.5 rounded-lg bg-white px-3 text-xs font-semibold text-on-white hover:bg-white/90"><RotateCcw className="size-3.5" />Restart</button>
          )}
          <button aria-label="Hide journey controls" onClick={() => setOpen(false)} className="flex size-8 cursor-pointer items-center justify-center rounded-lg text-white/60 hover:bg-white/10"><ChevronDown className="size-4" /></button>
        </div>
      </div>
      <div className="sr-only">{J.title} · {clockLabel[st.clock]}</div>
    </div>
  )
}
