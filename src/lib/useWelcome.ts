import { useEffect, useLayoutEffect, useRef, useState, type RefObject } from 'react'

const KEY = 'timepulz.welcomed'
/** How long the tiles rest in the centre before they move. */
const PAUSE = 1000

/**
 * The landing page's one animation: tiles start in the centre, give a small hop, then slide aside
 * for the shift panel. It plays once per sign-in; after that the page opens already arranged.
 *
 * The browser lays out both arrangements itself. This only measures where each tile was and plays
 * the difference, so it works for any number of tiles and any screen size.
 */
export function useWelcome(root: RefObject<HTMLElement | null>, signIn: string, ready: boolean) {
  const [centred, setCentred] = useState(
    () => localStorage.getItem(KEY) !== signIn && !matchMedia('(prefers-reduced-motion: reduce)').matches,
  )
  const [rested, setRested] = useState(false)
  const before = useRef<DOMRect[] | null>(null)

  const parts = () => ({
    tiles: [...(root.current?.querySelectorAll<HTMLElement>('.tiles > li') ?? [])],
    panel: root.current?.querySelector<HTMLElement>('.shift'),
  })

  useEffect(() => {
    const timer = setTimeout(() => setRested(true), PAUSE)
    return () => clearTimeout(timer)
  }, [])

  // Waits for the shift as well, so the panel never slides in empty.
  useEffect(() => {
    if (!centred || !rested || !ready) return
    localStorage.setItem(KEY, signIn)
    before.current = parts().tiles.map((tile) => tile.getBoundingClientRect())
    setCentred(false)
    // `parts` only reads the page, so it isn't a dependency.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [centred, rested, ready, signIn])

  useLayoutEffect(() => {
    if (centred || !before.current) return
    const from = before.current
    before.current = null
    const { tiles, panel } = parts()
    // Columns move together, left first.
    const columns = [...new Set(from.map((rect) => Math.round(rect.left)))].sort((a, b) => a - b)

    tiles.forEach((tile, i) => {
      const now = tile.getBoundingClientRect()
      const x = from[i].left + from[i].width / 2 - (now.left + now.width / 2)
      const y = from[i].top - now.top
      const at = (dx: number, dy: number) => `translate(${dx}px, ${dy}px)`
      tile.animate(
        [
          { transform: at(x, y), easing: 'cubic-bezier(0.33, 1, 0.68, 1)' },
          { transform: at(x, y - 16), offset: 0.17, easing: 'cubic-bezier(0.32, 0, 0.67, 0)' },
          { transform: at(x, y), offset: 0.32, easing: 'cubic-bezier(0.33, 1, 0.68, 1)' },
          { transform: at(x, y - 5), offset: 0.4, easing: 'cubic-bezier(0.32, 0, 0.67, 0)' },
          { transform: at(x, y), offset: 0.47, easing: 'cubic-bezier(0.65, 0, 0.35, 1)' },
          // Slightly past its place, then back.
          { transform: at(-x * 0.03, -y * 0.03), offset: 0.88, easing: 'ease-in-out' },
          { transform: at(0, 0) },
        ],
        { duration: 1700, delay: columns.indexOf(Math.round(from[i].left)) * 60, fill: 'backwards' },
      )
    })
    panel?.animate(
      [
        { opacity: 0, transform: 'translateX(3.5rem)' },
        { opacity: 1, transform: 'none' },
      ],
      // Once the last column has cleared the space.
      { duration: 900, delay: 1500, easing: 'cubic-bezier(0.22, 1, 0.36, 1)', fill: 'backwards' },
    )
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [centred])

  return centred
}
