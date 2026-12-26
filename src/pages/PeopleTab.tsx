import { useState } from 'react'
import { Notice, type NoticeContent } from '../components/Notice'
import { PersonDialog } from '../components/PersonDialog'
import { accessNames, type Access, type ApprovalLevel, type Member, type Position } from '../lib/company'

type Props = {
  access: Access
  members: Member[]
  positions: Position[]
  approvals: ApprovalLevel[]
  onChange: () => Promise<void>
}

function statusOf(member: Member) {
  if (!member.active) return 'Access removed'
  return member.user_id ? 'Joined' : 'Not joined yet'
}

export function PeopleTab({ access, members, positions, approvals, onChange }: Props) {
  const [editing, setEditing] = useState<Member | 'new' | null>(null)
  const [notice, setNotice] = useState<NoticeContent | null>(null)
  const positionOf = (member: Member) => positions.find((p) => p.id === member.position_id)
  // Super admins manage everyone; admins manage regular users.
  const canEdit = (member: Member) => access.access === 'super_admin' || positionOf(member)?.access === 'user'

  return (
    <>
      <div className="panel-head">
        <p>People join by registering, or signing in with Google, using the email you add here.</p>
        <button
          type="button"
          className="pill-button"
          onClick={() => {
            setNotice(null)
            setEditing('new')
          }}
        >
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
      {editing && (
        <PersonDialog
          {...{ access, members, positions, approvals }}
          member={editing === 'new' ? null : editing}
          spot={null}
          onClose={() => setEditing(null)}
          onSaved={async (text) => {
            await onChange()
            setNotice({ tone: 'success', text })
            setEditing(null)
          }}
        />
      )}
    </>
  )
}
