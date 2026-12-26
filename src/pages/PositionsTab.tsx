import { useState, type FormEvent } from 'react'
import { Notice, type NoticeContent } from '../components/Notice'
import { SelectField } from '../components/SelectField'
import { TextField } from '../components/TextField'
import type { Result } from '../lib/auth'
import { levelName, levelsOf } from '../lib/chart'
import {
  accessHints,
  accessNames,
  addPosition,
  deletePosition,
  setLevels,
  updatePosition,
  type AccessLevel,
  type Member,
  type Position,
} from '../lib/company'

type Props = { companyId: string; members: Member[]; positions: Position[]; onChange: () => Promise<void> }

/** Where a position goes: beside an existing level, or as a level of its own at that place. */
type Place = `${'beside' | 'own'}:${number}`

export function PositionsTab({ companyId, members, positions, onChange }: Props) {
  const [editing, setEditing] = useState<Position | 'new' | null>(null)
  const [notice, setNotice] = useState<NoticeContent | null>(null)
  const [busy, setBusy] = useState(false)

  async function finish(action: Promise<Result>, message: string) {
    setBusy(true)
    const failure = await action
    await onChange()
    setBusy(false)
    if (failure) setNotice({ tone: 'error', text: failure.message })
    else {
      setNotice({ tone: 'success', text: message })
      setEditing(null)
    }
  }

  if (editing) {
    const position = editing === 'new' ? null : editing
    const others = levelsOf(positions.filter((p) => p.id !== position?.id))
    const beside = others.findIndex((l) => l.rank === position?.rank)
    const now: Place =
      beside >= 0
        ? `beside:${beside}`
        : `own:${position ? others.filter((l) => l.rank > position.rank).length : others.length}`

    async function save(name: string, access: AccessLevel, place: Place): Promise<Result> {
      const id = position?.id ?? crypto.randomUUID()
      const failure = position
        ? await updatePosition(id, { name, access })
        : await addPosition({ id, company_id: companyId, name, access, rank: Math.min(...positions.map((p) => p.rank)) - 1 })
      if (failure || (position && place === now)) return failure
      const levels = others.map((l) => l.positions.map((p) => p.id))
      const [how, index] = place.split(':')
      if (how === 'beside') levels[Number(index)].push(id)
      else levels.splice(Number(index), 0, [id])
      return setLevels(levels)
    }

    return (
      <PositionForm
        position={position}
        place={now}
        levelNames={others.map(levelName)}
        notice={notice}
        busy={busy}
        onCancel={() => {
          setNotice(null)
          setEditing(null)
        }}
        onSave={(name, access, place) =>
          void finish(save(name, access, place), `${name} is ${position ? 'updated' : 'added'}.`)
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
      <ul className="rows">
        {levelsOf(positions).flatMap((level, i) =>
          level.positions.map((position) => {
            const count = members.filter((m) => m.position_id === position.id && m.active).length
            return (
              <li key={position.id}>
                <div className="row-main">
                  <strong>{position.name}</strong>
                  <span>{count === 1 ? '1 person' : `${count} people`}</span>
                </div>
                <div className="row-side">
                  Level {i + 1}
                  <br />
                  {accessNames[position.access]}
                </div>
                <div className="row-actions">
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
          }),
        )}
      </ul>
    </>
  )
}

type FormProps = {
  position: Position | null
  place: Place
  /** The other levels, from the top down. */
  levelNames: string[]
  notice: NoticeContent | null
  busy: boolean
  onCancel: () => void
  onSave: (name: string, access: AccessLevel, place: Place) => void
  onDelete?: () => void
}

function PositionForm({ position, place: now, levelNames, notice, busy, onCancel, onSave, onDelete }: FormProps) {
  const [name, setName] = useState(position?.name ?? '')
  const [access, setAccess] = useState<AccessLevel>(position?.access ?? 'user')
  const [place, setPlace] = useState<Place>(now)
  const [error, setError] = useState<string>()

  const places: [Place, string][] = [['own:0', 'At the very top']]
  levelNames.forEach((level, i) => {
    places.push([`beside:${i}`, `Beside ${level}`])
    const next = levelNames[i + 1]
    places.push([`own:${i + 1}`, next ? `Between ${level} and ${next}` : `Below ${level}`])
  })

  function handleSubmit(event: FormEvent) {
    event.preventDefault()
    if (busy) return
    if (!name.trim()) return setError('Enter a name, such as Shift manager.')
    setError(undefined)
    onSave(name.trim(), access, place)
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
      <SelectField label="Place in the hierarchy" value={place} onChange={(e) => setPlace(e.target.value as Place)}>
        {places.map(([value, label]) => (
          <option key={value} value={value}>
            {label}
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
