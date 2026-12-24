import { ArrowDownIcon, ArrowUpIcon, XIcon } from '@phosphor-icons/react'
import { SelectField } from './SelectField'

type Choice = { id: string; name: string }

/** An ordered list of approving positions. */
export function PathEditor({ path, choices, onChange }: {
  path: string[]
  choices: Choice[]
  onChange: (path: string[]) => void
}) {
  const unused = choices.filter((c) => !path.includes(c.id))

  function swap(a: number, b: number) {
    const next = [...path]
    ;[next[a], next[b]] = [next[b], next[a]]
    onChange(next)
  }

  return (
    <>
      {path.map((id, i) => (
        <div className="step-row" key={id}>
          <SelectField
            label={`Step ${i + 1}`}
            value={id}
            onChange={(e) => onChange(path.map((p, j) => (j === i ? e.target.value : p)))}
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
          <button type="button" className="icon-button" aria-label={`Remove step ${i + 1}`} onClick={() => onChange(path.filter((_, j) => j !== i))}>
            <XIcon weight="bold" />
          </button>
        </div>
      ))}
      {unused.length > 0 && path.length < 10 && (
        <div>
          <button type="button" className="text-button" onClick={() => onChange([...path, unused[0].id])}>
            Add a step
          </button>
        </div>
      )}
    </>
  )
}

/** The same list to read: "Team lead → Supervisor". */
export function PathText({ names, empty }: { names: string[]; empty: string }) {
  if (names.length === 0) return <>{empty}</>
  return (
    <ol className="path">
      {names.map((name) => (
        <li key={name}>{name}</li>
      ))}
    </ol>
  )
}
