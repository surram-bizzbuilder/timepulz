import { useState } from 'react'
import { levelName, levelsAbove } from '../lib/chart'
import { saveReach, type Position } from '../lib/company'
import { Dialog } from './Dialog'
import { Notice, type NoticeContent } from './Notice'

type Props = {
  position: Position
  positions: Position[]
  onClose: () => void
  onSaved: (message: string) => Promise<void>
}

/** How far up the chart a position's requests must go. One choice covers every kind of request. */
export function ApprovalsDialog({ position, positions, onClose, onSaved }: Props) {
  const above = levelsAbove(position, positions)
  const [reach, setReach] = useState(() =>
    Math.max(0, above.findIndex((l) => l.positions.some((p) => p.id === position.approves_up_to))),
  )
  const [notice, setNotice] = useState<NoticeContent | null>(null)
  const [busy, setBusy] = useState(false)

  async function handleSave() {
    if (busy) return
    setBusy(true)
    const last = above[reach].positions.find((p) => p.access !== 'user')!
    const failure = await saveReach(position.id, last.id)
    if (failure) setNotice({ tone: 'error', text: failure.message })
    else await onSaved(`Approvals for ${position.name} go up to ${levelName(above[reach])}. Requests already sent keep their old approvers.`)
    setBusy(false)
  }

  return (
    <Dialog title={`How far do ${position.name} requests go?`} onClose={onClose}>
      <div className="panel-form">
        <p className="dialog-note">
          Choose the last level that must approve. It applies to timesheets, time off and schedule changes.
        </p>
        <fieldset className="ladder">
          <legend className="unseen">Last level to approve</legend>
          {/* The top of the company is at the top, as on the chart. */}
          {above
            .map((level, i) => (
              <label key={level.rank} data-included={i <= reach ? '' : undefined}>
                <input type="radio" name="reach" checked={i === reach} onChange={() => setReach(i)} />
                <strong>{levelName(level)}</strong>
                <span>{i > reach ? 'Not needed' : i === reach ? 'Approves last' : i === 0 ? 'Approves first' : 'Approves next'}</span>
              </label>
            ))
            .reverse()}
          <p>
            <strong>{position.name}</strong>
            <span>Sends the request</span>
          </p>
        </fieldset>
        <Notice notice={notice} />
        <button type="button" className="pill-button" data-busy={busy ? '' : undefined} onClick={() => void handleSave()}>
          {busy ? 'Saving…' : 'Save'}
        </button>
      </div>
    </Dialog>
  )
}
