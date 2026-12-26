import { useEffect, useLayoutEffect, useRef, useState, type RefObject } from 'react'

const KEY = 'timepulz.welcomed'
/** One tile's fade-in, how much later the far right starts than the far left, and each row's delay. */
const ENTER = 800
const ENTER_ACROSS = 320
const ENTER_ROW = 80
/** From landing until the tiles hop: about a second to fade in, then a short rest. */
const PAUSE = 1400

const PANEL_DELAY = 1500
const PANEL_TIME = 900

/** Tiles alone in the centre, or with the shift beside them. */
export type Arrangement = 'centred' | 'side'

const move = (x: number, y: number) => `translate(${x}px, ${y}px)`

/**
 * The landing page's animation. Tiles fade in from left to right, rest in the centre, give a small
 * hop, then slide aside for the shift. It plays once per sign-in; after that the page opens
 * already settled.
 *
 * The browser lays out each arrangement itself. This only measures where things were and plays
 * the difference, so it works for any number of tiles and any screen size.
 */
export function useWelcome(
  root: RefObject<HTMLElement | null>,
  signIn: string,
  ready: boolean,
): Arrangement {
  const [arrangement, setArrangement] = useState<Arrangement>(() =>
    localStorage.getItem(KEY) !== signIn && !matchMedia('(prefers-reduced-motion: reduce)').matches ? 'centred' : 'side',
  )
  const [rested, setRested] = useState(false)
  const before = useRef<DOMRect[] | null>(null)

  const find = (selector: string) => [...(root.current?.querySelectorAll<HTMLElement>(selector) ?? [])]

  // Before the first paint, so the tiles are never seen in place and then hidden.
  useLayoutEffect(() => {
    if (arrangement !== 'centred') return
    const tiles = find('.tiles > li')
    const spots = tiles.map((tile) => tile.getBoundingClientRect())
    const left = Math.min(...spots.map((spot) => spot.left))
    const across = Math.max(1, ...spots.map((spot) => spot.left - left))
    const rows = [...new Set(spots.map((spot) => Math.round(spot.top)))].sort((a, b) => a - b)
    const entrances = tiles.map((tile, i) =>
      tile.animate(
        [
          { opacity: 0, transform: 'translateX(-2.5rem)' },
          { opacity: 1, transform: 'none' },
        ],
        {
          duration: ENTER,
          delay: ((spots[i].left - left) / across) * ENTER_ACROSS + rows.indexOf(Math.round(spots[i].top)) * ENTER_ROW,
          easing: 'cubic-bezier(0.22, 1, 0.36, 1)',
          fill: 'backwards',
        },
      ),
    )
    return () => entrances.forEach((entrance) => entrance.cancel())
    // Only on landing: the hop that follows has its own effect.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  useEffect(() => {
    const timer = setTimeout(() => setRested(true), PAUSE)
    return () => clearTimeout(timer)
  }, [])

  // Waits for the shift as well, so the panel never slides in empty.
  useEffect(() => {
    if (arrangement !== 'centred' || !rested || !ready) return
    localStorage.setItem(KEY, signIn)
    before.current = find('.tiles > li').map((tile) => tile.getBoundingClientRect())
    setArrangement('side')
    // `find` only reads the page, so it isn't a dependency here or below.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [arrangement, rested, ready, signIn])

  useLayoutEffect(() => {
    const from = before.current
    before.current = null
    if (!from) return
    const tiles = find('.tiles > li')
    // Columns move together.
    const columns = [...new Set(from.map((rect) => Math.round(rect.left)))].sort((a, b) => a - b)
    const columnOf = (i: number) => columns.indexOf(Math.round(from[i].left))
    const offset = (i: number) => {
      const now = tiles[i].getBoundingClientRect()
      const then = from[i]
      return { x: then.left + then.width / 2 - (now.left + now.width / 2), y: then.top - now.top }
    }

    tiles.forEach((tile, i) => {
      const { x, y } = offset(i)
      tile.animate(
        [
          { transform: move(x, y), easing: 'cubic-bezier(0.33, 1, 0.68, 1)' },
          { transform: move(x, y - 16), offset: 0.17, easing: 'cubic-bezier(0.32, 0, 0.67, 0)' },
          { transform: move(x, y), offset: 0.32, easing: 'cubic-bezier(0.33, 1, 0.68, 1)' },
          { transform: move(x, y - 5), offset: 0.4, easing: 'cubic-bezier(0.32, 0, 0.67, 0)' },
          { transform: move(x, y), offset: 0.47, easing: 'cubic-bezier(0.65, 0, 0.35, 1)' },
          // Slightly past its place, then back.
          { transform: move(-x * 0.03, -y * 0.03), offset: 0.88, easing: 'ease-in-out' },
          { transform: move(0, 0) },
        ],
        { duration: 1700, delay: columnOf(i) * 60, fill: 'backwards' },
      )
    })
    find('.shift')[0]?.animate(
      [
        { opacity: 0, transform: 'translateX(3.5rem)' },
        { opacity: 1, transform: 'none' },
      ],
      // Once the last column has cleared the space.
      { duration: PANEL_TIME, delay: PANEL_DELAY, easing: 'cubic-bezier(0.22, 1, 0.36, 1)', fill: 'backwards' },
    )
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [arrangement])

  return arrangement
}
