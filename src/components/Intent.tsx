import { Target } from 'lucide-react'
import { objectives, type Intent } from '../flow'

/** Compact statement of why a change was made and how it will be judged. */
export function IntentStrip({ intent }: { intent: Intent }) {
  const guard = intent.guardrail && intent.guardrail !== 'None' ? intent.guardrail : null
  return (
    <div className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-1.5 rounded-xl bg-gray-50 px-4 py-3 text-[13px]">
      <span className="flex items-center gap-1.5 font-semibold text-gray-900"><Target className="size-4 text-brand-600" />{objectives[intent.objective].label}</span>
      <span className="text-gray-300">·</span>
      <span className="text-gray-800">{intent.metric} <b className="font-semibold">{intent.target}</b></span>
      <span className="text-gray-500">vs {intent.baseline.toLowerCase()} · {intent.window.toLowerCase()}</span>
      {guard && <span className="text-gray-500">· Guardrail: {guard.charAt(0).toLowerCase() + guard.slice(1)}</span>}
    </div>
  )
}
