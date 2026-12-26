import { CloudSunIcon, MoonStarsIcon, SunHorizonIcon, SunIcon, WarningCircleIcon } from '@phosphor-icons/react'
import { useState, type FormEvent } from 'react'
import { Dialog } from '../components/Dialog'
import { Notice, type NoticeContent } from '../components/Notice'
import { TextArea } from '../components/TextArea'
import { TextField } from '../components/TextField'
import { loadMyApprovers, requestTimeOff } from '../lib/company'
import { dateRange, dayCount, dayParts, partNames, partsText, today, type DayPart, type TimeOff } from '../lib/timeOff'
import { useLoad } from '../lib/useLoad'
import './TimeOffTab.css'

const icons = { morning: SunHorizonIcon, afternoon: SunIcon, evening: CloudSunIcon, night: MoonStarsIcon }

export function TimeOffTab({ onSent }: { onSent: () => void }) {
  const [from, setFrom] = useState('')
  const [to, setTo] = useState('')
  const [parts, setParts] = useState<DayPart[]>([])
  const [reason, setReason] = useState('')
  const [errors, setErrors] = useState<{ from?: string; to?: string; parts?: string }>({})
  const [checking, setChecking] = useState<TimeOff | null>(null)

  const allDay = parts.length === dayParts.length

  function handleSubmit(event: FormEvent) {
    event.preventDefault()
    const found = {
      from: !from ? 'Choose the first day.' : from < today() ? 'Choose today or a later day.' : undefined,
      to: !to ? 'Choose the last day.' : from && to < from ? 'The last day can’t be before the first.' : undefined,
      parts: parts.length ? undefined : 'Choose at least one time of day.',
    }
    setErrors(found)
    if (found.from || found.to || found.parts) return
    setChecking({ starts_on: from, ends_on: to, parts, reason: reason.trim() || null })
  }

  function toggle(part: DayPart) {
    setParts(parts.includes(part) ? parts.filter((p) => p !== part) : [...parts, part])
    setErrors({ ...errors, parts: undefined })
  }

  return (
    <>
      <form className="panel-form time-off" onSubmit={handleSubmit} noValidate>
        <div className="time-off-dates">
          <TextField
            label="From"
            type="date"
            min={today()}
            value={from}
            error={errors.from}
            onChange={(e) => {
              setFrom(e.target.value)
              // Most requests start as a single day.
              if (!to || to < e.target.value) setTo(e.target.value)
              setErrors({ ...errors, from: undefined, to: undefined })
            }}
          />
          <TextField
            label="To"
            type="date"
            min={from || today()}
            value={to}
            error={errors.to}
            onChange={(e) => {
              setTo(e.target.value)
              setErrors({ ...errors, to: undefined })
            }}
          />
        </div>
        <fieldset className="day-parts" aria-describedby="day-parts-note">
          <legend>Time of day</legend>
          {dayParts.map((part) => {
            const Icon = icons[part]
            return (
              <label key={part}>
                <input type="checkbox" checked={parts.includes(part)} onChange={() => toggle(part)} />
                <Icon weight="fill" aria-hidden="true" />
                {partNames[part]}
              </label>
            )
          })}
          <div className="day-parts-note" id="day-parts-note">
            {errors.parts ? (
              <p className="field-error">
                <WarningCircleIcon weight="fill" aria-hidden="true" />
                {errors.parts}
              </p>
            ) : (
              <p>{allDay ? 'All four selected: a full day off.' : 'Choose all four for a full day off.'}</p>
            )}
            <button
              type="button"
              className="text-button"
              onClick={() => {
                setParts(allDay ? [] : dayParts)
                setErrors({ ...errors, parts: undefined })
              }}
            >
              {allDay ? 'Clear' : 'Full day'}
            </button>
          </div>
        </fieldset>
        <TextArea label="Reason (optional)" maxLength={500} value={reason} onChange={(e) => setReason(e.target.value)} />
        <button type="submit" className="pill-button">
          Submit Request
        </button>
      </form>
      {checking && <CheckDialog request={checking} onClose={() => setChecking(null)} onSent={onSent} />}
    </>
  )
}

/** One last look before the request goes out. */
function CheckDialog({ request, onClose, onSent }: { request: TimeOff; onClose: () => void; onSent: () => void }) {
  const { data: approvers } = useLoad(loadMyApprovers)
  const [notice, setNotice] = useState<NoticeContent | null>(null)
  const [busy, setBusy] = useState(false)

  async function handleSend() {
    if (busy) return
    setBusy(true)
    const failure = await requestTimeOff(request)
    setBusy(false)
    if (failure) setNotice({ tone: 'error', text: failure.message })
    else onSent()
  }

  return (
    <Dialog title="Check your request" onClose={onClose}>
      <dl className="summary">
        <div>
          <dt>Dates</dt>
          <dd>
            {dateRange(request)}
            <span>{dayCount(request)}</span>
          </dd>
        </div>
        <div>
          <dt>Time of day</dt>
          <dd>{partsText(request.parts)}</dd>
        </div>
        <div>
          <dt>Reason</dt>
          <dd>{request.reason ?? 'None given'}</dd>
        </div>
        {approvers && approvers.length > 0 && (
          <div>
            <dt>Goes to</dt>
            <dd>{approvers.map((a) => a.name).join(', then ')}</dd>
          </div>
        )}
      </dl>
      <Notice notice={notice} />
      <div className="row-actions">
        <button type="button" className="pill-button" data-busy={busy ? '' : undefined} onClick={() => void handleSend()}>
          {busy ? 'Submitting…' : 'Submit'}
        </button>
        <button type="button" className="text-button" onClick={onClose}>
          Go back and edit
        </button>
      </div>
    </Dialog>
  )
}
