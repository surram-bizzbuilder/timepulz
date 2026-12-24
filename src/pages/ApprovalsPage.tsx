import { useState } from 'react'
import { LoadState, Panel, Tabs } from '../components/Panel'
import { loadMembers, loadPending, loadPendingSteps, loadPositions, loadSteps, type Access } from '../lib/company'
import { useLoad } from '../lib/useLoad'
import { StepsTab } from './StepsTab'
import { WaitingTab } from './WaitingTab'

const load = async () => {
  const [members, positions, steps, requests, requestSteps] = await Promise.all([
    loadMembers(),
    loadPositions(),
    loadSteps(),
    loadPending(),
    loadPendingSteps(),
  ])
  return { members, positions, steps, requests, requestSteps }
}
const tabs = { waiting: 'Waiting for you', steps: 'Approval steps' }

export function ApprovalsPage({ access }: { access: Access }) {
  const { data, failure, reload } = useLoad(load)
  const [tab, setTab] = useState<keyof typeof tabs>('waiting')
  const isSuper = access.access === 'super_admin'

  return (
    <Panel title="Approvals">
      {isSuper && <Tabs label="Approvals sections" tabs={tabs} current={tab} onChange={setTab} />}
      {!data ? (
        <LoadState failure={failure} onRetry={reload} />
      ) : tab === 'waiting' ? (
        <WaitingTab access={access} {...data} onChange={reload} />
      ) : (
        <StepsTab {...data} onChange={reload} />
      )}
    </Panel>
  )
}
