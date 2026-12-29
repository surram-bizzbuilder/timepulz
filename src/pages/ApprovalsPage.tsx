import { useCallback, useState } from 'react'
import { LoadState, Panel, Tabs } from '../components/Panel'
import { loadMembers, loadPending, loadPendingSteps, loadPositions, loadTimeOff, type Access } from '../lib/company'
import { openTab } from '../lib/route'
import { useLoad } from '../lib/useLoad'
import { refreshUnread } from '../lib/useUnread'
import { ChartTab } from './ChartTab'
import { StatusTab } from './StatusTab'
import { TimeOffTab } from './TimeOffTab'
import { WaitingTab } from './WaitingTab'

type Tab = 'chart' | 'waiting' | 'request' | 'status'

const loadTeam = async () => {
  const [members, positions, requests, requestSteps, timeOff] = await Promise.all([
    loadMembers(),
    loadPositions(),
    loadPending(),
    loadPendingSteps(),
    loadTimeOff(),
  ])
  return { members, positions, requests, requestSteps, timeOff }
}

/** Everyone asks for time off and follows it here. Admins also approve, and see the org chart. */
export function ApprovalsPage({ access }: { access: Access }) {
  const isUser = access.access === 'user'
  const load = useCallback(() => (isUser ? Promise.resolve(null) : loadTeam()), [isUser])
  const { data, failure, reload } = useLoad(load)
  const [tab, setTab] = useState<Tab>(() => {
    const asked = openTab()
    if (asked === 'status' || (asked === 'waiting' && !isUser)) return asked
    return isUser ? 'request' : 'chart'
  })
  const [justSent, setJustSent] = useState(false)

  const mine = data?.requests.filter((r) =>
    data.requestSteps.some((s) => s.request_id === r.id && s.step === r.current_step && s.approver_id === access.member_id),
  ).length
  const own = { request: 'Request Time Off', status: 'View Approval Status' }
  const tabs: Partial<Record<Tab, string>> = isUser
    ? own
    : { chart: 'Org chart', waiting: mine ? `Waiting for you (${mine})` : 'Waiting for you', ...own }

  function show(next: Tab) {
    setJustSent(false)
    setTab(next)
  }

  function view() {
    if (tab === 'request') {
      return (
        <TimeOffTab
          onSent={() => {
            setJustSent(true)
            setTab('status')
          }}
        />
      )
    }
    if (tab === 'status') return <StatusTab justSent={justSent} onRequest={() => show('request')} />
    if (!data) return <LoadState failure={failure} onRetry={() => void reload()} />
    if (tab === 'waiting') return <WaitingTab access={access} {...data} onChange={async () => {
      refreshUnread()
      await reload()
    }} />
    return <ChartTab access={access} {...data} onChange={reload} />
  }

  return (
    <Panel title={isUser ? 'Approvals & Time Off' : 'Approvals'}>
      <Tabs label="Approvals sections" tabs={tabs as Record<Tab, string>} current={tab} onChange={show} />
      {view()}
    </Panel>
  )
}
