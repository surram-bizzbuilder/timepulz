import { useState } from 'react'
import { LoadState, Panel, Tabs } from '../components/Panel'
import { loadApprovalLevels, loadMembers, loadPositions, type Access } from '../lib/company'
import { useLoad } from '../lib/useLoad'
import { BusinessTab } from './BusinessTab'
import { PeopleTab } from './PeopleTab'
import { PositionsTab } from './PositionsTab'

const load = async () => {
  const [members, positions, approvals] = await Promise.all([loadMembers(), loadPositions(), loadApprovalLevels()])
  return { members, positions, approvals }
}
const tabs = { people: 'People', positions: 'Positions', business: 'Business' }

export function HrPage({ access, onCompanyChange }: { access: Access; onCompanyChange: () => Promise<void> }) {
  const { data, failure, reload } = useLoad(load)
  const [tab, setTab] = useState<keyof typeof tabs>('people')
  const isSuper = access.access === 'super_admin'

  return (
    <Panel title="HR">
      {isSuper && <Tabs label="HR sections" tabs={tabs} current={tab} onChange={setTab} />}
      {tab === 'business' ? (
        <BusinessTab company={access.company!} onChange={onCompanyChange} />
      ) : !data ? (
        <LoadState failure={failure} onRetry={reload} />
      ) : tab === 'people' ? (
        <PeopleTab access={access} {...data} onChange={reload} />
      ) : (
        <PositionsTab companyId={access.company!.id} {...data} onChange={reload} />
      )}
    </Panel>
  )
}
