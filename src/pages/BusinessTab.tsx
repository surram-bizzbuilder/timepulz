import { useState, type FormEvent } from 'react'
import { BusinessFields } from '../components/BusinessFields'
import { Notice, type NoticeContent } from '../components/Notice'
import { TextField } from '../components/TextField'
import { clearCompany, setBusiness, type Company } from '../lib/company'

export function BusinessTab({ company, onChange }: { company: Company; onChange: () => Promise<void> }) {
  const [name, setName] = useState(company.name)
  const [industry, setIndustry] = useState(company.industry ?? '')
  const [line, setLine] = useState(company.line_of_business ?? '')
  const [errors, setErrors] = useState<{ name?: string; industry?: string; line?: string }>({})
  const [notice, setNotice] = useState<NoticeContent | null>(null)
  const [busy, setBusy] = useState(false)

  async function handleSubmit(event: FormEvent) {
    event.preventDefault()
    if (busy) return
    const found = {
      name: name.trim() ? undefined : 'Enter your business name.',
      industry: industry.trim() ? undefined : 'Choose or enter your kind of business.',
      line: !industry.trim() || line.trim() ? undefined : 'Choose or enter your line of business.',
    }
    setErrors(found)
    setNotice(null)
    if (found.name || found.industry || found.line) return
    setBusy(true)
    const failure = await setBusiness(name, industry, line)
    if (!failure) await onChange()
    setBusy(false)
    setNotice(failure ? { tone: 'error', text: failure.message } : { tone: 'success', text: 'Business details are saved.' })
  }

  return (
    <>
      <form className="panel-form" onSubmit={handleSubmit} noValidate>
        <p className="panel-empty">
          Changing this doesn’t touch your hierarchy. Edit levels in Positions, and place people in Approvals.
        </p>
        <Notice notice={notice} />
        <TextField
          label="Business name"
          maxLength={100}
          autoComplete="organization"
          value={name}
          error={errors.name}
          onChange={(e) => {
            setName(e.target.value)
            setErrors({ ...errors, name: undefined })
          }}
        />
        <BusinessFields
          industry={industry}
          line={line}
          errors={errors}
          onChange={(nextIndustry, nextLine) => {
            setIndustry(nextIndustry)
            setLine(nextLine)
            setErrors({})
          }}
        />
        <button type="submit" className="pill-button">
          {busy ? 'Saving…' : 'Save business details'}
        </button>
      </form>
      {company.is_test && <ClearCompany company={company} onChange={onChange} />}
    </>
  )
}

function ClearCompany({ company, onChange }: { company: Company; onChange: () => Promise<void> }) {
  const [open, setOpen] = useState(false)
  const [name, setName] = useState('')
  const [error, setError] = useState<string>()
  const [busy, setBusy] = useState(false)

  async function handleSubmit(event: FormEvent) {
    event.preventDefault()
    if (busy) return
    setBusy(true)
    const failure = await clearCompany(name)
    // On success the company is no longer set up, so the setup page takes over.
    if (failure) setError(failure.message)
    else await onChange()
    setBusy(false)
  }

  return (
    <form className="panel-form clear" onSubmit={handleSubmit} noValidate>
      <h2>Clear all and start from scratch</h2>
      <p className="panel-empty">
        For testing only. This deletes every position, approval setting and request in {company.name}, and can’t be undone.
        People stay, and move to matching positions once you’ve set up the new business.
      </p>
      {open ? (
        <>
          <TextField
            label={`Type ${company.name} to confirm`}
            autoComplete="off"
            value={name}
            error={error}
            onChange={(e) => {
              setName(e.target.value)
              setError(undefined)
            }}
          />
          <div className="row-actions">
            <button type="submit" className="pill-button">
              {busy ? 'Clearing…' : 'Clear all'}
            </button>
            <button type="button" className="text-button" onClick={() => setOpen(false)}>
              Cancel
            </button>
          </div>
        </>
      ) : (
        <div>
          <button type="button" className="text-button" onClick={() => setOpen(true)}>
            Clear all…
          </button>
        </div>
      )}
    </form>
  )
}
