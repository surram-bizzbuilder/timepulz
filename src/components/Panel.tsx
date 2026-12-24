import type { ReactNode } from 'react'
import type { Failure } from '../lib/auth'
import { go } from '../lib/route'
import { Notice } from './Notice'
import './Panel.css'

/** The frame of a management page: its name, a way home, and optional tabs. */
export function Panel({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div className="panel">
      <button type="button" className="text-button" onClick={() => go('/')}>
        Back to home
      </button>
      <h1>{title}</h1>
      {children}
    </div>
  )
}

export function Tabs<T extends string>({ label, tabs, current, onChange }: {
  label: string
  tabs: Record<T, string>
  current: T
  onChange: (tab: T) => void
}) {
  return (
    <div className="tabs" role="group" aria-label={label}>
      {(Object.keys(tabs) as T[]).map((tab) => (
        <button key={tab} type="button" aria-pressed={tab === current} onClick={() => onChange(tab)}>
          {tabs[tab]}
        </button>
      ))}
    </div>
  )
}

/** Stands in while a screen's data loads or when it can't be loaded. */
export function LoadState({ failure, onRetry }: { failure: Failure | null; onRetry: () => void }) {
  if (!failure) return <p className="panel-empty">Loading…</p>
  return (
    <div className="panel-form">
      <Notice notice={{ tone: 'error', text: failure.message }} />
      <button type="button" className="text-button" onClick={onRetry}>
        Try again
      </button>
    </div>
  )
}
