export type Shift = { starts_at: string; ends_at: string }

const dayStart = (date: Date) => new Date(date.getFullYear(), date.getMonth(), date.getDate())
const nextDay = (date: Date) => new Date(date.getFullYear(), date.getMonth(), date.getDate() + 1)

export const startOfToday = () => dayStart(new Date())

/** "10 am", or "10:30 am" when it isn't on the hour. */
function clock(value: string) {
  const date = new Date(value)
  return date
    .toLocaleTimeString('en-US', { hour: 'numeric', minute: date.getMinutes() ? '2-digit' : undefined })
    .replace(/\s/g, '\u00a0')
    .toLowerCase()
}

export const hours = (shift: Shift) => `${clock(shift.starts_at)} to ${clock(shift.ends_at)}`

export const dayName = (value: string) =>
  new Date(value).toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric' })

/** Sorts shifts, earliest first, into what matters right now. */
export function shiftsAt(now: Date, shifts: Shift[]) {
  // Includes a night shift that began yesterday and is still running.
  const today = shifts.filter((s) => new Date(s.starts_at) < nextDay(now) && new Date(s.ends_at) > dayStart(now))
  return {
    remaining: today.filter((s) => new Date(s.ends_at) > now),
    finished: today.filter((s) => new Date(s.ends_at) <= now).at(-1),
    next: shifts.find((s) => new Date(s.starts_at) >= nextDay(now)),
  }
}
