import { useState } from 'react'
import { approvalsFor } from '../lib/chart'
import { kindNames, kinds, saveApprovalLevels, type ApprovalLevel, type Position, type RequestKind } from '../lib/company'
import { Dialog } from './Dialog'
import { Notice, type NoticeContent } from './Notice'
import { SelectField } from './SelectField'

const EVERYONE = 20

type Props = {
  position: Position
  approvals: ApprovalLevel[]
  /** How many levels sit above this position. */
  above: number
  onClose: () => void
  onSaved: (message: string) => Promise<void>
}

/** How far up the chart a position's requests must go. */
export function ApprovalsDialog({ position, approvals, above, onClose, onSaved }: Props) {
  const [levels, setLevels] = useState(
    () => Object.fromEntries(kinds.map((k) => [k, approvalsFor(position.id, k, approvals)])) as Record<RequestKind, number>,
  )
  const [notice, setNotice] = useState<NoticeContent | null>(null)
  const [busy, setBusy] = useState(false)

  async function handleSave() {
    if (busy) return
    setBusy(true)
    const failure = await saveApprovalLevels(position.id, levels)
    if (failure) setNotice({ tone: 'error', text: failure.message })
    else await onSaved(`Approvals for ${position.name} are saved. Requests already sent keep their old approvers.`)
    setBusy(false)
  }

  return (
    <Dialog title={`Who approves for ${position.name}?`} onClose={onClose}>
      <div className="panel-form">
        <p className="dialog-note">Requests go up the chart one person at a time, starting with whoever is directly above.</p>
        {kinds.map((kind) => (
          <SelectField
            key={kind}
            label={kindNames[kind]}
            value={levels[kind]}
            onChange={(e) => setLevels({ ...levels, [kind]: Number(e.target.value) })}
          >
            <option value={1}>Only the person directly above</option>
            {Array.from({ length: Math.max(above - 1, levels[kind] < EVERYONE ? levels[kind] - 1 : 0) }, (_, i) => i + 2).map((n) => (
              <option key={n} value={n}>
                The next {n} people above
              </option>
            ))}
            <option value={EVERYONE}>Everyone above, up to the top</option>
          </SelectField>
        ))}
        <Notice notice={notice} />
        <button type="button" className="pill-button" data-busy={busy ? '' : undefined} onClick={() => void handleSave()}>
          {busy ? 'Saving…' : 'Save approvals'}
        </button>
      </div>
    </Dialog>
  )
}
