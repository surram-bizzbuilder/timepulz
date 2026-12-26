import { useState } from 'react'
import { Notice, type NoticeContent } from '../components/Notice'
import { TextField } from '../components/TextField'
import { decide, kindNames, type Access, type Member, type Request, type RequestStep } from '../lib/company'
import { dateRange, dayCount, partsText, type TimeOff } from '../lib/timeOff'

type Props = {
  access: Access
  members: Member[]
  requests: Request[]
  requestSteps: RequestStep[]
  timeOff: Map<string, TimeOff>
  onChange: () => Promise<void>
}

export function WaitingTab({ access, members, requests, requestSteps, timeOff, onChange }: Props) {
  const [notes, setNotes] = useState<Record<string, string>>({})
  const [notice, setNotice] = useState<NoticeContent | null>(null)
  const [busy, setBusy] = useState(false)
  const nameOf = (id: string) => members.find((m) => m.id === id)?.full_name ?? 'Someone'

  const waiting = requests.flatMap((request) => {
    const step = requestSteps.find((s) => s.request_id === request.id && s.step === request.current_step)
    if (!step || request.member_id === access.member_id) return []
    const mine = step.approver_id === access.member_id
    if (!mine && access.access !== 'super_admin') return []
    return [{ request, step, mine }]
  })
  // Your own first; the rest are ones a super admin may cover.
  waiting.sort((a, b) => Number(b.mine) - Number(a.mine))

  async function handle(request: Request, approve: boolean) {
    setBusy(true)
    const failure = await decide(request.id, approve, notes[request.id] ?? '')
    await onChange()
    setBusy(false)
    const outcome = `${nameOf(request.member_id)}’s request is ${approve ? 'approved at this step' : 'rejected'}.`
    setNotice(failure ? { tone: 'error', text: failure.message } : { tone: 'success', text: outcome })
  }

  return (
    <>
      <Notice notice={notice} />
      {waiting.length === 0 && <p className="panel-empty">Nothing is waiting for your approval.</p>}
      <ul className="rows">
        {waiting.map(({ request, step, mine }) => {
          const off = timeOff.get(request.id)
          return (
            <li key={request.id}>
              <div className="row-main">
                <strong>
                  {nameOf(request.member_id)}: {off ? `${dateRange(off)} (${dayCount(off)})` : request.summary}
                </strong>
                <span>
                  {off && (
                    <>
                      {partsText(off.parts)}
                      {off.reason && `. Reason: ${off.reason}`}
                      <br />
                    </>
                  )}
                  {kindNames[request.kind]}, sent {new Date(request.created_at).toLocaleDateString('en-US', { dateStyle: 'medium' })}
                </span>
              </div>
              <div className="row-side">
                Step {step.step}, {step.approver_position}
                {!mine && (
                  <>
                    <br />
                    {step.approver_id ? `Covering for ${nameOf(step.approver_id)}` : 'No one in this position above them'}
                  </>
                )}
              </div>
              <div className="row-main">
                <TextField
                  label="Note (optional)"
                  maxLength={500}
                  value={notes[request.id] ?? ''}
                  onChange={(e) => setNotes({ ...notes, [request.id]: e.target.value })}
                />
              </div>
              <div className="row-actions">
                <button type="button" className="pill-button" disabled={busy} onClick={() => void handle(request, true)}>
                  Approve
                </button>
                <button type="button" className="text-button" disabled={busy} onClick={() => void handle(request, false)}>
                  Reject
                </button>
              </div>
            </li>
          )
        })}
      </ul>
    </>
  )
}
