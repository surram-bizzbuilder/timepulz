import { useId } from 'react'
import { EVERYONE } from '../lib/chart'

type Props = {
  legend: string
  /** Null follows the position's usual number. */
  value: number | null
  onChange: (value: number | null) => void
  /** The position's usual number, when choosing for one person. */
  usual?: number
  /** Everyone who could approve, nearest first. */
  above: { id: string; name: string; detail?: string }[]
  sender: string
  hint?: string
}

const countName = (count: number) => (count === EVERYONE ? 'All' : String(count))

/** Chooses how many people above must approve, and shows who that is. */
export function ApprovalCount({ legend, value, onChange, usual, above, sender, hint }: Props) {
  const name = useId()
  const count = value ?? usual ?? 1
  const choices = [...(usual === undefined ? [] : [null]), 1, 2, 3, EVERYONE]
  return (
    <fieldset className="approval-count">
      <legend>{legend}</legend>
      <div className="segments">
        {choices.map((choice) => (
          <label key={choice}>
            <input type="radio" name={name} checked={choice === value} onChange={() => onChange(choice)} />
            <span>{choice === null ? `Usual (${countName(usual!).toLowerCase()})` : countName(choice)}</span>
          </label>
        ))}
      </div>
      {/* The top of the company is at the top, as on the chart. */}
      <ul className="ladder" aria-live="polite">
        {above
          .map((step, i) => (
            <li key={step.id} data-included={i < count ? '' : undefined}>
              <strong>
                {step.name}
                {step.detail && <small>{step.detail}</small>}
              </strong>
              <span>{i >= count ? 'Not needed' : i === 0 ? 'Approves first' : 'Approves next'}</span>
            </li>
          ))
          .reverse()}
        <li>
          <strong>{sender}</strong>
          <span>Sends the request</span>
        </li>
      </ul>
      {hint && <p className="dialog-note">{hint}</p>}
    </fieldset>
  )
}
