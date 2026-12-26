import { CheckIcon, HourglassMediumIcon, MinusIcon, PaperPlaneTiltIcon, SealCheckIcon, XIcon } from '@phosphor-icons/react'
import { useEffect, useState, type ReactNode } from 'react'
import { Notice, type NoticeContent } from '../components/Notice'
import { LoadState } from '../components/Panel'
import { cancelRequest, kindNames, loadMyRequests, type MyRequest } from '../lib/company'
import { dateRange, dayCount, partsText } from '../lib/timeOff'
import { useLoad } from '../lib/useLoad'
import './StatusTab.css'

const REFRESH = 30_000

/** Someone's own requests, each with the path it takes to a decision. */
export function StatusTab({ justSent, onRequest }: { justSent: boolean; onRequest: () => void }) {
  const { data: requests, failure, reload } = useLoad(loadMyRequests)
  const [notice, setNotice] = useState<NoticeContent | null>(
    justSent ? { tone: 'success', text: 'Your request is sent. Follow it here.' } : null,
  )

  // Approvals happen elsewhere, so this keeps up while it's open.
  useEffect(() => {
    const refresh = () => {
      if (!document.hidden) void reload()
    }
    const timer = setInterval(refresh, REFRESH)
    document.addEventListener('visibilitychange', refresh)
    return () => {
      clearInterval(timer)
      document.removeEventListener('visibilitychange', refresh)
    }
  }, [reload])

  if (!requests) return <LoadState failure={failure} onRetry={() => void reload()} />

  if (requests.length === 0) {
    return (
      <>
        <p className="panel-empty">You haven’t sent any requests yet. Once you do, you can follow each approval here.</p>
        <button type="button" className="text-button" onClick={onRequest}>
          Request time off
        </button>
      </>
    )
  }

  // What's still moving comes first, then the most recent decision. The rest fold away.
  const waiting = requests.filter((r) => r.status === 'pending')
  const decided = requests.filter((r) => r.status !== 'pending')
  const open = waiting.length ? waiting : decided.slice(0, 1)
  const earlier = waiting.length ? decided : decided.slice(1)

  async function handleCancel(request: MyRequest) {
    const failed = await cancelRequest(request.id)
    await reload()
    setNotice(failed ? { tone: 'error', text: failed.message } : { tone: 'success', text: 'Your request is cancelled.' })
  }

  return (
    <div className="requests">
      <Notice notice={notice} />
      {open.map((request) => (
        <article className="request" key={request.id}>
          <header>
            <div>
              <h2>{headline(request)}</h2>
              <Details request={request} />
            </div>
            {request.status === 'pending' && <CancelButton onCancel={() => handleCancel(request)} />}
          </header>
          <Tracker request={request} />
        </article>
      ))}
      {earlier.length > 0 && (
        <section className="earlier">
          <h2>Earlier requests</h2>
          {earlier.map((request) => (
            <details key={request.id}>
              <summary>
                <span>{request.time_off ? dateRange(request.time_off) : request.summary}</span>
                <span data-status={request.status}>{outcomes[request.status]}</span>
              </summary>
              <Details request={request} />
              <Tracker request={request} />
            </details>
          ))}
        </section>
      )}
    </div>
  )
}

const outcomes = { pending: 'Waiting', approved: 'Approved', rejected: 'Not approved', cancelled: 'Cancelled' }

function headline(request: MyRequest) {
  if (request.status === 'approved') return 'Approved'
  if (request.status === 'cancelled') return 'Cancelled'
  if (request.status === 'rejected') return 'Not approved'
  const step = request.steps.find((s) => s.step === request.current_step)
  return `Waiting for ${step?.approver ?? 'a super admin'}`
}

function Details({ request }: { request: MyRequest }) {
  const { time_off: off } = request
  return (
    <p className="request-details">
      {off ? (
        <>
          Time off: {dateRange(off)} ({dayCount(off)}), {partsText(off.parts).toLowerCase()}
          {off.reason && <span>{off.reason}</span>}
        </>
      ) : (
        `${kindNames[request.kind]}: ${request.summary}`
      )}
    </p>
  )
}

