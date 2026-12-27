import { DotsSixVerticalIcon, SealCheckIcon, UserPlusIcon } from '@phosphor-icons/react'
import { useEffect, useMemo, useRef, useState, type PointerEvent as ReactPointerEvent } from 'react'
import { ApprovalsDialog } from '../components/ApprovalsDialog'
import { Notice, type NoticeContent } from '../components/Notice'
import { PersonDialog } from '../components/PersonDialog'
import {
  approvalsText,
  approversAbove,
  branchOf,
  CARD,
  EVERYONE,
  layoutChart,
  levelName,
  levelsAbove,
  spotAt,
  spotBetween,
  spotOnLevel,
  spotUnder,
  type Spot,
} from '../lib/chart'
import { type Access, type Member, type Position } from '../lib/company'
import { initials } from '../lib/initials'
import './ChartTab.css'

type Props = {
  access: Access
  members: Member[]
  positions: Position[]
  onChange: () => Promise<void>
}

/** What the person is holding: a new container, or someone already on the chart. */
type Held = { member: Member | null; dragging: boolean }
type Open = { member: Member | null; spot: Spot | null }

const sameSpot = (a: Spot | null, b: Spot | null) => JSON.stringify(a) === JSON.stringify(b)

export function ChartTab({ access, members, positions, onChange }: Props) {
  const isSuper = access.access === 'super_admin'
  const chart = useMemo(() => layoutChart(members, positions), [members, positions])
  const [held, setHeld] = useState<Held | null>(null)
  const [target, setTarget] = useState<Spot | null>(null)
  const [open, setOpen] = useState<Open | null>(null)
  const [approving, setApproving] = useState<Position | null>(null)
  const [notice, setNotice] = useState<NoticeContent | null>(null)
  const scroller = useRef<HTMLDivElement>(null)
  const canvas = useRef<HTMLDivElement>(null)
  const ghost = useRef<HTMLDivElement>(null)
  /** Ends the current drag without dropping. */
  const stopDrag = useRef<(() => void) | null>(null)
  /** A drag ends with a click on the same card, which shouldn't open it. */
  const justDragged = useRef(false)

  const accessOf = (m: Member) => positions.find((p) => p.id === m.position_id)?.access
  const nameOf = (id: string | null) => members.find((m) => m.id === id)?.full_name
  const canMove = (m: Member) =>
    !m.locked && m.id !== access.member_id && (isSuper || accessOf(m) === 'user')
  const placingFor = (member: Member | null) => ({
    chart,
    positions,
    branch: branchOf(member?.id ?? null, members),
    onlyUsers: !isSuper,
  })

  /** Why someone can't go here, if they can't. */
  function refusal(spot: Spot | null) {
    if (!spot) return 'Not here'
    if (isSuper) return null
    if (spot.between || !chart.lanes[spot.level].positions.some((p) => p.access === 'user')) return 'Only super admins can add here'
    return null
  }

  function describe(spot: Spot | null) {
    const no = refusal(spot)
    if (no || !spot) return no ?? ''
    if (spot.between) return `Between ${levelName(chart.lanes[spot.level])} and ${levelName(chart.lanes[spot.level + 1])}`
    const manager = nameOf(spot.managerId)
    return `${chart.lanes[spot.level].positions.map((p) => p.name).join(' or ')}${manager ? `, reports to ${manager}` : ''}`
  }

  function drop(member: Member | null, spot: Spot | null) {
    setHeld(null)
    setTarget(null)
    if (!spot || refusal(spot)) return
    setNotice(null)
    setOpen({ member, spot })
  }

  useEffect(() => {
    if (!held) return
    const letGo = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return
      stopDrag.current?.()
      setHeld(null)
      setTarget(null)
    }
    document.addEventListener('keydown', letGo)
    return () => document.removeEventListener('keydown', letGo)
  }, [held])

  useEffect(() => () => stopDrag.current?.(), [])

  // On a narrow screen the chart opens on its top person rather than on the level names.
  const top = chart.cards.reduce((x, c) => (c.level === 0 ? Math.min(x, c.x) : x), Infinity)
  const opened = useRef(false)
  useEffect(() => {
    const view = scroller.current!
    if (!opened.current && Number.isFinite(top) && top + CARD.width > view.clientWidth) {
      view.scrollLeft = top + CARD.width / 2 - view.clientWidth / 2
    }
    opened.current = true
  }, [top])

  /** Follows the pointer until it is released. A press that never moves stays an ordinary click. */
  function startDrag(event: ReactPointerEvent, member: Member | null) {
    // A finger on a card scrolls the chart. Moving people is also possible from their window.
    if (event.button !== 0 || (member && event.pointerType === 'touch')) return
    const { pointerId } = event
    const start = { x: event.clientX, y: event.clientY }
    const at = { ...start }
    const placing = placingFor(member)
    let dragging = false
    let spot: Spot | null = null
    let frame = 0
    justDragged.current = false

    /** Shows the container at the pointer and works out the spot beneath it. */
    function look() {
      if (ghost.current) ghost.current.style.transform = `translate(${at.x - CARD.width / 2}px, ${at.y - CARD.height / 2}px)`
      const box = canvas.current!.getBoundingClientRect()
      const view = scroller.current!.getBoundingClientRect()
      const inside = at.x >= view.left && at.x <= view.right
      const next = inside ? spotAt(placing, at.x - box.left, at.y - box.top) : null
      if (!sameSpot(next, spot)) {
        spot = next
        setTarget(next)
      }
    }
    function tick() {
      // Near an edge the page follows along, so far-off spots can be reached.
      const view = scroller.current!.getBoundingClientRect()
      const pull = (from: number, to: number, value: number) =>
        value < from + 48 ? (value - from - 48) / 4 : value > to - 48 ? (value - to + 48) / 4 : 0
      scroller.current!.scrollLeft += Math.max(-14, Math.min(14, pull(view.left, view.right, at.x)))
      window.scrollBy(0, Math.max(-14, Math.min(14, pull(0, window.innerHeight, at.y))))
      look()
      frame = requestAnimationFrame(tick)
    }
    function move(e: PointerEvent) {
      if (e.pointerId !== pointerId) return
      at.x = e.clientX
      at.y = e.clientY
      if (dragging) return look()
      if (Math.hypot(at.x - start.x, at.y - start.y) < 6) return
      dragging = true
      justDragged.current = true
      setHeld({ member, dragging: true })
      frame = requestAnimationFrame(tick)
    }
    function end() {
      cancelAnimationFrame(frame)
      window.removeEventListener('pointermove', move)
      window.removeEventListener('pointerup', up)
      window.removeEventListener('pointercancel', cancel)
      stopDrag.current = null
    }
    function up(e: PointerEvent) {
      if (e.pointerId !== pointerId) return
      end()
      if (!dragging) return
      at.x = e.clientX
      at.y = e.clientY
      look()
      drop(member, spot)
      setTimeout(() => (justDragged.current = false))
    }
    function cancel(e: PointerEvent) {
      if (e.pointerId !== pointerId) return
      end()
      setHeld(null)
      setTarget(null)
    }
    stopDrag.current = end
    window.addEventListener('pointermove', move)
    window.addEventListener('pointerup', up)
    window.addEventListener('pointercancel', cancel)
  }

  /** Where a click would land when it isn't on a card: near the middle of what's on screen. */
  function middle() {
    const view = scroller.current!
    return view.scrollLeft + view.clientWidth / 2
  }

  const choosing = held !== null && !held.dragging
  const blocked = held?.dragging && target ? refusal(target) !== null : false
  const placing = placingFor(held?.member ?? null)

  return (
    <div className="chart">
      <div className="chart-bar">
        <button
          type="button"
          className="chart-card chart-new"
          aria-pressed={choosing}
          onPointerDown={(e) => startDrag(e, null)}
          onClick={() => {
            if (!justDragged.current) setHeld(choosing ? null : { member: null, dragging: false })
          }}
        >
          <span className="person-mark" aria-hidden="true">
            <UserPlusIcon weight="fill" />
          </span>
          <span className="chart-text">
            <strong>New person</strong>
            <span>Drag me</span>
          </span>
          <DotsSixVerticalIcon weight="bold" aria-hidden="true" />
        </button>
        <p>
          {choosing
            ? 'Now choose a spot on the chart. Press the container again to cancel.'
            : isSuper
              ? 'Drag the container onto the chart: under a manager, onto a level, or between two levels. Click a person, or the approvals under a level’s name, to set how many people above must approve.'
              : 'Drag the container under a manager to add someone to their team. The number on a card is how many people approve their requests.'}
        </p>
      </div>
      <Notice notice={notice} />

      <div className="chart-scroll" ref={scroller} data-held={held ? '' : undefined}>
        <div className="chart-canvas" ref={canvas} style={{ width: chart.width, height: chart.height }}>
          {chart.lanes.map((lane, i) => (
            <div
              key={lane.rank}
              className="chart-lane"
              data-target={target && !target.between && target.level === i && !blocked ? '' : undefined}
              style={{ top: lane.y, height: lane.height }}
            >
              <div className="chart-label">
                {lane.positions.map((position) => (
                  <span key={position.id}>
                    <strong>{position.name}</strong>
                    {isSuper && levelsAbove(position, positions).length > 0 && !held && (
                      <button
                        type="button"
                        className="chart-approvals"
                        aria-label={`${position.name}: ${approvalsText(position.approvals)}. Change`}
                        onClick={() => {
                          setNotice(null)
                          setApproving(position)
                        }}
                      >
                        <SealCheckIcon weight="fill" aria-hidden="true" />
                        {position.approvals === EVERYONE ? 'All above' : approvalsText(position.approvals)}
                      </button>
                    )}
                  </span>
                ))}
                {!choosing && !chart.cards.some((c) => c.level === i) && <p>Nobody here yet</p>}
                {choosing && !refusal({ level: i, managerId: null }) && (
                  <button type="button" className="text-button" onClick={() => drop(held.member, spotOnLevel(placing, i, middle()))}>
                    Place here
                  </button>
                )}
              </div>
            </div>
          ))}

          {chart.lanes.slice(0, -1).map((lane, i) => {
            const isTarget = target?.between && target.level === i && !blocked
            if (!isTarget && !(choosing && isSuper)) return null
            return (
              <div key={lane.rank} className="chart-gap" data-target={isTarget ? '' : undefined} style={{ top: lane.y + lane.height }}>
                {choosing && (
                  <button type="button" className="text-button" onClick={() => drop(held.member, spotBetween(placing, i, middle()))}>
                    Place between these levels
                  </button>
                )}
              </div>
            )
          })}

          {chart.blocks.map((b) => (
            <div key={`${b.x},${b.y}`} className="chart-block" style={{ left: b.x, top: b.y, width: b.width, height: b.height }} />
          ))}
          {/* Drawn afresh after a change, so the lines fade in once the cards have moved. */}
          <svg key={chart.lines.join()} className="chart-lines" width={chart.width} height={chart.height} aria-hidden="true">
            {chart.lines.map((d) => (
              <path key={d} d={d} />
            ))}
          </svg>

          <ul>
            {chart.cards.map((card) => {
              const { member } = card
              const position = positions.find((p) => p.id === member.position_id)
              const needs = approversAbove(member.manager_id, members, positions).slice(
                0,
                member.approvals ?? position?.approvals ?? 1,
              ).length
              const adrift = !card.boss && position?.access !== 'super_admin'
              return (
                <li key={member.id} style={{ transform: `translate(${card.x}px, ${card.y}px)` }}>
                  <button
                    type="button"
                    className="chart-card"
                    data-target={target?.onId === member.id && !blocked ? '' : undefined}
                    data-moving={held?.member?.id === member.id ? '' : undefined}
                    data-movable={canMove(member) ? '' : undefined}
                    title={`${member.full_name}, ${position?.name}`}
                    aria-label={`${member.full_name}, ${position?.name}, ${card.boss ? `reports to ${card.boss.full_name}` : 'reports to no one'}${needs ? `, ${approvalsText(needs)}` : ''}${choosing ? '. Place here' : ''}`}
                    disabled={choosing && refusal(spotUnder(placing, card)) !== null}
                    onPointerDown={(e) => {
                      if (canMove(member) && !choosing) startDrag(e, member)
                    }}
                    onClick={() => {
                      if (justDragged.current) return
                      if (choosing) drop(held.member, spotUnder(placing, card))
                      else {
                        setNotice(null)
                        setOpen({ member, spot: null })
                      }
                    }}
                  >
                    <CardFace name={member.full_name} detail={adrift ? 'Needs a manager' : (position?.name ?? '')} />
                    {needs > 0 && (
                      <span className="chart-badge" data-own={member.approvals !== null ? '' : undefined} aria-hidden="true">
                        <SealCheckIcon weight="fill" />
                        {needs}
                      </span>
                    )}
                  </button>
                </li>
              )
            })}
          </ul>
        </div>
      </div>

      {held?.dragging && (
        <div className="chart-ghost" ref={ghost} data-blocked={target === null || blocked ? '' : undefined}>
          <div className="chart-card">
            <CardFace name={held.member?.full_name ?? 'New person'} detail="" />
          </div>
          <p>{target ? describe(target) : 'Drop on the chart'}</p>
        </div>
      )}
      {/* Tells screen readers what the picture above says. */}
      <span className="unseen" role="status">
        {choosing ? 'Choose a spot on the chart, or press Escape to cancel.' : ''}
      </span>

      {open && (
        <PersonDialog
          {...{ access, members, positions }}
          member={open.member}
          spot={open.spot}
          onClose={() => setOpen(null)}
          onSaved={async (text) => {
            await onChange()
            setOpen(null)
            setNotice({ tone: 'success', text })
          }}
        />
      )}
      {approving && (
        <ApprovalsDialog
          position={approving}
          positions={positions}
          members={members}
          onClose={() => setApproving(null)}
          onSaved={async (text) => {
            await onChange()
            setApproving(null)
            setNotice({ tone: 'success', text })
          }}
        />
      )}
    </div>
  )
}

function CardFace({ name, detail }: { name: string; detail: string }) {
  return (
    <>
      <span className="person-mark" aria-hidden="true">
        {name === 'New person' ? <UserPlusIcon weight="fill" /> : initials(name)}
      </span>
      <span className="chart-text">
        <strong>{name}</strong>
        {detail && <span>{detail}</span>}
      </span>
    </>
  )
}
