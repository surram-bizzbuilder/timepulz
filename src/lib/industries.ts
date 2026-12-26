import type { AccessLevel } from './company'

/** One level of a hierarchy being drafted, with its positions side by side. */
export type DraftLevel = { id: string; access: AccessLevel; positions: { id: string; name: string }[] }

export type Industry = { name: string; lines: string[]; positions: [string, AccessLevel][] }

/** Starting points only: every line and position can be changed. Positions run from the top down. */
export const industries: Industry[] = [
  {
    name: 'Restaurant and food service',
    lines: ['Casual dining', 'Fast food', 'Fine dining', 'Café or bakery', 'Catering'],
    positions: [
      ['Restaurant owner', 'super_admin'],
      ['Restaurant manager', 'admin'],
      ['Shift supervisor', 'admin'],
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

export const newLevel = (access: AccessLevel, name = ''): DraftLevel => ({
  id: crypto.randomUUID(),
  access,
  positions: [{ id: crypto.randomUUID(), name }],
})

export function draftFor(industry: string): DraftLevel[] {
  const levels: DraftLevel[] = []
  for (const [name, access] of industries.find((i) => i.name === industry)?.positions ?? blank) {
    const last = levels.at(-1)
    // Regular employees, such as wait staff and bus staff, share the lowest level.
    if (access === 'user' && last?.access === 'user') last.positions.push({ id: crypto.randomUUID(), name })
    else levels.push(newLevel(access, name))
  }
  return levels
}
