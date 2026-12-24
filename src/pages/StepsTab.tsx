import { ArrowDownIcon, ArrowRightIcon, ArrowUpIcon, XIcon } from '@phosphor-icons/react'
import { Fragment, useState } from 'react'
import { Notice, type NoticeContent } from '../components/Notice'
import { SelectField } from '../components/SelectField'
import {
  kindNames,
  kinds,
  saveSteps,
  type Member,
  type Position,
  type RequestKind,
  type Step,
} from '../lib/company'

type Props = { members: Member[]; positions: Position[]; steps: Step[]; onChange: () => Promise<void> }

/** The nearest active person above `member` in a position, matching how the database routes a request. */
function approverFor(member: Member, positionId: string, members: Member[]) {
  let above = members.find((m) => m.id === member.manager_id)
  for (let i = 0; above && i < 20; i++) {
    if (above.active && above.position_id === positionId) return above
    const next: string | null = above.manager_id
    above = members.find((m) => m.id === next)
  }
}

export function StepsTab({ members, positions, steps, onChange }: Props) {
  const [kind, setKind] = useState<RequestKind>('timesheet')
  const [editing, setEditing] = useState<Position | null>(null)
  const [notice, setNotice] = useState<NoticeContent | null>(null)

  const stepsOf = (position: Position) =>
    steps.filter((s) => s.position_id === position.id && s.kind === kind).map((s) => s.approver_position_id)
  const nameOf = (id: string) => positions.find((p) => p.id === id)?.name ?? ''

  if (editing) {
    return (
      <StepsForm
        position={editing}
        kind={kind}
        initial={stepsOf(editing)}
        choices={positions.filter((p) => p.access !== 'user' && p.id !== editing.id)}
        onCancel={() => setEditing(null)}
        onSaved={async () => {
          await onChange()
          setNotice({ tone: 'success', text: `Steps for ${editing.name} are saved. Requests already sent keep their old steps.` })
          setEditing(null)
        }}
      />
    )
  }

  return (
    <>
      <div className="panel-head">
        <p>Choose who must approve each position’s requests, and in what order.</p>
        <div className="step-kind">
          <SelectField label="Steps for" value={kind} onChange={(e) => setKind(e.target.value as RequestKind)}>
            {kinds.map((k) => (
              <option key={k} value={k}>
                {kindNames[k]}
              </option>
            ))}
          </SelectField>
        </div>
      </div>
      <Notice notice={notice} />
      <ul className="rows">
        {positions.map((position) => {
          const path = stepsOf(position)
          const people = members.filter((m) => m.active && m.position_id === position.id)
          const gaps = path.filter((id) => people.some((m) => !approverFor(m, id, members))).map(nameOf)
          return (
            <li key={position.id}>
              <div className="row-main">
                <strong>{position.name}</strong>
                {gaps.length > 0 && (
                  <span>
                    Some people have no {gaps.join(' or ')} above them, so a super admin covers that step. Set their
                    manager in HR.
                  </span>
                )}
              </div>
              <div className="row-main path">
                {path.length === 0 &&
                  (position.access === 'super_admin' ? 'Approved automatically' : 'Any super admin')}
                {path.map((id, i) => (
                  <Fragment key={id}>
                    {i > 0 && <ArrowRightIcon weight="bold" aria-label="then" />}
                    {nameOf(id)}
                  </Fragment>
                ))}
              </div>
              <div className="row-actions">
                <button
                  type="button"
                  className="text-button"
                  aria-label={`Change steps for ${position.name}`}
                  onClick={() => {
                    setNotice(null)
                    setEditing(position)
                  }}
                >
                  Change
                </button>
              </div>
            </li>
          )
        })}
      </ul>
    </>
  )
}

type FormProps = {
  position: Position
  kind: RequestKind
  initial: string[]
  choices: Position[]
  onCancel: () => void
  onSaved: () => Promise<void>
}

function StepsForm({ position, kind, initial, choices, onCancel, onSaved }: FormProps) {
  const [path, setPath] = useState(initial)
  const [everyKind, setEveryKind] = useState(false)
  const [notice, setNotice] = useState<NoticeContent | null>(null)
  const [busy, setBusy] = useState(false)
  const unused = choices.filter((c) => !path.includes(c.id))

  function swap(a: number, b: number) {
    const next = [...path]
    ;[next[a], next[b]] = [next[b], next[a]]
    setPath(next)
  }

  async function handleSave() {
    if (busy) return
    setBusy(true)
    const failure = await saveSteps(position.id, everyKind ? kinds : [kind], path)
    if (failure) setNotice({ tone: 'error', text: failure.message })
    else await onSaved()
    setBusy(false)
  }

  return (
    <div className="panel-form">
      <h2>
        {kindNames[kind]} from {position.name}
      </h2>
      <Notice notice={notice} />
      {path.length === 0 && (
        <p className="panel-empty">
          {position.access === 'super_admin'
            ? 'No steps: these are approved automatically.'
            : 'No steps yet: any super admin can approve.'}
        </p>
      )}
      {path.map((id, i) => (
        <div className="step-row" key={id}>
          <SelectField
            label={`Step ${i + 1}`}
            value={id}
            onChange={(e) => setPath(path.map((p, j) => (j === i ? e.target.value : p)))}
          >
            {choices
              .filter((c) => c.id === id || !path.includes(c.id))
              .map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
          </SelectField>
          <button type="button" className="icon-button" aria-label={`Move step ${i + 1} earlier`} disabled={i === 0} onClick={() => swap(i, i - 1)}>
            <ArrowUpIcon weight="bold" />
          </button>
          <button type="button" className="icon-button" aria-label={`Move step ${i + 1} later`} disabled={i === path.length - 1} onClick={() => swap(i, i + 1)}>
            <ArrowDownIcon weight="bold" />
          </button>
          <button type="button" className="icon-button" aria-label={`Remove step ${i + 1}`} onClick={() => setPath(path.filter((_, j) => j !== i))}>
            <XIcon weight="bold" />
          </button>
        </div>
      ))}
      {unused.length > 0 && path.length < 10 && (
        <div>
          <button type="button" className="text-button" onClick={() => setPath([...path, unused[0].id])}>
            Add a step
          </button>
        </div>
      )}
      <label className="check">
        <input type="checkbox" checked={everyKind} onChange={(e) => setEveryKind(e.target.checked)} />
        Use for timesheets, time off and schedule changes
      </label>
      <button type="button" className="pill-button" data-busy={busy ? '' : undefined} onClick={() => void handleSave()}>
        {busy ? 'Saving…' : 'Save steps'}
      </button>
      <div>
        <button type="button" className="text-button" onClick={onCancel}>
          Cancel
        </button>
      </div>
    </div>
  )
}
