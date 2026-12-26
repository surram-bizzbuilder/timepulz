import { useId, type ComponentProps } from 'react'
import './TextField.css'

/** A `TextField` for longer text. */
export function TextArea({ label, ...textarea }: ComponentProps<'textarea'> & { label: string }) {
  const id = useId()
  return (
    <div className="field">
      <label htmlFor={id}>{label}</label>
      <div className="field-box">
        <textarea {...textarea} id={id} />
        <fieldset aria-hidden="true">
          <legend>{label}</legend>
        </fieldset>
      </div>
    </div>
  )
}
