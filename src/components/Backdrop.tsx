import './Backdrop.css'

/** Pulsing circles for sign-in, and the same circles at rest for once someone is inside. */
function Rings() {
  return (
    <>
      <div className="rings rings-moving">
        <span className="ring" />
        <span className="ring" />
        <span className="ring" />
        <span className="wave" />
        <span className="wave" />
        <span className="wave" />
      </div>
      <div className="rings rings-still">
        <span className="ring" />
        <span className="ring" />
        <span className="ring" />
      </div>
    </>
  )
}

/**
 * The gradient, circles and frosted glass behind every page. The circles pulse on sign-in
 * pages only; signing in fades them over to a still copy, so nothing jumps.
 *
 * The circles are drawn twice, crisp and already frosted, and one fades into the other.
 * Blurring them live (`backdrop-filter`) had to be redone every frame and made them twitch.
 */
export function Backdrop({ scene }: { scene: 'auth' | 'home' | 'work' }) {
  return (
    <div className="backdrop" data-scene={scene} aria-hidden="true">
      <div className="rings-crisp">
        <Rings />
      </div>
      <div className="rings-frosted">
        <Rings />
      </div>
      <div className="tint tint-auth" />
      <div className="tint tint-home" />
      <div className="tint tint-work" />
    </div>
  )
}
