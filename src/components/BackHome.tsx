import { ArrowLeftIcon } from '@phosphor-icons/react'
import { go } from '../lib/route'

export function BackHome() {
  return (
    <button type="button" className="text-button back-home" onClick={() => go('/')}>
      <ArrowLeftIcon weight="bold" aria-hidden="true" />
      Back to home
    </button>
  )
}
