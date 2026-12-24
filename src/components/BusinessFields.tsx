import { useState } from 'react'
import { industries } from '../lib/industries'
import { SelectField } from './SelectField'
import { TextField } from './TextField'

const OTHER = 'other'

type Props = {
  industry: string
  line: string
  errors: { industry?: string; line?: string }
  onChange: (industry: string, line: string) => void
}

/** The kind and line of business: from the list, or typed in when it isn't there. */
export function BusinessFields({ industry, line, errors, onChange }: Props) {
  const known = industries.find((i) => i.name === industry)
  const [ownIndustry, setOwnIndustry] = useState(!known && industry !== '')
  const [ownLine, setOwnLine] = useState(line !== '' && !known?.lines.includes(line))

  return (
    <>
      <SelectField
        label="Kind of business"
        value={ownIndustry ? OTHER : industry}
        error={ownIndustry ? undefined : errors.industry}
        onChange={(e) => {
          const other = e.target.value === OTHER
          setOwnIndustry(other)
          setOwnLine(false)
          onChange(other ? '' : e.target.value, '')
        }}
      >
        <option value="" disabled>
          Choose one
        </option>
        {industries.map((i) => (
          <option key={i.name}>{i.name}</option>
        ))}
        <option value={OTHER}>Something else</option>
      </SelectField>
      {ownIndustry && (
        <TextField
          label="Your kind of business"
          maxLength={60}
          autoComplete="off"
          value={industry}
          error={errors.industry}
          onChange={(e) => onChange(e.target.value, line)}
        />
      )}
      {known && (
        <SelectField
          label="Line of business"
          value={ownLine ? OTHER : line}
          error={ownLine ? undefined : errors.line}
          onChange={(e) => {
            const other = e.target.value === OTHER
            setOwnLine(other)
            onChange(industry, other ? '' : e.target.value)
          }}
        >
          <option value="" disabled>
            Choose one
          </option>
          {known.lines.map((l) => (
            <option key={l}>{l}</option>
          ))}
          <option value={OTHER}>Something else</option>
        </SelectField>
      )}
      {(ownIndustry || (known && ownLine)) && (
        <TextField
          label="Your line of business"
          maxLength={60}
          autoComplete="off"
          value={line}
          error={errors.line}
          onChange={(e) => onChange(industry, e.target.value)}
        />
      )}
    </>
  )
}
