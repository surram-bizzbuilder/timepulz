export type DayPart = 'morning' | 'afternoon' | 'evening' | 'night'
/** Dates are plain days, such as "2027-01-05". The parts apply to every day in between. */
export type TimeOff = { starts_on: string; ends_on: string; parts: DayPart[]; reason: string | null }

export const partNames: Record<DayPart, string> = {
  morning: 'Morning',
  afternoon: 'Afternoon',
  evening: 'Evening',
  night: 'Night',
}
export const dayParts = Object.keys(partNames) as DayPart[]

/** A day as the person's own calendar shows it, never shifted by time zone. */
const asDate = (day: string) => new Date(`${day}T00:00`)

export function today() {
  const now = new Date()
  const two = (n: number) => String(n).padStart(2, '0')
  return `${now.getFullYear()}-${two(now.getMonth() + 1)}-${two(now.getDate())}`
}

/** "Tue, Jan 5" on its own, or "Tue, Jan 5 to Fri, Jan 8". The year shows when it isn't this one. */
export function dateRange({ starts_on, ends_on }: Pick<TimeOff, 'starts_on' | 'ends_on'>) {
  const year = String(new Date().getFullYear())
  const show = (day: string) =>
    asDate(day).toLocaleDateString('en-US', {
      weekday: 'short',
      month: 'short',
      day: 'numeric',
      year: day.startsWith(year) ? undefined : 'numeric',
    })
  return starts_on === ends_on ? show(starts_on) : `${show(starts_on)} to ${show(ends_on)}`
}

export function dayCount({ starts_on, ends_on }: Pick<TimeOff, 'starts_on' | 'ends_on'>) {
  const days = Math.round((asDate(ends_on).getTime() - asDate(starts_on).getTime()) / 86_400_000) + 1
  return days === 1 ? '1 day' : `${days} days`
}

export function partsText(parts: DayPart[]): string {
  if (parts.length === dayParts.length) return 'Full day'
  const names = dayParts
    .filter((part) => parts.includes(part))
    .map((part, i) => (i ? partNames[part].toLowerCase() : partNames[part]))
  const last = names.pop()
  return names.length ? `${names.join(', ')} and ${last}` : (last ?? '')
}
