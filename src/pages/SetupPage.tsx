import { ArrowDownIcon, ArrowUpIcon, XIcon } from '@phosphor-icons/react'
import { useState } from 'react'
import { BusinessFields } from '../components/BusinessFields'
import { Notice } from '../components/Notice'
import { PathEditor, PathText } from '../components/PathEditor'
import '../components/Panel.css'
import { SelectField } from '../components/SelectField'
import { TextField } from '../components/TextField'
import { accessNames, setUpCompany, type AccessLevel, type Company } from '../lib/company'
import { draftFor, withDefaultApprovers, type DraftPosition } from '../lib/industries'

function hierarchyProblem(draft: DraftPosition[]) {
  const names = draft.map((p) => p.name.trim().toLowerCase())
  if (names.some((name) => !name)) return 'Give every position a name.'
  if (new Set(names).size < names.length) return 'Two positions have the same name. Rename one of them.'
  if (!draft.some((p) => p.access === 'super_admin')) return 'At least one position needs super admin access.'
  if (!draft.some((p) => p.access === 'user')) return 'At least one position needs user access, for regular employees.'
}

/** First-time setup: what the business is, who works there, and who approves. */
export function SetupPage({ company, onDone }: { company: Company; onDone: () => Promise<void> }) {
  const [step, setStep] = useState<1 | 2 | 3>(1)
  const [industry, setIndustry] = useState('')
  const [line, setLine] = useState('')
  const [draft, setDraft] = useState<DraftPosition[]>([])
  // The business the draft was made for, so going back and forth keeps the person's edits.
  const [draftedFor, setDraftedFor] = useState('')
  const [errors, setErrors] = useState<{ industry?: string; line?: string }>({})
  const [problem, setProblem] = useState<string>()
  const [busy, setBusy] = useState(false)

  function toHierarchy() {
    const found = {
      industry: industry.trim() ? undefined : 'Choose or enter your kind of business.',
      line: !industry.trim() || line.trim() ? undefined : 'Choose or enter your line of business.',
    }
    setErrors(found)
    if (found.industry || found.line) return
    if (draftedFor !== industry) {
      setDraft(draftFor(industry))
      setDraftedFor(industry)
    }
    setStep(2)
  }

  function toApprovals() {
    const found = hierarchyProblem(draft)
    setProblem(found)
    if (!found) setStep(3)
  }

  async function finish() {
    if (busy) return
    setBusy(true)
    const failure = await setUpCompany(industry, line, draft)
    if (failure) setProblem(failure.message)
    else await onDone()
    setBusy(false)
  }

  return (
    <div className="panel">
      <h1>Set up {company.name}</h1>
      <p className="panel-empty">Step {step} of 3</p>
      {step === 1 && (
        <form
          className="panel-form"
          noValidate
          onSubmit={(e) => {
            e.preventDefault()
            toHierarchy()
          }}
        >
          <h2>What does your company do?</h2>
          <p className="panel-empty">We’ll suggest a hierarchy to start from. You can change all of it.</p>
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
            Continue
          </button>
        </form>
      )}
      {step === 2 && (
        <>
          <h2>Who works there?</h2>
          <p className="panel-empty">
            List positions from the top down. Users record their time, admins also manage them and approve, and super
            admins control everything.
          </p>
          <HierarchyEditor
            draft={draft}
            // Approvers follow the hierarchy until the person reaches the approvals step.
            onChange={(next) => {
              setDraft(withDefaultApprovers(next))
              setProblem(undefined)
            }}
          />
          <Notice notice={problem ? { tone: 'error', text: problem } : null} />
          <StepButtons next="Continue" onNext={toApprovals} onBack={() => setStep(1)} />
        </>
      )}
      {step === 3 && (
        <>
          <h2>Who approves?</h2>
          <p className="panel-empty">
            These steps start out the same for timesheets, time off and schedule changes. You can set them apart later in
            Approvals.
          </p>
          <DraftApprovals draft={draft} onChange={setDraft} />
          <Notice notice={problem ? { tone: 'error', text: problem } : null} />
          <StepButtons
            next={busy ? 'Setting up…' : 'Finish setup'}
            onNext={() => void finish()}
            onBack={() => {
              setProblem(undefined)
              setStep(2)
            }}
          />
        </>
      )}
    </div>
  )
}

