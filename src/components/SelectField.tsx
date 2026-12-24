import { CaretDownIcon } from '@phosphor-icons/react'
import { useId, type ComponentProps } from 'react'
import './TextField.css'

type Props = ComponentProps<'select'> & { label: string; hint?: string }

export function SelectField({ label, hint, children, ...select }: Props) {
  const id = useId()
  return (
    <div className="field">
      <label htmlFor={id}>{label}</label>
      <div className="field-box">
        <select {...select} id={id} aria-describedby={hint ? `${id}-note` : undefined}>
          {children}
        </select>
        <CaretDownIcon className="field-caret" weight="bold" aria-hidden="true" />
        <fieldset aria-hidden="true">
          <legend>{label}</legend>
        </fieldset>
      </div>
      {hint && (
        <p className="field-hint" id={`${id}-note`}>
          {hint}
        </p>
      )}
    </div>
  )
}
