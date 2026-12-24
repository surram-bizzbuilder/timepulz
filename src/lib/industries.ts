import type { AccessLevel } from './company'

/** A position while a hierarchy is being drafted. `approvers` are ids in the same draft, in order. */
export type DraftPosition = { id: string; name: string; access: AccessLevel; approvers: string[] }

export type Industry = { name: string; lines: string[]; positions: [string, AccessLevel][] }

/** Starting points only: every line and position can be changed. Positions run from the top down. */
export const industries: Industry[] = [
  {
    name: 'Restaurant and food service',
    lines: ['Casual dining', 'Fast food', 'Fine dining', 'Café or bakery', 'Catering'],
    positions: [
      ['Restaurant supervisor', 'super_admin'],
      ['Restaurant manager', 'admin'],
      ['Shift manager', 'admin'],
      ['Wait staff', 'user'],
      ['Bus staff', 'user'],
    ],
  },
  {
    name: 'Construction',
    lines: ['Residential building', 'Commercial building', 'Road works', 'Electrical', 'Plumbing', 'Renovation'],
    positions: [
      ['Plant head', 'super_admin'],
      ['Construction supervisor', 'admin'],
      ['Team lead', 'admin'],
      ['Construction worker', 'user'],
    ],
  },
  {
    name: 'Retail',
    lines: ['Grocery', 'Clothing', 'Electronics', 'Home and furniture', 'Pharmacy'],
    positions: [
      ['Store owner', 'super_admin'],
      ['Store manager', 'admin'],
      ['Floor supervisor', 'admin'],
      ['Sales associate', 'user'],
      ['Stock associate', 'user'],
    ],
  },
  {
    name: 'Healthcare',
    lines: ['Clinic', 'Hospital', 'Dental practice', 'Home care', 'Care home'],
    positions: [
      ['Director', 'super_admin'],
      ['Department head', 'admin'],
      ['Charge nurse', 'admin'],
      ['Nurse', 'user'],
      ['Care assistant', 'user'],
    ],
  },
  {
    name: 'Manufacturing',
    lines: ['Food and drink', 'Automotive', 'Machinery', 'Textiles', 'Electronics'],
    positions: [
      ['Plant manager', 'super_admin'],
      ['Production manager', 'admin'],
      ['Line supervisor', 'admin'],
      ['Machine operator', 'user'],
      ['Assembler', 'user'],
    ],
  },
  {
    name: 'Hotel and hospitality',
    lines: ['Hotel', 'Resort', 'Event venue', 'Short-stay rental'],
    positions: [
      ['General manager', 'super_admin'],
      ['Department manager', 'admin'],
      ['Shift supervisor', 'admin'],
      ['Front desk agent', 'user'],
      ['Housekeeper', 'user'],
    ],
  },
  {
    name: 'Transport and logistics',
    lines: ['Warehousing', 'Delivery', 'Freight', 'Passenger transport'],
    positions: [
      ['Operations director', 'super_admin'],
      ['Warehouse manager', 'admin'],
      ['Dispatch supervisor', 'admin'],
      ['Driver', 'user'],
      ['Warehouse worker', 'user'],
    ],
  },
  {
    name: 'Office and professional services',
    lines: ['Accounting', 'IT services', 'Legal', 'Marketing', 'Consulting'],
    positions: [
      ['Managing director', 'super_admin'],
      ['Department manager', 'admin'],
      ['Team lead', 'admin'],
      ['Specialist', 'user'],
      ['Assistant', 'user'],
    ],
  },
]

/** For a business that isn't listed. */
const blank: Industry['positions'] = [
  ['Head of company', 'super_admin'],
  ['Manager', 'admin'],
  ['Employee', 'user'],
]

export function draftFor(industry: string): DraftPosition[] {
  const positions = industries.find((i) => i.name === industry)?.positions ?? blank
  return withDefaultApprovers(
    positions.map(([name, access]) => ({ id: crypto.randomUUID(), name, access, approvers: [] })),
  )
}

/**
 * Fills in approvers from the hierarchy: users go through every admin level, lowest first
 * (or the super admin if there are none), and an admin goes to the position right above.
 */
export function withDefaultApprovers(draft: DraftPosition[]): DraftPosition[] {
  return draft.map((position, index) => {
    const above = draft.slice(0, index).filter((p) => p.access !== 'user').reverse()
    if (position.access === 'super_admin') return { ...position, approvers: [] }
    if (position.access === 'admin') return { ...position, approvers: above.slice(0, 1).map((p) => p.id) }
    const admins = above.filter((p) => p.access === 'admin')
    return { ...position, approvers: (admins.length ? admins : above.slice(0, 1)).map((p) => p.id) }
  })
}
