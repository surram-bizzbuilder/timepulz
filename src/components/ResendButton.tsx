import { useEffect, useState } from 'react'

const WAIT_SECONDS = 60

/** Sends another code, at most once a minute (the server enforces the same wait). */
export function ResendButton({ onResend }: { onResend: () => void }) {
  const [wait, setWait] = useState(WAIT_SECONDS)

  useEffect(() => {
    if (wait === 0) return
    const timer = setTimeout(() => setWait(wait - 1), 1000)
    return () => clearTimeout(timer)
  }, [wait])

  if (wait > 0) return <span className="resend-wait">New code in {wait}s</span>
  return (
    <button
      type="button"
      className="text-button"
      onClick={() => {
        setWait(WAIT_SECONDS)
        onResend()
      }}
    >
      Send a new code
    </button>
  )
}
