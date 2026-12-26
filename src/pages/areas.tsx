import type { ReactNode } from 'react'
import type { Access } from '../lib/company'
import type { AreaPath } from '../lib/route'

export type Area = { path: AreaPath; name: string; icon: ReactNode }

/*
 * Solid shapes in one 48-unit grid, filled with the shared `#area-ink` gradient. Details are
 * cut out with masks, so the glass shows through them. `.faint` marks the secondary shape.
 */

/** The parts of TimePulz, in the order they appear on the home page. */
export const areas: Area[] = [
  {
    path: '/scheduling',
    name: 'Scheduling',
    icon: (
      <>
        <g className="faint">
          <rect x="10.5" y="3" width="5" height="9" rx="2.5" />
          <rect x="32.5" y="3" width="5" height="9" rx="2.5" />
          <path d="M4 13a5 5 0 0 1 5-5h30a5 5 0 0 1 5 5v2.5H4z" />
        </g>
        <path d="M4 18.5h40V39a5 5 0 0 1-5 5H9a5 5 0 0 1-5-5z" />
      </>
    ),
  },
  {
    path: '/timesheets',
    name: 'Timesheets',
    icon: (
      <>
        <mask id="cut-timesheets">
          <rect width="48" height="48" fill="#fff" />
          <circle cx="15" cy="14.5" r="14.5" fill="#000" />
        </mask>
        <mask id="cut-timesheets-hands">
          <rect width="48" height="48" fill="#fff" />
          <path className="cut" strokeWidth="3" d="M15 8v7h5.5" />
        </mask>
        <path mask="url(#cut-timesheets)" d="M7 15h14v30H9.5A2.5 2.5 0 0 1 7 42.5z" />
        <g className="faint" mask="url(#cut-timesheets)">
          <rect x="23.5" y="13" width="22" height="9" rx="2" />
          <rect x="23.5" y="24.5" width="22" height="9" rx="2" />
          <rect x="23.5" y="36" width="22" height="9" rx="2" />
        </g>
        <circle mask="url(#cut-timesheets-hands)" cx="15" cy="14.5" r="12" />
      </>
    ),
  },
  {
    path: '/punch-clock',
    name: 'Punch clock',
    icon: (
      <>
        <mask id="cut-punch">
          <rect width="48" height="48" fill="#fff" />
          <path className="cut" strokeWidth="4" d="M23 14.5V25l-6.5 4" />
        </mask>
        <path className="faint-line" d="M24 3a21 21 0 1 1-18.2 31.5" />
        <circle mask="url(#cut-punch)" cx="23" cy="24" r="15.5" />
      </>
    ),
  },
  {
    path: '/hr',
    name: 'HR',
    icon: (
      <>
        <mask id="cut-hr">
          <rect width="48" height="48" fill="#fff" />
          <path d="M2 38c0-9.5 6-15.5 14.5-15.5S33 28.5 33 38v8H2z" fill="#000" />
        </mask>
        <g className="faint">
          <circle cx="35" cy="17.5" r="6.5" />
          <path mask="url(#cut-hr)" d="M24 40V31c2-3.5 6-5 11-5 7 0 11 4 11 10a4 4 0 0 1-4 4z" />
        </g>
        <circle cx="16.5" cy="12" r="8.5" />
        <path d="M4 38c0-7.5 5-12.5 12.5-12.5S29 30.5 29 38a4 4 0 0 1-4 4H8a4 4 0 0 1-4-4z" />
      </>
    ),
  },
  {
    path: '/communication',
    name: 'Communication',
    icon: (
      <>
        <mask id="cut-chat">
          <rect width="48" height="48" fill="#fff" />
          <path className="cut" strokeWidth="4" d="M15.5 26c1.7 4 5 6 9 6s7.3-2 9-6" />
        </mask>
        <path
          mask="url(#cut-chat)"
          d="M24.5 4C36 4 45 12.7 45 23.5S36 43 24.5 43c-2.9 0-5.6-.5-8-1.5L6.3 44.4a1.5 1.5 0 0 1-1.8-1.9l2.3-8.2A18.6 18.6 0 0 1 4 23.5C4 12.7 13 4 24.5 4z"
        />
      </>
    ),
  },
  {
    path: '/approvals',
    name: 'Approvals',
    icon: (
      <>
        <mask id="cut-approvals">
          <rect width="48" height="48" fill="#fff" />
          <path className="cut" strokeWidth="4" d="M16.5 24.5l5.2 5.2L31.5 19.2" />
        </mask>
        <circle className="faint-line" cx="24" cy="24" r="21" />
        <circle mask="url(#cut-approvals)" cx="24" cy="24" r="16" />
      </>
    ),
  },
]

const forEveryone: AreaPath[] = ['/scheduling', '/timesheets', '/punch-clock']
/** Regular users ask for time off here, so their tile says so. */
const forUsers = areas.map((area) => (area.path === '/approvals' ? { ...area, name: 'Approvals & Time Off' } : area))
const forAdmins: AreaPath[] = [...forEveryone, '/hr', '/approvals']

/** The areas someone may open. Hiding a tile is a courtesy: the database refuses the data regardless. */
export function areasFor(access: Access['access']): Area[] {
  if (access === 'super_admin') return areas
  if (access === 'admin') return areas.filter((area) => forAdmins.includes(area.path))
  if (access === 'user') return forUsers.filter((area) => [...forEveryone, '/approvals'].includes(area.path))
  return []
}
