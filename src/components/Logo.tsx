import './Logo.css'

/** The minute hand of a clock that turns into a pulse and leaves through the dial. */
export function Logo() {
  return (
    <span className="logo">
      <svg viewBox="0 0 36 34" aria-hidden="true" className="logo-mark">
        <path className="logo-dial" d="M28.3 10.6a13.5 13.5 0 1 0 0 12.8" />
        <path className="logo-pulse" d="M16 9v9.5l4-5 3.6 7 2.6-3.5H34" />
      </svg>
      <span>TimePulz</span>
    </span>
  )
}