function StepButtons({ next, onNext, onBack }: { next: string; onNext: () => void; onBack: () => void }) {
  return (
    <div className="row-actions">
      <button type="button" className="pill-button" onClick={onNext}>
        {next}
      </button>
      <button type="button" className="text-button" onClick={onBack}>
        Back
      </button>
    </div>
  )
}

function HierarchyEditor({ draft, onChange }: { draft: DraftPosition[]; onChange: (draft: DraftPosition[]) => void }) {
  const edit = (id: string, fields: Partial<DraftPosition>) =>
    onChange(draft.map((p) => (p.id === id ? { ...p, ...fields } : p)))

  function move(from: number, to: number) {
    const next = [...draft]
    next.splice(to, 0, ...next.splice(from, 1))
    onChange(next)
  }

  return (
    <>
      <ol className="draft">
        {draft.map((position, i) => (
          <li key={position.id}>
            <TextField
              label="Position"
              maxLength={60}
              autoComplete="off"
              value={position.name}
              onChange={(e) => edit(position.id, { name: e.target.value })}
            />
            <SelectField
              label="Access"
              value={position.access}
              onChange={(e) => edit(position.id, { access: e.target.value as AccessLevel })}
            >
              {(Object.keys(accessNames) as AccessLevel[]).map((level) => (
                <option key={level} value={level}>
                  {accessNames[level]}
                </option>
              ))}
            </SelectField>
            <div className="draft-actions">
              <button type="button" className="icon-button" aria-label={`Move ${position.name} up`} disabled={i === 0} onClick={() => move(i, i - 1)}>
                <ArrowUpIcon weight="bold" />
              </button>
              <button type="button" className="icon-button" aria-label={`Move ${position.name} down`} disabled={i === draft.length - 1} onClick={() => move(i, i + 1)}>
                <ArrowDownIcon weight="bold" />
              </button>
              <button type="button" className="icon-button" aria-label={`Remove ${position.name}`} disabled={draft.length <= 2} onClick={() => onChange(draft.filter((p) => p.id !== position.id))}>
                <XIcon weight="bold" />
              </button>
            </div>
          </li>
        ))}
      </ol>
      {draft.length < 30 && (
        <button
          type="button"
          className="text-button"
          onClick={() => onChange([...draft, { id: crypto.randomUUID(), name: '', access: 'user', approvers: [] }])}
        >
          Add a position
        </button>
      )}
    </>
  )
}

function DraftApprovals({ draft, onChange }: { draft: DraftPosition[]; onChange: (draft: DraftPosition[]) => void }) {
  const [openId, setOpenId] = useState<string | null>(null)
  const nameOf = (id: string) => draft.find((p) => p.id === id)?.name ?? ''

  return (
    <ul className="rows">
      {/* Regular employees first: theirs are the requests that matter most. */}
      {[...draft].reverse().map((position) => (
        <li key={position.id}>
          <div className="row-main">
            <strong>{position.name}</strong>
          </div>
          <div className="row-main">
            {openId === position.id ? (
              <div className="panel-form">
                <PathEditor
                  path={position.approvers}
                  choices={draft.filter((p) => p.access !== 'user' && p.id !== position.id)}
                  onChange={(approvers) => onChange(draft.map((p) => (p.id === position.id ? { ...p, approvers } : p)))}
                />
              </div>
            ) : (
              <PathText
                names={position.approvers.map(nameOf)}
                empty={position.access === 'super_admin' ? 'Approved automatically' : 'Any super admin'}
              />
            )}
          </div>
          <div className="row-actions">
            <button
              type="button"
              className="text-button"
              aria-label={openId === position.id ? `Done with ${position.name}` : `Change steps for ${position.name}`}
              onClick={() => setOpenId(openId === position.id ? null : position.id)}
            >
              {openId === position.id ? 'Done' : 'Change'}
            </button>
          </div>
        </li>
      ))}
    </ul>
  )
}
