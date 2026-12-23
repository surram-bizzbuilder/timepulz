import type { ComponentProps } from 'react'
import { CODE_LENGTH } from '../lib/auth'
import { TextField } from './TextField'

type Props = Omit<ComponentProps<typeof TextField>, 'label' | 'onChange'> & { onCode: (code: string) => void }

export function CodeField({ onCode, ...props }: Props) {
  return (
    <TextField
      {...props}
      label={`${CODE_LENGTH}-digit code`}
      className="code-input"
      name="code"
      inputMode="numeric"
      autoComplete="one-time-code"
      onChange={(e) => onCode(e.target.value.replace(/\D/g, '').slice(0, CODE_LENGTH))}
    />
  )
}
