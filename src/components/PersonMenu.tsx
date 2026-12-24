import { ListIcon } from '@phosphor-icons/react'
import { useEffect, useRef, useState } from 'react'
import './PersonMenu.css'

function initials(name: string) {
  const words = name.split(/\s+/).filter(Boolean)
  const letters = [words[0], words.length > 1 ? words[words.length - 1] : undefined]
  return letters.map((word) => (word ? [...word][0] : '')).join('').toUpperCase()
}

/** The person's name, opening a small menu beneath it. */
export function PersonMenu({ name, onSignOut }: { name: string; onSignOut: () => void }) {
  const [open, setOpen] = useState(false)
  const root = useRef<HTMLDivElement>(null)
  const toggle = useRef<HTMLButtonElement>(null)

  useEffect(() => {
    if (!open) return
    const closeOutside = (event: Event) => {
      if (!root.current?.contains(event.target as Node)) setOpen(false)
    }
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return
      setOpen(false)
      toggle.current?.focus()
    }
    document.addEventListener('pointerdown', closeOutside)
    document.addEventListener('focusin', closeOutside)
    document.addEventListener('keydown', closeOnEscape)
    return () => {
      document.removeEventListener('pointerdown', closeOutside)
      document.removeEventListener('focusin', closeOutside)
      document.removeEventListener('keydown', closeOnEscape)
    }
  }, [open])

  return (
    <div className="person" ref={root}>
      <button
        ref={toggle}
        type="button"
        className="person-toggle"
        aria-expanded={open}
        aria-controls="person-menu"
        aria-label={`${name}, menu`}
        onClick={() => setOpen(!open)}
      >
        <span className="person-mark" aria-hidden="true">
          {initials(name)}
        </span>
        <span className="person-name">{name}</span>
        <ListIcon weight="bold" aria-hidden="true" />
      </button>
      {open && (
        <ul className="person-menu" id="person-menu">
          <li>
            <button type="button" onClick={onSignOut}>
              Sign out
            </button>
          </li>
        </ul>
      )}
    </div>
  )
}
