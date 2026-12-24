import { useEffect, useLayoutEffect, useRef, useState, type RefObject } from 'react'

const KEY = 'timepulz.welcomed'
/** One tile's fade-in, and how much later each column and row starts. */
const ENTER = 800
const ENTER_COLUMN = 160
const ENTER_ROW = 80
/** From landing until the tiles hop: about a second to fade in, then a short rest. */
const PAUSE = 1400

/** How long the shift stays beside the tiles before it moves below them, once it has appeared. */
const READ = 1100
const PANEL_DELAY = 1500
const PANEL_TIME = 900

/** Tiles alone in the centre, the shift beside them, or the shift along the bottom. */
export type Arrangement = 'centred' | 'side' | 'below'

type Before = { tiles: DOMRect[]; glass?: DOMRect }

const move = (x: number, y: number) => `translate(${x}px, ${y}px)`

/**
 * The landing page's animation. Tiles fade in from left to right, rest in the centre, give a small
 * hop, then slide aside for the shift. With `settle` set to `below`, the shift then slides down and stretches along the
 * bottom while the tiles come back to the centre. It plays once per sign-in; after that the page
 * opens already settled.
 *
 * The browser lays out each arrangement itself. This only measures where things were and plays
 * the difference, so it works for any number of tiles and any screen size.
 */
export function useWelcome(
  root: RefObject<HTMLElement | null>,
  signIn: string,
  ready: boolean,
  settle: 'side' | 'below',
): Arrangement {
  const [arrangement, setArrangement] = useState<Arrangement>(() =>
    localStorage.getItem(KEY) !== signIn && !matchMedia('(prefers-reduced-motion: reduce)').matches ? 'centred' : settle,
  )
  const [rested, setRested] = useState(false)
  const before = useRef<Before | null>(null)

  const find = (selector: string) => [...(root.current?.querySelectorAll<HTMLElement>(selector) ?? [])]

  function moveTo(next: Arrangement) {
    before.current = {
      tiles: find('.tiles > li').map((tile) => tile.getBoundingClientRect()),
      glass: find('.shift-glass')[0]?.getBoundingClientRect(),
    }
    setArrangement(next)
  }

  // Before the first paint, so the tiles are never seen in place and then hidden.
  useLayoutEffect(() => {
    if (arrangement !== 'centred') return
    const tiles = find('.tiles > li')
    const spots = tiles.map((tile) => tile.getBoundingClientRect())
    const order = (side: 'left' | 'top') => {
      const lines = [...new Set(spots.map((spot) => Math.round(spot[side])))].sort((a, b) => a - b)
      return spots.map((spot) => lines.indexOf(Math.round(spot[side])))
    }
    const columns = order('left')
    const rows = order('top')
    const entrances = tiles.map((tile, i) =>
      tile.animate(
        [
          { opacity: 0, transform: 'translateX(-2.5rem)' },
          { opacity: 1, transform: 'none' },
        ],
        {
          duration: ENTER,
          delay: columns[i] * ENTER_COLUMN + rows[i] * ENTER_ROW,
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
    moveTo('side')
    // `moveTo` only reads the page, so it isn't a dependency here or below.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [arrangement, rested, ready, signIn])

  useEffect(() => {
    if (arrangement !== 'side' || settle !== 'below') return
    let fade: Animation | undefined
    const timer = setTimeout(
      () => {
        // The words step out while their glass changes shape, so they never re-wrap in view.
        fade = find('.shift-text')[0]?.animate({ opacity: 0 }, { duration: 220, easing: 'ease-out', fill: 'forwards' })
        if (fade) fade.onfinish = () => moveTo('below')
      },
      PANEL_DELAY + PANEL_TIME + READ,
    )
    return () => {
      clearTimeout(timer)
      fade?.cancel()
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [arrangement, settle])

  useLayoutEffect(() => {
    const from = before.current
    before.current = null
    if (!from) return
    const tiles = find('.tiles > li')
    // Columns move together.
    const columns = [...new Set(from.tiles.map((rect) => Math.round(rect.left)))].sort((a, b) => a - b)
    const columnOf = (i: number) => columns.indexOf(Math.round(from.tiles[i].left))
    const offset = (i: number) => {
      const now = tiles[i].getBoundingClientRect()
      const then = from.tiles[i]
      return { x: then.left + then.width / 2 - (now.left + now.width / 2), y: then.top - now.top }
    }

    if (arrangement === 'side') {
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
      return
    }

    const glass = find('.shift-glass')[0]
    if (glass && from.glass) {
      const now = glass.getBoundingClientRect()
      const then = from.glass
      const x = then.left - now.left
      const size = (rect: DOMRect) => ({ width: `${rect.width}px`, height: `${rect.height}px` })
      glass.animate(
        [
          { transform: move(x, then.top - now.top), ...size(then), easing: 'cubic-bezier(0.65, 0, 0.35, 1)' },
          // Down first, then across, so it never passes over the tiles.
          { transform: move(x, 0), width: `${then.width}px`, height: `${now.height}px`, offset: 0.5, easing: 'cubic-bezier(0.65, 0, 0.35, 1)' },
          { transform: move(0, 0), ...size(now) },
        ],
        { duration: 1300 },
      )
    }
    find('.shift-text')[0]?.animate({ opacity: [0, 1] }, { duration: 500, delay: 1150, easing: 'ease-out', fill: 'backwards' })
    tiles.forEach((tile, i) => {
      const { x, y } = offset(i)
      tile.animate(
        [
          { transform: move(x, y), easing: 'cubic-bezier(0.65, 0, 0.35, 1)' },
          { transform: move(-x * 0.03, 0), offset: 0.55, easing: 'ease-in-out' },
          { transform: move(0, 0), offset: 0.67, easing: 'cubic-bezier(0.33, 1, 0.68, 1)' },
          { transform: move(0, -10), offset: 0.81, easing: 'cubic-bezier(0.32, 0, 0.67, 0)' },
          { transform: move(0, 0) },
        ],
        // The right-hand column leads on the way back, once the glass is out of its way.
        { duration: 1500, delay: 450 + (columns.length - 1 - columnOf(i)) * 60, fill: 'backwards' },
      )
    })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [arrangement])

  return arrangement
}
