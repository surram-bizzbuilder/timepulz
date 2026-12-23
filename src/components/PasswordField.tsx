import { EyeIcon, EyeSlashIcon } from '@phosphor-icons/react'
import { useState, type ComponentProps } from 'react'
import { TextField } from './TextField'

export function PasswordField(props: Omit<ComponentProps<typeof TextField>, 'type' | 'action'>) {
  const [shown, setShown] = useState(false)
  return (
    <TextField
      {...props}
      type={shown ? 'text' : 'password'}
      name="password"
      autoCapitalize="none"
      spellCheck={false}
      action={
        <button
          type="button"
          className="field-action"
          aria-label={shown ? 'Hide password' : 'Show password'}
          onClick={() => setShown(!shown)}
        >
          {shown ? <EyeSlashIcon weight="fill" /> : <EyeIcon weight="fill" />}
        </button>
      }
    />
  )
}
