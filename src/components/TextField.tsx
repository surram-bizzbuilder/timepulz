import { WarningCircleIcon } from '@phosphor-icons/react'
import { useId, type ComponentProps, type ReactNode } from 'react'
import './TextField.css'

type Props = ComponentProps<'input'> & {
  label: string
  error?: string
  /** A control shown inside the field, on the right. */
  action?: ReactNode
}

export function TextField({ label, error, action, ...input }: Props) {
  const id = useId()
  const errorId = `${id}-error`

  return (
    <div className="field" data-invalid={error ? '' : undefined}>
      <label htmlFor={id}>{label}</label>
      <div className="field-box">
        <input
          {...input}
          id={id}
          aria-invalid={error ? true : undefined}
          aria-describedby={error ? errorId : undefined}
        />
        {action}
      </div>
      {error && (
        <p className="field-error" id={errorId}>
          <WarningCircleIcon weight="fill" aria-hidden="true" />
          {error}
        </p>
      )}
    </div>
  )
}
