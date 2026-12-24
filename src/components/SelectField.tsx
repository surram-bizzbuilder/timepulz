import { CaretDownIcon, WarningCircleIcon } from '@phosphor-icons/react'
import { useId, type ComponentProps } from 'react'
import './TextField.css'

type Props = ComponentProps<'select'> & { label: string; error?: string; hint?: string }

export function SelectField({ label, error, hint, children, ...select }: Props) {
  const id = useId()
  return (
    <div className="field" data-invalid={error ? '' : undefined}>
      <label htmlFor={id}>{label}</label>
      <div className="field-box">
        <select
          {...select}
          id={id}
          aria-invalid={error ? true : undefined}
          aria-describedby={error || hint ? `${id}-note` : undefined}
        >
          {children}
        </select>
        <CaretDownIcon className="field-caret" weight="bold" aria-hidden="true" />
        <fieldset aria-hidden="true">
          <legend>{label}</legend>
        </fieldset>
      </div>
      {error ? (
        <p className="field-error" id={`${id}-note`}>
          <WarningCircleIcon weight="fill" aria-hidden="true" />
          {error}
        </p>
      ) : (
        hint && (
          <p className="field-hint" id={`${id}-note`}>
            {hint}
          </p>
        )
      )}
    </div>
  )
}
