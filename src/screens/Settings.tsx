import { Badge, Card, Sub, Tabs } from '../components/ui'
import type { AppState, SetState } from '../data'
import { Guard } from './Rules'
import Logic from './Logic'

export default function SettingsScreen({ st, set }: { st: AppState; set: SetState }) {
  const tab = st.screen === 'logic' ? 'logic' : 'guard'
  return (
    <div className="flex flex-col gap-6">
      <Tabs
        items={[['logic', 'Decision Logic'], ['guard', 'Access and guardrails']]}
        value={tab}
        onChange={(v) => set(v === 'logic' ? { screen: 'logic', logicView: 'overview', ruleDraft: null } : { screen: 'settings' })}
      />
      {tab === 'logic' ? <Logic st={st} set={set} /> : (<>
      <Card className="flex flex-wrap items-center justify-between gap-4 p-5">
        <div>
          <div className="text-[15px] font-semibold text-gray-900">Premier Inn UK access list</div>
          <Sub>68 people across 6 roles · permissions inherited by region unless overridden.</Sub>
        </div>
        <div className="flex items-center gap-2">
          <Badge variant="success" dot>Active</Badge>
          <span className="text-xs text-gray-500">Last reviewed 28 Nov 2026</span>
        </div>
      </Card>
      <Guard st={st} set={set} />
      <p className="text-xs text-gray-500">Changes to limits, approval rules or shared access are versioned and added to the audit trail.</p>
      </>)}
    </div>
  )
}
