import { useState, type FormEvent } from 'react'
import { Notice, type NoticeContent } from '../components/Notice'
import { LoadState } from '../components/Panel'
import { TextField } from '../components/TextField'
import { emailProblem } from '../lib/auth'
import { addMember, createCompany, loadCompanies, loadMembers, loadPositions, type CompanyRow, type Position } from '../lib/company'
import { useLoad } from '../lib/useLoad'

const load = async () => {
  const [companies, members, positions] = await Promise.all([loadCompanies(), loadMembers(), loadPositions()])
  return { companies, members, positions }
}

/** For the TimePulz owner: the companies using it, and who runs each one. */
export function CompaniesPage() {
  const { data, failure, reload } = useLoad(load)
  // A company to add a super admin to, or 'new' for a new company.
  const [adding, setAdding] = useState<CompanyRow | 'new' | null>(null)
  const [notice, setNotice] = useState<NoticeContent | null>(null)

  function body() {
    if (!data) return <LoadState failure={failure} onRetry={reload} />
    if (adding) {
      const company = adding === 'new' ? null : adding
      return (
        <CompanyForm
          company={company}
          position={data.positions.find((p) => p.company_id === company?.id)}
          onCancel={() => setAdding(null)}
          onSaved={async (text) => {
            await reload()
            setNotice({ tone: 'success', text })
            setAdding(null)
          }}
        />
      )
    }
    return (
      <>
        <div className="panel-head">
          <p>Each company is separate. Its super admins control their own people and settings, which you can’t see here.</p>
          <button type="button" className="pill-button" onClick={() => setAdding('new')}>
            Add company
          </button>
        </div>
        <Notice notice={notice} />
        {data.companies.length === 0 && <p className="panel-empty">No companies yet.</p>}
        <ul className="rows">
          {data.companies.map((company) => (
            <li key={company.id}>
              <div className="row-main">
                <strong>{company.name}</strong>
                <span>
                  {company.configured_at ? [company.industry, company.line_of_business].filter(Boolean).join(', ') : 'Not set up yet'}
                  {company.is_test && ' (test)'}
                </span>
              </div>
              <div className="row-main">
                {data.members
                  .filter((m) => m.company_id === company.id)
                  .map((m) => (
                    <div key={m.id}>
                      {m.full_name}{' '}
                      <span>
                        {m.email}
                        {!m.active ? ', access removed' : m.user_id ? '' : ', not joined yet'}
                      </span>
                    </div>
                  ))}
              </div>
              <div className="row-actions">
                <button
                  type="button"
                  className="text-button"
                  aria-label={`Add a super admin to ${company.name}`}
                  onClick={() => setAdding(company)}
                >
                  Add super admin
                </button>
              </div>
            </li>
          ))}
        </ul>
      </>
    )
  }

  return (
    <div className="panel">
      <h1>Companies</h1>
      {body()}
    </div>
  )
}

type Errors = { name?: string; admin?: string; email?: string }
type FormProps = {
  company: CompanyRow | null
  position: Position | undefined
  onCancel: () => void
  onSaved: (message: string) => Promise<void>
}

function CompanyForm({ company, position, onCancel, onSaved }: FormProps) {
  const [name, setName] = useState('')
  const [test, setTest] = useState(false)
  const [admin, setAdmin] = useState('')
  const [email, setEmail] = useState('')
  const [errors, setErrors] = useState<Errors>({})
  const [notice, setNotice] = useState<NoticeContent | null>(null)
  const [busy, setBusy] = useState(false)

  async function handleSubmit(event: FormEvent) {
    event.preventDefault()
    if (busy) return
    const address = email.trim().toLowerCase()
    const found: Errors = {
      name: company || name.trim() ? undefined : 'Enter the company’s name.',
      admin: admin.trim() ? undefined : 'Enter their name.',
      email: emailProblem(address, 'Enter their email.'),
    }
    setErrors(found)
    setNotice(null)
    if (Object.values(found).some(Boolean)) return

    setBusy(true)
    const failure = company
      ? await addMember(company.id, { email: address, full_name: admin.trim(), position_id: position!.id, manager_id: null })
      : await createCompany(name.trim(), admin.trim(), address, test)
    if (failure) setNotice({ tone: 'error', text: failure.message })
    else await onSaved(`${admin.trim()} can now register with ${address} to run ${company?.name ?? name.trim()}.`)
    setBusy(false)
  }

  return (
    <form className="panel-form" onSubmit={handleSubmit} noValidate>
      <h2>{company ? `Add a super admin to ${company.name}` : 'Add a company'}</h2>
      <Notice notice={notice} />
      {!company && (
        <TextField
          label="Company name"
          maxLength={100}
          autoComplete="off"
          value={name}
          error={errors.name}
          onChange={(e) => setName(e.target.value)}
        />
      )}
      <TextField
        label="Super admin’s name"
        maxLength={100}
        autoComplete="off"
        value={admin}
        error={errors.admin}
        onChange={(e) => setAdmin(e.target.value)}
      />
      <TextField
        label="Email they’ll sign in with"
        type="email"
        autoComplete="off"
        value={email}
        error={errors.email}
        onChange={(e) => setEmail(e.target.value)}
      />
      {!company && (
        <label className="check">
          <input type="checkbox" checked={test} onChange={(e) => setTest(e.target.checked)} />
          Test company: can be cleared and set up again
        </label>
      )}
      <button type="submit" className="pill-button" data-busy={busy ? '' : undefined}>
        {busy ? 'Saving…' : company ? 'Add super admin' : 'Add company'}
      </button>
      <div>
        <button type="button" className="text-button" onClick={onCancel}>
          Cancel
        </button>
      </div>
    </form>
  )
}
