import { useEffect, useState, type FormEvent } from 'react'
import { emailProblem } from '../lib/auth'
import { approversAbove, branchOf, chainFrom, levelName, levelsOf, type Spot } from '../lib/chart'
import {
  accessHints,
  accessNames,
  loadContact,
  savePerson,
  setActive,
  type Access,
  type AccessLevel,
  type Contact,
  type Member,
  type Position,
} from '../lib/company'
import { ApprovalCount } from './ApprovalCount'
import { Dialog } from './Dialog'
import { Notice, type NoticeContent } from './Notice'
import { SelectField } from './SelectField'
import { TextField } from './TextField'

type Props = {
  access: Access
  members: Member[]
  positions: Position[]
  /** Null for someone new. */
  member: Member | null
  /** Where they were dropped on the chart. Without one, the position is chosen here. */
  spot: Spot | null
  onClose: () => void
  onSaved: (message: string) => Promise<void>
}

const NEW = 'new'
const accessOrder: AccessLevel[] = ['user', 'admin', 'super_admin']

/** Adds, edits or moves one person. */
export function PersonDialog({ access, members, positions, member, spot, onClose, onSaved }: Props) {
  const isSuper = access.access === 'super_admin'
  const levels = levelsOf(positions)
  const rankOf = (id: string) => positions.find((p) => p.id === id)?.rank ?? 0
  const accessOf = (m: Member) => positions.find((p) => p.id === m.position_id)?.access ?? 'user'
  const moving = Boolean(member && spot)

  const isSelf = member?.id === access.member_id
  const canEdit = isSuper || !member || accessOf(member) === 'user'
  // The database refuses these too: nobody moves themselves, and locked accounts stay super admins.
  const fixedPosition = isSelf || Boolean(member?.locked)

  const allowed = positions.filter((p) => isSuper || p.access === 'user')
  const choices = spot ? allowed.filter((p) => p.rank === levels[spot.level].rank) : [...allowed].reverse()
  const upper = levels[spot?.level ?? 0]
  const lower = levels[(spot?.level ?? 0) + 1]

  const [place, setPlace] = useState(() => {
    if (spot?.between) return NEW
    if (member && (!spot || choices.some((p) => p.id === member.position_id))) return member.position_id
    return (spot ? choices[0] : choices.at(-1))?.id ?? ''
  })
  const isNew = place === NEW
  const levelAccess = accessOrder.slice(
    accessOrder.indexOf(lower?.positions[0].access ?? 'user'),
    accessOrder.indexOf(upper?.positions[0].access ?? 'super_admin') + 1,
  )
  const [levelTitle, setLevelTitle] = useState('')
  const [newAccess, setNewAccess] = useState<AccessLevel>(levelAccess.includes('admin') ? 'admin' : (levelAccess[0] ?? 'admin'))

  const [name, setName] = useState(member?.full_name ?? '')
  const [email, setEmail] = useState(member?.email ?? '')
  const [contact, setContact] = useState<Contact | null>(member ? null : { phone: '', address: '' })
  const [reports, setReports] = useState<string[]>(spot?.between?.nearestId ? [spot.between.nearestId] : [])
  const [approvals, setApprovals] = useState(member?.approvals ?? null)
  const [errors, setErrors] = useState<{ level?: string; name?: string; email?: string; phone?: string }>({})
  const [notice, setNotice] = useState<NoticeContent | null>(null)
  const [busy, setBusy] = useState(false)

  // A manager sits higher up, and can't be someone from the person's own team.
  const branch = branchOf(member?.id ?? null, members)
  const minRank = isNew ? upper.rank - 1 : rankOf(place)
  const managers = members.filter(
    (m) => m.active && !branch.has(m.id) && accessOf(m) !== 'user' && rankOf(m.position_id) > minRank,
  )
  const [chosenManager, setManager] = useState(spot ? spot.managerId : member ? member.manager_id : access.member_id)
  // On the level itself, they join the nearest person's manager rather than reporting to a colleague.
  const managerId =
    managers.find((m) => m.id === chosenManager)?.id ??
    chainFrom(chosenManager, members).find((m) => managers.includes(m))?.id ??
    null

  const canLead = (isNew ? newAccess : positions.find((p) => p.id === place)?.access) !== 'user'
  // Only people whose own manager is above the gap could have someone new in between.
  const team = spot?.between
    ? members.filter((m) => {
        const boss = chainFrom(m.manager_id, members)[0]
        const crossesGap = rankOf(m.position_id) < upper.rank && (!boss || rankOf(boss.position_id) >= upper.rank)
        return m.active && crossesGap && !branch.has(m.id) && m.id !== access.member_id
      })
    : []

  const approvers = approversAbove(managerId, members, positions)
  const usual = positions.find((p) => p.id === place)?.approvals ?? 1
  // Only super admins decide how closely someone is checked, and never for themselves.
  const setsApprovals = isSuper && !isSelf

  const memberId = member?.id
  useEffect(() => {
    if (!memberId || moving || !canEdit) return
    let current = true
    loadContact(memberId).then(
      (loaded) => current && setContact(loaded),
      (failure) => current && setNotice({ tone: 'error', text: failure.message }),
    )
    return () => {
      current = false
    }
  }, [memberId, moving, canEdit])

  async function finish(action: ReturnType<typeof savePerson>, message: string) {
    setBusy(true)
    setNotice(null)
    const failure = await action
    if (failure) setNotice({ tone: 'error', text: failure.message })
    else await onSaved(message)
    setBusy(false)
  }

  function handleSubmit(event: FormEvent) {
    event.preventDefault()
    if (busy) return
    const address = email.trim().toLowerCase()
    const found = {
      level: isNew && !levelTitle.trim() ? 'Name the new level, such as Assistant manager.' : undefined,
      name: name.trim() ? undefined : 'Enter their name.',
      email: emailProblem(address, 'Enter their email.'),
      phone:
        !contact?.phone.trim() || /^[0-9+(). x-]{5,40}$/.test(contact.phone.trim())
          ? undefined
          : 'Use digits, spaces and + ( ) - only.',
    }
    setErrors(found)
    if (Object.values(found).some(Boolean)) return
    void finish(
      savePerson({
        id: member?.id ?? null,
        name: name.trim(),
        email: address,
        positionId: isNew ? null : place,
        managerId,
        contact,
        reports: canLead ? reports : [],
        newLevel: isNew ? { name: levelTitle.trim(), access: newAccess, below: upper.positions[0].id } : null,
        approvals: setsApprovals ? (approvals ?? 0) : null,
      }),
      member
        ? `${name.trim()} is ${moving ? 'moved' : 'updated'}.`
        : `${name.trim()} is added. Ask them to register with ${address}.`,
    )
  }

  const placeName = isNew ? 'person' : (positions.find((p) => p.id === place)?.name ?? 'person')
  const title = member ? (moving ? `Move ${member.full_name}` : member.full_name) : spot ? `New ${placeName}` : 'Add a person'

  if (member && !canEdit) {
    const boss = members.find((m) => m.id === member.manager_id)
    return (
      <Dialog title={member.full_name} onClose={onClose}>
        <p className="dialog-note">
          {positions.find((p) => p.id === member.position_id)?.name}
          {boss && `, reports to ${boss.full_name}`}
          <br />
          {member.email}
        </p>
      </Dialog>
    )
  }

  if (choices.length === 0) {
    return (
      <Dialog title={title} onClose={onClose}>
        <p className="dialog-note">There are no regular user positions yet. Ask a super admin to add one first.</p>
      </Dialog>
    )
  }

  const positionField = !spot?.between && (choices.length > 1 || fixedPosition) && (
    <SelectField
      label="Position"
      value={place}
      disabled={fixedPosition}
      hint={
        isSelf ? 'Another super admin can move you.' : member?.locked ? 'This account is always a super admin.' : undefined
      }
      onChange={(e) => setPlace(e.target.value)}
    >
      {choices.map((p) => (
        <option key={p.id} value={p.id}>
          {p.name}
        </option>
      ))}
    </SelectField>
  )

  return (
    <Dialog title={title} onClose={onClose}>
      <form className="panel-form" onSubmit={handleSubmit} noValidate>
        {spot?.between && (
          <>
            <fieldset className="choices">
              <legend>Who are they?</legend>
              <label className="check">
                <input type="radio" name="place" checked={isNew} onChange={() => setPlace(NEW)} />
                Someone on a new level, below {levelName(upper)}
              </label>
              {choices.map((p) => (
                <label className="check" key={p.id}>
                  <input type="radio" name="place" checked={place === p.id} onChange={() => setPlace(p.id)} />
                  Another {p.name}
                </label>
              ))}
            </fieldset>
            {isNew && (
              <>
                <TextField
                  label="Name of the new level"
                  maxLength={60}
                  autoComplete="off"
                  value={levelTitle}
                  error={errors.level}
                  onChange={(e) => setLevelTitle(e.target.value)}
                />
                <SelectField
                  label="Access"
                  value={newAccess}
                  hint={accessHints[newAccess]}
                  onChange={(e) => setNewAccess(e.target.value as AccessLevel)}
                >
                  {(levelAccess.length ? levelAccess : accessOrder).map((level) => (
                    <option key={level} value={level}>
                      {accessNames[level]}
                    </option>
                  ))}
                </SelectField>
              </>
            )}
          </>
        )}
        {spot && positionField}
        {!moving && (
          <>
            <TextField
              label="Full name"
              maxLength={100}
              autoComplete="off"
              value={name}
              error={errors.name}
              onChange={(e) => setName(e.target.value)}
            />
            <TextField
              label="Email they’ll sign in with"
              type="email"
              autoComplete="off"
              value={email}
              error={errors.email}
              disabled={Boolean(member?.user_id)}
              hint={member?.user_id ? 'They’ve joined, so this can’t be changed.' : undefined}
              onChange={(e) => setEmail(e.target.value)}
            />
          </>
        )}
        {!spot && positionField}
        {(managers.length > 0 || managerId) && (
          <SelectField
            label="Reports to"
            value={managerId ?? ''}
            disabled={isSelf}
            onChange={(e) => setManager(e.target.value || null)}
          >
            <option value="">No one</option>
            {managers.map((m) => (
              <option key={m.id} value={m.id}>
                {m.full_name} ({positions.find((p) => p.id === m.position_id)?.name})
              </option>
            ))}
          </SelectField>
        )}
        {canLead && team.length > 0 && (
          <fieldset className="choices">
            <legend>Who will report to them?</legend>
            {team.map((m) => (
              <label className="check" key={m.id}>
                <input
                  type="checkbox"
                  checked={reports.includes(m.id)}
                  onChange={(e) => setReports(e.target.checked ? [...reports, m.id] : reports.filter((id) => id !== m.id))}
                />
                {m.full_name}, {positions.find((p) => p.id === m.position_id)?.name}
              </label>
            ))}
          </fieldset>
        )}
        {setsApprovals && approvers.length > 0 ? (
          <ApprovalCount
            legend="How many people above must approve?"
            value={approvals}
            onChange={setApprovals}
            usual={usual}
            above={approvers.map((m) => ({
              id: m.id,
              name: m.full_name,
              detail: positions.find((p) => p.id === m.position_id)?.name,
            }))}
            sender={name.trim() || 'This person'}
          />
        ) : (
          <p className="dialog-note">
            {approvers.length > 0
              ? `Requests go to ${approvers
                  .slice(0, approvals ?? usual)
                  .map((m) => m.full_name)
                  .join(', then ')}.${isSelf ? '' : ' Super admins decide how many people approve.'}`
              : (isNew ? newAccess : positions.find((p) => p.id === place)?.access) === 'super_admin'
                ? 'Their requests are approved automatically.'
                : 'Their requests go to any super admin.'}
          </p>
        )}
        {!moving && (
          <>
            <TextField
              label="Phone (optional)"
              type="tel"
              maxLength={40}
              autoComplete="off"
              value={contact?.phone ?? ''}
              error={errors.phone}
              disabled={!contact}
              onChange={(e) => contact && setContact({ ...contact, phone: e.target.value })}
            />
            <TextField
              label="Home address (optional)"
              maxLength={300}
              autoComplete="off"
              value={contact?.address ?? ''}
              disabled={!contact}
              hint="Phone and address are only visible to them and whoever manages them."
              onChange={(e) => contact && setContact({ ...contact, address: e.target.value })}
            />
          </>
        )}
        <Notice notice={notice} />
        <button type="submit" className="pill-button" data-busy={busy ? '' : undefined}>
          {busy ? 'Saving…' : member ? (moving ? 'Move' : 'Save changes') : 'Add person'}
        </button>
        {member && !moving && !fixedPosition && (
          <button
            type="button"
            className="text-button"
            onClick={() =>
              void finish(
                setActive(member.id, !member.active),
                member.active ? `${member.full_name} no longer has access.` : `${member.full_name} has access again.`,
              )
            }
          >
            {member.active ? 'Remove access' : 'Restore access'}
          </button>
        )}
      </form>
    </Dialog>
  )
}
