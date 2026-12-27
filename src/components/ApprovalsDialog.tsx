import { useState } from 'react'
import { approvalsText, levelName, levelsAbove } from '../lib/chart'
import { saveApprovals, type Member, type Position } from '../lib/company'
import { ApprovalCount } from './ApprovalCount'
import { Dialog } from './Dialog'
import { Notice, type NoticeContent } from './Notice'

type Props = {
  position: Position
  positions: Position[]
  members: Member[]
  onClose: () => void
  onSaved: (message: string) => Promise<void>
}

/** The usual number of approvals for a position. It covers every kind of request. */
export function ApprovalsDialog({ position, positions, members, onClose, onSaved }: Props) {
  const [count, setCount] = useState(position.approvals)
  const [notice, setNotice] = useState<NoticeContent | null>(null)
  const [busy, setBusy] = useState(false)
  const own = members.filter((m) => m.active && m.position_id === position.id && m.approvals !== null)

  async function handleSave() {
    if (busy) return
    setBusy(true)
    const failure = await saveApprovals(position.id, count)
    if (failure) setNotice({ tone: 'error', text: failure.message })
    else await onSaved(`${position.name}: ${approvalsText(count)}. Requests already sent keep their old approvers.`)
    setBusy(false)
  }

  return (
    <Dialog title={`Approvals for ${position.name}`} onClose={onClose}>
      <div className="panel-form">
        <p className="dialog-note">
          The usual number for everyone in this position, for timesheets, time off and schedule changes. To choose
          differently for one person, click their card on the chart.
        </p>
        <ApprovalCount
          legend="How many people above must approve?"
          value={count}
          onChange={(value) => setCount(value ?? 1)}
          above={levelsAbove(position, positions).map((l) => ({ id: String(l.rank), name: levelName(l) }))}
          sender={position.name}
          hint="Counting starts with the person each one reports to, so someone who reports higher up skips the levels below."
        />
        {own.length > 0 && (
          <p className="dialog-note">Not affected, as they have their own number: {own.map((m) => m.full_name).join(', ')}.</p>
        )}
        <Notice notice={notice} />
        <button type="button" className="pill-button" data-busy={busy ? '' : undefined} onClick={() => void handleSave()}>
          {busy ? 'Saving…' : 'Save'}
        </button>
      </div>
    </Dialog>
  )
}
