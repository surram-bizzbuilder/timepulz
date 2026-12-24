import { useState, type FormEvent } from 'react'
import { Notice, type NoticeContent } from '../components/Notice'
import { SelectField } from '../components/SelectField'
import { TextField } from '../components/TextField'
import { emailProblem } from '../lib/auth'
import { accessNames, addMember, updateMember, type Access, type Member, type Position } from '../lib/company'

type Props = { access: Access; members: Member[]; positions: Position[]; onChange: () => Promise<void> }

function statusOf(member: Member) {
  if (!member.active) return 'Access removed'
  return member.user_id ? 'Joined' : 'Not joined yet'
}

export function PeopleTab({ access, members, positions, onChange }: Props) {
  const [editing, setEditing] = useState<Member | 'new' | null>(null)
  const [notice, setNotice] = useState<NoticeContent | null>(null)
  const positionOf = (member: Member) => positions.find((p) => p.id === member.position_id)
  // Super admins manage everyone but themselves and locked accounts; admins manage regular users.
  const canEdit = (member: Member) =>
    !member.locked &&
    member.id !== access.member_id && (access.access === 'super_admin' || positionOf(member)?.access === 'user')

  if (editing) {
    return (
      <PersonForm
        access={access}
        member={editing === 'new' ? null : editing}
        members={members}
        positions={positions}
        onCancel={() => setEditing(null)}
        onSaved={async (text) => {
          await onChange()
          setNotice({ tone: 'success', text })
          setEditing(null)
        }}
      />
    )
  }

  return (
    <>
      <div className="panel-head">
        <p>People join by registering, or signing in with Google, using the email you add here.</p>
        <button type="button" className="pill-button" onClick={() => setEditing('new')}>
          Add person
        </button>
      </div>
      <Notice notice={notice} />
      <ul className="rows">
        {members.map((member) => {
          const position = positionOf(member)
          const manager = members.find((m) => m.id === member.manager_id)
          return (
            <li key={member.id}>
              <div className="row-main">
                <strong>
                  {member.full_name}
                  {member.id === access.member_id && ' (you)'}
                </strong>
                <span>{member.email}</span>
              </div>
              <div className="row-side">
                {position?.name}, {position && accessNames[position.access]}
                <br />
                {manager ? `Reports to ${manager.full_name}` : 'No manager'}
              </div>
              <div className="row-side">
                {statusOf(member)}
                {member.locked && (
                  <>
                    <br />
                    Always super admin
                  </>
                )}
              </div>
              <div className="row-actions">
                {canEdit(member) && (
                  <button
                    type="button"
                    className="text-button"
                    aria-label={`Edit ${member.full_name}`}
                    onClick={() => {
                      setNotice(null)
                      setEditing(member)
                    }}
                  >
                    Edit
                  </button>
                )}
              </div>
            </li>
          )
        })}
      </ul>
    </>
  )
}

type FormProps = Omit<Props, 'onChange'> & {
  member: Member | null
  onCancel: () => void
  onSaved: (message: string) => Promise<void>
}

function PersonForm({ access, member, members, positions, onCancel, onSaved }: FormProps) {
  const allowed = access.access === 'super_admin' ? positions : positions.filter((p) => p.access === 'user')
  const managers = members.filter(
    (m) =>
      m.id !== member?.id &&
      (m.active || m.id === member?.manager_id) &&
      positions.find((p) => p.id === m.position_id)?.access !== 'user',
  )
  const [name, setName] = useState(member?.full_name ?? '')
  const [email, setEmail] = useState(member?.email ?? '')
  const [positionId, setPositionId] = useState(member?.position_id ?? allowed[0]?.id ?? '')
  const [managerId, setManagerId] = useState(member ? (member.manager_id ?? '') : (access.member_id ?? ''))
  const [errors, setErrors] = useState<{ name?: string; email?: string }>({})
  const [notice, setNotice] = useState<NoticeContent | null>(null)
  const [busy, setBusy] = useState(false)

  if (allowed.length === 0) {
    return (
      <div className="panel-form">
        <p className="panel-empty">There are no regular user positions yet. Ask a super admin to add one first.</p>
        <button type="button" className="text-button" onClick={onCancel}>
          Back to people
        </button>
      </div>
    )
  }

  async function finish(action: ReturnType<typeof updateMember>, message: string) {
    setBusy(true)
    const failure = await action
    if (failure) setNotice({ tone: 'error', text: failure.message })
    else await onSaved(message)
    setBusy(false)
  }

  function handleSubmit(event: FormEvent) {
    event.preventDefault()
    if (busy) return
    const address = email.trim().toLowerCase()
    const found = { name: name.trim() ? undefined : 'Enter their name.', email: emailProblem(address, 'Enter their email.') }
    setErrors(found)
    setNotice(null)
    if (found.name || found.email) return
    const fields = {
      full_name: name.trim(),
      email: address,
      position_id: positionId,
      manager_id: managerId || null,
    }
    void (member
      ? finish(updateMember(member.id, fields), `${fields.full_name} is updated.`)
      : finish(
          addMember(access.company!.id, fields),
          `${fields.full_name} is added. Ask them to register with ${fields.email}.`,
        ))
  }

  return (
    <form className="panel-form" onSubmit={handleSubmit} noValidate>
      <h2>{member ? `Edit ${member.full_name}` : 'Add a person'}</h2>
      <Notice notice={notice} />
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
      <SelectField label="Position" value={positionId} onChange={(e) => setPositionId(e.target.value)}>
        {allowed.map((p) => (
          <option key={p.id} value={p.id}>
            {p.name} ({accessNames[p.access]})
          </option>
        ))}
      </SelectField>
      <SelectField
        label="Manager"
        value={managerId}
        hint="Requests go to this person, then up through their own managers."
        onChange={(e) => setManagerId(e.target.value)}
      >
        <option value="">No manager</option>
        {managers.map((m) => (
          <option key={m.id} value={m.id}>
            {m.full_name} ({positions.find((p) => p.id === m.position_id)?.name})
          </option>
        ))}
      </SelectField>
      <button type="submit" className="pill-button" data-busy={busy ? '' : undefined}>
        {busy ? 'Saving…' : member ? 'Save changes' : 'Add person'}
      </button>
      <div className="row-actions">
        <button type="button" className="text-button" onClick={onCancel}>
          Cancel
        </button>
        {member && (
          <button
            type="button"
            className="text-button"
            onClick={() =>
              void finish(
                updateMember(member.id, { active: !member.active }),
                member.active ? `${member.full_name} no longer has access.` : `${member.full_name} has access again.`,
              )
            }
          >
            {member.active ? 'Remove access' : 'Restore access'}
          </button>
        )}
      </div>
    </form>
  )
}
