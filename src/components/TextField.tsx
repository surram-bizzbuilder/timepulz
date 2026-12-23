import { WarningCircleIcon } from '@phosphor-icons/react'
import { useId, type ComponentProps, type ReactNode } from 'react'
import './TextField.css'

type Props = ComponentProps<'input'> & {
  label: string
  error?: string
  hint?: string
  /** A control shown inside the field, on the right. */
  action?: ReactNode
}

export function TextField({ label, error, hint, action, ...input }: Props) {
  const id = useId()
  const noteId = `${id}-note`

  return (
    <div className="field" data-invalid={error ? '' : undefined}>
      <label htmlFor={id}>{label}</label>
      <div className="field-box">
        <input
          {...input}
          id={id}
          aria-invalid={error ? true : undefined}
          aria-describedby={error || hint ? noteId : undefined}
        />
        {action}
        {/* Draws the outline. The empty legend cuts the notch, so the glass shows through behind the label. */}
        <fieldset aria-hidden="true">
          <legend>{label}</legend>
        </fieldset>
      </div>
      {error ? (
        <p className="field-error" id={noteId}>
          <WarningCircleIcon weight="fill" aria-hidden="true" />
          {error}
        </p>
      ) : (
        hint && (
          <p className="field-hint" id={noteId}>
            {hint}
          </p>
        )
      )}
    </div>
  )
}
