import { ArrowDownIcon, ArrowUpIcon, XIcon } from '@phosphor-icons/react'
import { useState } from 'react'
import { BusinessFields } from '../components/BusinessFields'
import { Notice } from '../components/Notice'
import '../components/Panel.css'
import { SelectField } from '../components/SelectField'
import { TextField } from '../components/TextField'
import { accessNames, setUpCompany, type AccessLevel, type Company } from '../lib/company'
import { draftFor, newLevel, type DraftLevel } from '../lib/industries'

const countOf = (draft: DraftLevel[]) => draft.reduce((sum, level) => sum + level.positions.length, 0)

function hierarchyProblem(draft: DraftLevel[]) {
  const names = draft.flatMap((level) => level.positions.map((p) => p.name.trim().toLowerCase()))
  if (names.some((name) => !name)) return 'Give every position a name.'
  if (new Set(names).size < names.length) return 'Two positions have the same name. Rename one of them.'
  if (!draft.some((level) => level.access === 'super_admin')) return 'At least one level needs super admin access.'
  if (!draft.some((level) => level.access === 'user')) return 'At least one level needs user access, for regular employees.'
}

/** First-time setup: what the business is, and its general hierarchy. People are placed on the chart afterwards. */
export function SetupPage({ company, onDone }: { company: Company; onDone: () => Promise<void> }) {
  const [step, setStep] = useState<1 | 2>(1)
  const [name, setName] = useState(company.name)
  const [industry, setIndustry] = useState('')
  const [line, setLine] = useState('')
  const [draft, setDraft] = useState<DraftLevel[]>([])
  // The business the draft was made for, so going back and forth keeps the person's edits.
  const [draftedFor, setDraftedFor] = useState('')
  const [errors, setErrors] = useState<{ name?: string; industry?: string; line?: string }>({})
  const [problem, setProblem] = useState<string>()
  const [busy, setBusy] = useState(false)

  function toHierarchy() {
    const found = {
      name: name.trim() ? undefined : 'Enter your business name.',
      industry: industry.trim() ? undefined : 'Choose or enter your kind of business.',
      line: !industry.trim() || line.trim() ? undefined : 'Choose or enter your line of business.',
    }
    setErrors(found)
    if (found.name || found.industry || found.line) return
    if (draftedFor !== industry) {
      setDraft(draftFor(industry))
      setDraftedFor(industry)
    }
    setStep(2)
  }

  async function finish() {
    const found = hierarchyProblem(draft)
    setProblem(found)
    if (busy || found) return
    setBusy(true)
    const failure = await setUpCompany(name, industry, line, draft)
    if (failure) setProblem(failure.message)
    else await onDone()
    setBusy(false)
  }

  return (
    <div className="panel">
      <h1>Set up {name.trim() || 'your business'}</h1>
      <p className="panel-empty">Step {step} of 2</p>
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
            Continue
          </button>
        </form>
      )}
      {step === 2 && (
        <>
          <h2>What is your general hierarchy?</h2>
          <p className="panel-empty">
            List your levels from the top down. Positions that sit side by side, such as wait staff and bus staff, share a
            level. Next, you’ll place people on the chart.
          </p>
          <HierarchyEditor
            draft={draft}
            onChange={(next) => {
              setDraft(next)
              setProblem(undefined)
            }}
          />
          <Notice notice={problem ? { tone: 'error', text: problem } : null} />
          <div className="row-actions">
            <button type="button" className="pill-button" onClick={() => void finish()}>
              {busy ? 'Setting up…' : 'Create my chart'}
            </button>
            <button
              type="button"
              className="text-button"
              onClick={() => {
                setProblem(undefined)
                setStep(1)
              }}
            >
              Back
            </button>
          </div>
        </>
      )}
    </div>
  )
}

function HierarchyEditor({ draft, onChange }: { draft: DraftLevel[]; onChange: (draft: DraftLevel[]) => void }) {
  const edit = (id: string, fields: Partial<DraftLevel>) =>
    onChange(draft.map((level) => (level.id === id ? { ...level, ...fields } : level)))

  function move(from: number, to: number) {
    const next = [...draft]
    next.splice(to, 0, ...next.splice(from, 1))
    onChange(next)
  }

  return (
    <>
      <ol className="draft">
        {draft.map((level, i) => (
          <li key={level.id}>
            <div className="draft-names">
              {level.positions.map((position, n) => (
                <TextField
                  key={position.id}
                  label={n === 0 ? `Level ${i + 1}` : 'Side by side with it'}
                  maxLength={60}
                  autoComplete="off"
                  value={position.name}
                  onChange={(e) =>
                    edit(level.id, {
                      positions: level.positions.map((p) => (p.id === position.id ? { ...p, name: e.target.value } : p)),
                    })
                  }
                  action={
                    level.positions.length > 1 && (
                      <button
                        type="button"
                        className="field-action"
                        aria-label={`Remove ${position.name || 'position'}`}
                        onClick={() => edit(level.id, { positions: level.positions.filter((p) => p.id !== position.id) })}
                      >
                        <XIcon weight="bold" />
                      </button>
                    )
                  }
                />
              ))}
              {countOf(draft) < 30 && (
                <button
                  type="button"
                  className="text-button"
                  onClick={() => edit(level.id, { positions: [...level.positions, { id: crypto.randomUUID(), name: '' }] })}
                >
                  Add a position beside {level.positions[0].name || 'it'}
                </button>
              )}
            </div>
            <SelectField
              label="Access"
              value={level.access}
              onChange={(e) => edit(level.id, { access: e.target.value as AccessLevel })}
            >
              {(Object.keys(accessNames) as AccessLevel[]).map((access) => (
                <option key={access} value={access}>
                  {accessNames[access]}
                </option>
              ))}
            </SelectField>
            <div className="draft-actions">
              <button type="button" className="icon-button" aria-label={`Move level ${i + 1} up`} disabled={i === 0} onClick={() => move(i, i - 1)}>
                <ArrowUpIcon weight="bold" />
              </button>
              <button type="button" className="icon-button" aria-label={`Move level ${i + 1} down`} disabled={i === draft.length - 1} onClick={() => move(i, i + 1)}>
                <ArrowDownIcon weight="bold" />
              </button>
              <button type="button" className="icon-button" aria-label={`Remove level ${i + 1}`} disabled={draft.length <= 2} onClick={() => onChange(draft.filter((l) => l.id !== level.id))}>
                <XIcon weight="bold" />
              </button>
            </div>
          </li>
        ))}
      </ol>
      {countOf(draft) < 30 && (
        <button type="button" className="text-button" onClick={() => onChange([...draft, newLevel('user')])}>
          Add a level below
        </button>
      )}
    </>
  )
}
