import { ArrowDownIcon, ArrowUpIcon } from '@phosphor-icons/react'
import { useState, type FormEvent } from 'react'
import { Notice, type NoticeContent } from '../components/Notice'
import { SelectField } from '../components/SelectField'
import { TextField } from '../components/TextField'
import type { Result } from '../lib/auth'
import {
  accessNames,
  addPosition,
  deletePosition,
  updatePosition,
  type AccessLevel,
  type Member,
  type Position,
} from '../lib/company'

type Props = { companyId: string; members: Member[]; positions: Position[]; onChange: () => Promise<void> }

const accessHints: Record<AccessLevel, string> = {
  user: 'Sees Scheduling, Timesheets and Punch clock.',
  admin: 'Also sees HR and Approvals, manages regular users and can approve.',
  super_admin: 'Sees everything and controls people, positions and approval steps.',
}

export function PositionsTab({ companyId, members, positions, onChange }: Props) {
  const [editing, setEditing] = useState<Position | 'new' | null>(null)
  const [notice, setNotice] = useState<NoticeContent | null>(null)
  const [busy, setBusy] = useState(false)
  // Shown top of the hierarchy first; `rank` counts up from the bottom.
  const ordered = [...positions].reverse()

  async function finish(action: Promise<Result>, message: string | null) {
    setBusy(true)
    const failure = await action
    await onChange()
    setBusy(false)
    if (failure) setNotice({ tone: 'error', text: failure.message })
    else {
      setNotice(message ? { tone: 'success', text: message } : null)
      setEditing(null)
    }
  }

  async function move(from: number, to: number): Promise<Result> {
    const next = [...ordered]
    next.splice(to, 0, ...next.splice(from, 1))
    // Renumber, so positions that shared a rank end up in a definite order.
    const changed = next.map((p, i) => ({ p, rank: next.length - i })).filter(({ p, rank }) => p.rank !== rank)
    const results = await Promise.all(changed.map(({ p, rank }) => updatePosition(p.id, { rank })))
    return results.find((r) => r !== null) ?? null
  }

  if (editing) {
    const position = editing === 'new' ? null : editing
    return (
      <PositionForm
        position={position}
        notice={notice}
        busy={busy}
        onCancel={() => {
          setNotice(null)
          setEditing(null)
        }}
        onSave={(name, access) =>
          void finish(
            position
              ? updatePosition(position.id, { name, access })
              : addPosition(companyId, { name, access, rank: Math.min(...positions.map((p) => p.rank)) - 1 }),
            position ? `${name} is updated.` : `${name} is added at the bottom. Use the arrows to place it.`,
          )
        }
        onDelete={position ? () => void finish(deletePosition(position.id), `${position.name} is deleted.`) : undefined}
      />
    )
  }

  return (
    <>
      <div className="panel-head">
        <p>Your company’s own hierarchy, from the top down. A position decides what its people can see and do.</p>
        <button
          type="button"
          className="pill-button"
          onClick={() => {
            setNotice(null)
            setEditing('new')
          }}
        >
          Add position
        </button>
      </div>
      <Notice notice={notice} />
      <ol className="rows">
        {ordered.map((position, index) => {
          const count = members.filter((m) => m.position_id === position.id && m.active).length
          return (
            <li key={position.id}>
              <div className="row-main">
                <strong>{position.name}</strong>
                <span>{count === 1 ? '1 person' : `${count} people`}</span>
              </div>
              <div className="row-side">{accessNames[position.access]}</div>
              <div className="row-actions">
                <button
                  type="button"
                  className="icon-button"
                  aria-label={`Move ${position.name} up`}
                  disabled={busy || index === 0}
                  onClick={() => void finish(move(index, index - 1), null)}
                >
                  <ArrowUpIcon weight="bold" />
                </button>
                <button
                  type="button"
                  className="icon-button"
                  aria-label={`Move ${position.name} down`}
                  disabled={busy || index === ordered.length - 1}
                  onClick={() => void finish(move(index, index + 1), null)}
                >
                  <ArrowDownIcon weight="bold" />
                </button>
                <button
                  type="button"
                  className="text-button"
                  aria-label={`Edit ${position.name}`}
                  onClick={() => {
                    setNotice(null)
                    setEditing(position)
                  }}
                >
                  Edit
                </button>
              </div>
            </li>
          )
        })}
      </ol>
    </>
  )
}

type FormProps = {
  position: Position | null
  notice: NoticeContent | null
  busy: boolean
  onCancel: () => void
  onSave: (name: string, access: AccessLevel) => void
  onDelete?: () => void
}

function PositionForm({ position, notice, busy, onCancel, onSave, onDelete }: FormProps) {
  const [name, setName] = useState(position?.name ?? '')
  const [access, setAccess] = useState<AccessLevel>(position?.access ?? 'user')
  const [error, setError] = useState<string>()

  function handleSubmit(event: FormEvent) {
    event.preventDefault()
    if (busy) return
    if (!name.trim()) return setError('Enter a name, such as Shift manager.')
    setError(undefined)
    onSave(name.trim(), access)
  }

  return (
    <form className="panel-form" onSubmit={handleSubmit} noValidate>
      <h2>{position ? `Edit ${position.name}` : 'Add a position'}</h2>
      <Notice notice={notice} />
      <TextField
        label="Position name"
        maxLength={60}
        autoComplete="off"
        value={name}
        error={error}
        onChange={(e) => setName(e.target.value)}
      />
      <SelectField
        label="Access"
        value={access}
        hint={accessHints[access]}
        onChange={(e) => setAccess(e.target.value as AccessLevel)}
      >
        {(Object.keys(accessNames) as AccessLevel[]).map((level) => (
          <option key={level} value={level}>
            {accessNames[level]}
          </option>
        ))}
      </SelectField>
      <button type="submit" className="pill-button" data-busy={busy ? '' : undefined}>
        {busy ? 'Saving…' : position ? 'Save changes' : 'Add position'}
      </button>
      <div className="row-actions">
        <button type="button" className="text-button" onClick={onCancel}>
          Cancel
        </button>
        {onDelete && (
          <button type="button" className="text-button" onClick={onDelete}>
            Delete position
          </button>
        )}
      </div>
    </form>
  )
}
