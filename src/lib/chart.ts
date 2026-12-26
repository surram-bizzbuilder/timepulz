import type { Member, Position } from './company'

export const CARD = { width: 200, height: 60 }
const GAP = 16
const PAD = 14
/** The column on the left that names each level, and the height each position's name needs there. */
const GUTTER = 200
const LABEL = 46
/** Space between levels: room for the lines, and for dropping someone in between. */
const BETWEEN = 60
/** More teammates than this wrap into a block instead of making one very long row. */
const ROW = 2

export type Level = { rank: number; positions: Position[] }
export type Card = { member: Member; x: number; y: number; level: number; boss: Member | null }
export type Lane = Level & { y: number; height: number }
export type Chart = {
  width: number
  height: number
  lanes: Lane[]
  cards: Card[]
  blocks: { x: number; y: number; width: number; height: number }[]
  lines: string[]
}

/** Positions grouped by level, from the top down. */
export function levelsOf(positions: Position[]): Level[] {
  const ranks = [...new Set(positions.map((p) => p.rank))].sort((a, b) => b - a)
  return ranks.map((rank) => ({ rank, positions: positions.filter((p) => p.rank === rank) }))
}

export const levelName = (level: Level) => level.positions.map((p) => p.name).join(' / ')

/** Everyone above a person, nearest first, skipping anyone without access. Starts at their manager. */
export function chainFrom(managerId: string | null, members: Member[]) {
  const chain: Member[] = []
  let next = members.find((m) => m.id === managerId)
  for (let i = 0; next && i < 20; i++) {
    if (next.active) chain.push(next)
    const above: string | null = next.manager_id
    next = members.find((m) => m.id === above)
  }
  return chain
}

/** The levels that could approve for a position, nearest first. */
export const levelsAbove = (position: Position, positions: Position[]) =>
  levelsOf(positions)
    .filter((l) => l.rank > position.rank && l.positions.some((p) => p.access !== 'user'))
    .reverse()

/** Who approves for someone in a position under a manager, matching how the database routes it. */
export function approversOf(position: Position | undefined, managerId: string | null, members: Member[], positions: Position[]) {
  const positionOf = (id: string | null | undefined) => positions.find((p) => p.id === id)
  const top = positionOf(position?.approves_up_to)?.rank ?? -Infinity
  return chainFrom(managerId, members)
    .filter((m) => positionOf(m.position_id)?.access !== 'user')
    .filter((m, i) => i === 0 || (positionOf(m.position_id)?.rank ?? 0) <= top)
}

type Unit = { width: number; center: number; place: (left: number) => number }

/** Works out where every person goes: a row per level, with each team centred under its manager. */
export function layoutChart(members: Member[], positions: Position[]): Chart {
  const levels = levelsOf(positions)
  const levelOf = (m: Member) => levels.findIndex((l) => l.positions.some((p) => p.id === m.position_id))
  const order = (m: Member) => positions.findIndex((p) => p.id === m.position_id)
  const people = members
    .filter((m) => m.active)
    .sort((a, b) => order(a) - order(b) || a.full_name.localeCompare(b.full_name))
    .map((member) => ({ member, level: levelOf(member), boss: chainFrom(member.manager_id, members)[0] ?? null }))
    // Someone on the same level as their manager can't be drawn below them.
    .map((p) => ({ ...p, boss: p.boss && levelOf(p.boss) < p.level ? p.boss : null }))
  type Person = (typeof people)[number]
  const teamOf = (boss: Member | null) => people.filter((p) => (p.boss?.id ?? null) === (boss?.id ?? null))

  const rows = levels.map(() => 1)
  const spots = new Map<string, { x: number; row: number }>()
  const blockSpots: { x: number; level: number; rows: number; columns: number; boss: Member }[] = []

  function person(p: Person): Unit {
    const team = units(teamOf(p.member), p.member)
    const inner = widthOf(team)
    const width = Math.max(CARD.width, inner)
    return {
      width,
      center: 0,
      place(left) {
        const centers = placeAll(team, left + (width - inner) / 2)
        const center = centers.length ? (centers[0] + centers[centers.length - 1]) / 2 : left + width / 2
        spots.set(p.member.id, { x: center - CARD.width / 2, row: 0 })
        return center
      },
    }
  }

  function block(team: Person[], boss: Member | null): Unit {
    const columns = Math.max(ROW, Math.ceil(Math.sqrt(team.length)))
    const width = columns * (CARD.width + GAP) - GAP
    const count = Math.ceil(team.length / columns)
    const { level } = team[0]
    rows[level] = Math.max(rows[level], count)
    return {
      width,
      center: 0,
      place(left) {
        team.forEach((p, i) =>
          spots.set(p.member.id, { x: left + (i % columns) * (CARD.width + GAP), row: Math.floor(i / columns) }),
        )
        if (boss) blockSpots.push({ x: left, level, rows: count, columns, boss })
        return left + width / 2
      },
    }
  }

  function units(team: Person[], boss: Member | null): Unit[] {
    const alone = team.filter((p) => teamOf(p.member).length === 0)
    const leading = team.filter((p) => !alone.includes(p)).map(person)
    return levels.reduce((all, _, level) => {
      const here = alone.filter((p) => p.level === level)
      return here.length > ROW ? [...all, block(here, boss)] : [...all, ...here.map(person)]
    }, leading)
  }

  const widthOf = (list: Unit[]) => list.reduce((sum, u) => sum + u.width + GAP, -GAP)
  function placeAll(list: Unit[], start: number) {
    let left = start
    return list.map((unit) => {
      const center = unit.place(left)
      left += unit.width + GAP
      return center
    })
  }

  const all = units(teamOf(null), null)
  placeAll(all, GUTTER)

  let y = 0
  const lanes = levels.map((level, i) => {
    const height = PAD * 2 + Math.max(rows[i] * (CARD.height + GAP) - GAP, level.positions.length * LABEL)
    const lane = { ...level, y, height }
    y += height + BETWEEN
    return lane
  })
  const cards = people.map(({ member, level, boss }) => {
    const spot = spots.get(member.id)!
    return { member, level, boss, x: spot.x, y: lanes[level].y + PAD + spot.row * (CARD.height + GAP) }
  })
  const blocks = blockSpots.map((b) => ({
    boss: b.boss,
    x: b.x - GAP / 2,
    y: lanes[b.level].y + PAD - GAP / 2,
    width: b.columns * (CARD.width + GAP),
    height: b.rows * (CARD.height + GAP),
  }))

  function line(boss: Member, x: number, top: number) {
    const from = cards.find((c) => c.member.id === boss.id)!
    const lane = lanes[from.level]
    const startX = from.x + CARD.width / 2
    const turn = lane.y + lane.height + BETWEEN / 2
    const r = Math.min(10, Math.abs(x - startX) / 2)
    const side = Math.sign(x - startX)
    return (
      `M${startX} ${from.y + CARD.height}V${turn - r}` +
      `Q${startX} ${turn} ${startX + side * r} ${turn}H${x - side * r}Q${x} ${turn} ${x} ${turn + r}V${top}`
    )
  }
  const inBlock = (c: Card) =>
    blocks.some((b) => b.boss.id === c.boss?.id && c.x > b.x && c.x < b.x + b.width && c.y > b.y && c.y < b.y + b.height)
  const lines = [
    ...cards.filter((c) => c.boss && !inBlock(c)).map((c) => line(c.boss!, c.x + CARD.width / 2, c.y)),
    ...blocks.map((b) => line(b.boss, b.x + b.width / 2, b.y)),
  ]
  return { width: GUTTER + Math.max(widthOf(all), 0) + GAP, height: Math.max(y - BETWEEN, 0), lanes, cards, blocks, lines }
}

