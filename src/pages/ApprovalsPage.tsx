import { useState } from 'react'
import { LoadState, Panel, Tabs } from '../components/Panel'
import {
  loadApprovalLevels,
  loadMembers,
  loadPending,
  loadPendingSteps,
  loadPositions,
  type Access,
} from '../lib/company'
import { useLoad } from '../lib/useLoad'
import { ChartTab } from './ChartTab'
import { WaitingTab } from './WaitingTab'

const load = async () => {
  const [members, positions, approvals, requests, requestSteps] = await Promise.all([
    loadMembers(),
    loadPositions(),
    loadApprovalLevels(),
    loadPending(),
    loadPendingSteps(),
  ])
  return { members, positions, approvals, requests, requestSteps }
}

export function ApprovalsPage({ access }: { access: Access }) {
  const { data, failure, reload } = useLoad(load)
  const [tab, setTab] = useState<'chart' | 'waiting'>('chart')

  const mine = data?.requests.filter((r) =>
    data.requestSteps.some((s) => s.request_id === r.id && s.step === r.current_step && s.approver_id === access.member_id),
  ).length
  const tabs = { chart: 'Org chart', waiting: mine ? `Waiting for you (${mine})` : 'Waiting for you' }

  return (
    <Panel title="Approvals">
      <Tabs label="Approvals sections" tabs={tabs} current={tab} onChange={setTab} />
      {!data ? (
        <LoadState failure={failure} onRetry={reload} />
      ) : tab === 'waiting' ? (
        <WaitingTab access={access} {...data} onChange={reload} />
      ) : (
        <ChartTab access={access} {...data} onChange={reload} />
      )}
    </Panel>
  )
}