/** Asks once more in place, since a cancelled request can't be brought back. */
function CancelButton({ onCancel }: { onCancel: () => Promise<void> }) {
  const [sure, setSure] = useState(false)
  const [busy, setBusy] = useState(false)
  if (!sure) {
    return (
      <button type="button" className="text-button" onClick={() => setSure(true)}>
        Cancel request
      </button>
    )
  }
  return (
    <div className="row-actions">
      <button
        type="button"
        className="text-button"
        disabled={busy}
        onClick={() => {
          setBusy(true)
          void onCancel().finally(() => setBusy(false))
        }}
      >
        {busy ? 'Cancelling…' : 'Yes, cancel it'}
      </button>
      <button type="button" className="text-button" onClick={() => setSure(false)}>
        Keep it
      </button>
    </div>
  )
}

type Stage = { state: 'done' | 'now' | 'next' | 'stopped' | 'skipped'; icon: ReactNode; title: string; detail: string; note?: string | null }

const when = (value: string) =>
  new Date(value).toLocaleString('en-US', { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' })

function stagesOf(request: MyRequest): Stage[] {
  const over = request.status !== 'pending'
  const steps = request.steps.map((step): Stage => {
    const title = step.approver ?? step.position
    const covered = step.decided_by && step.decided_by !== step.approver ? ` by ${step.decided_by}` : ''
    if (step.status === 'approved') {
      return { state: 'done', icon: <CheckIcon weight="bold" />, title, detail: `Approved${covered}, ${when(step.decided_at!)}`, note: step.note }
    }
    if (step.status === 'rejected') {
      return { state: 'stopped', icon: <XIcon weight="bold" />, title, detail: `Not approved${covered}, ${when(step.decided_at!)}`, note: step.note }
    }
    if (over) return { state: 'skipped', icon: <MinusIcon weight="bold" />, title, detail: 'Not needed' }
    if (step.step === request.current_step) {
      return { state: 'now', icon: <HourglassMediumIcon weight="fill" />, title, detail: 'Reviewing now' }
    }
    return { state: 'next', icon: step.step + 1, title, detail: step.step === request.current_step + 1 ? 'Up next' : 'Later' }
  })
  const last: Stage =
    request.status === 'approved'
      ? { state: 'done', icon: <SealCheckIcon weight="fill" />, title: 'Approved', detail: request.steps.length ? 'All done' : 'Automatically' }
      : request.status === 'cancelled'
        ? { state: 'stopped', icon: <XIcon weight="bold" />, title: 'Cancelled', detail: request.decided_at ? when(request.decided_at) : '' }
        : { state: over ? 'skipped' : 'next', icon: <SealCheckIcon weight="fill" />, title: 'Approved', detail: over ? 'Not reached' : 'Final step' }
  return [
    { state: 'done', icon: <PaperPlaneTiltIcon weight="fill" />, title: 'Request sent', detail: when(request.created_at) },
    ...steps,
    last,
  ]
}

const spoken = { done: 'Done', now: 'Current step', next: 'Still to come', stopped: 'Stopped here', skipped: 'Skipped' }

/** The path from sending to approval, like following a parcel. */
function Tracker({ request }: { request: MyRequest }) {
  const positions = ['', ...request.steps.map((s) => (s.approver ? s.position : '')), '']
  return (
    <ol className="tracker">
      {stagesOf(request).map((stage, i) => (
        <li key={i} data-state={stage.state} aria-current={stage.state === 'now' ? 'step' : undefined}>
          <span className="tracker-orb" aria-hidden="true">
            {stage.icon}
          </span>
          <div>
            <span className="unseen">{spoken[stage.state]}: </span>
            <strong>{stage.title}</strong>
            {positions[i] && <span>{positions[i]}</span>}
            <span className="tracker-detail">{stage.detail}</span>
            {stage.note && <q>{stage.note}</q>}
          </div>
        </li>
      ))}
    </ol>
  )
}