/** Where a container would land. The spot alone decides the level and who is above. */
export type Spot = {
  level: number
  managerId: string | null
  /** Set when it's between this level's lower neighbour and `level`: who sits right below the spot. */
  between?: { nearestId: string | null }
  /** The card it was dropped on, if any. */
  onId?: string
}

/** Everyone who can't be placed under `id`: that person and all who report up to them. */
export function branchOf(id: string | null, members: Member[]) {
  if (!id) return new Set<string>()
  return new Set(members.filter((m) => m.id === id || chainFrom(m.manager_id, members).some((c) => c.id === id)).map((m) => m.id))
}

type Placing = { chart: Chart; positions: Position[]; branch: Set<string>; onlyUsers: boolean }

const nearestIn = (cards: Card[], x: number) =>
  cards.reduce<Card | null>((best, c) => {
    const distance = (card: Card) => Math.abs(card.x + CARD.width / 2 - x)
    return !best || distance(c) < distance(best) ? c : best
  }, null)

function managerNear({ chart, positions, branch }: Placing, level: number, x: number) {
  const able = chart.cards.filter(
    (c) => c.level < level && !branch.has(c.member.id) && positions.find((p) => p.id === c.member.position_id)?.access !== 'user',
  )
  const closest = Math.max(...able.map((c) => c.level))
  return nearestIn(able.filter((c) => c.level === closest), x)?.member.id ?? null
}

export function spotOnLevel(placing: Placing, level: number, x: number): Spot {
  return { level, managerId: managerNear(placing, level, x) }
}

export function spotUnder(placing: Placing, card: Card): Spot | null {
  const { chart, positions, branch, onlyUsers } = placing
  if (branch.has(card.member.id)) return null
  const access = positions.find((p) => p.id === card.member.position_id)?.access
  // Nobody reports to a regular employee, so a drop on one means "next to them".
  if (access === 'user') return { level: card.level, managerId: card.boss?.id ?? null, onId: card.member.id }
  const level = chart.lanes.findIndex((l, i) => i > card.level && (!onlyUsers || l.positions.some((p) => p.access === 'user')))
  return level < 0 ? null : { level, managerId: card.member.id, onId: card.member.id }
}

export function spotBetween({ chart, branch }: Placing, level: number, x: number): Spot {
  const below = nearestIn(chart.cards.filter((c) => c.level === level + 1 && !branch.has(c.member.id)), x)
  const upper = nearestIn(chart.cards.filter((c) => c.level === level && !branch.has(c.member.id)), x)
  return { level, managerId: below?.boss?.id ?? upper?.member.id ?? null, between: { nearestId: below?.member.id ?? null } }
}

export function spotAt(placing: Placing, x: number, y: number): Spot | null {
  const { chart } = placing
  if (y < -20 || y > chart.height + 40) return null
  const card = chart.cards.find((c) => x >= c.x && x <= c.x + CARD.width && y >= c.y && y <= c.y + CARD.height)
  if (card) return spotUnder(placing, card)
  const gap = chart.lanes.findIndex((l, i) => i < chart.lanes.length - 1 && y > l.y + l.height && y < chart.lanes[i + 1].y)
  if (gap >= 0) return spotBetween(placing, gap, x)
  const level = chart.lanes.findIndex((l) => y <= l.y + l.height)
  return spotOnLevel(placing, level < 0 ? chart.lanes.length - 1 : level, x)
}
