import type { PostgrestError } from '@supabase/supabase-js'
import type { Failure, Result } from './auth'
import type { DraftLevel } from './industries'
import { startOfToday, type Shift } from './shifts'
import { supabase } from './supabase'
import type { TimeOff } from './timeOff'

export type AccessLevel = 'user' | 'admin' | 'super_admin'
export type RequestKind = 'timesheet' | 'time_off' | 'schedule_change'

export type Company = {
  id: string
  name: string
  industry: string | null
  line_of_business: string | null
  /** False until a super admin has finished the first-time setup. */
  configured: boolean
  is_test: boolean
}
/** A company as the TimePulz owner sees it. */
export type CompanyRow = Omit<Company, 'configured'> & { configured_at: string | null }
/** `rank` is the level, highest at the top. Positions with the same rank sit side by side. */
export type Position = {
  id: string
  company_id: string
  name: string
  access: AccessLevel
  rank: number
  /** How many people above usually approve, or `EVERYONE`. */
  approvals: number
}
export type Member = {
  id: string
  company_id: string
  user_id: string | null
  email: string
  full_name: string
  position_id: string
  manager_id: string | null
  active: boolean
  /** Always a super admin: nobody can change this from the website. */
  locked: boolean
  /** Their own number of approvals. Null follows their position. */
  approvals: number | null
}
export type Contact = { phone: string; address: string }
export type Request = {
  id: string
  member_id: string
  kind: RequestKind
  summary: string
  current_step: number
  created_at: string
}
export type RequestStatus = 'pending' | 'approved' | 'rejected' | 'cancelled'
/** Someone's own request, with every step it has to pass. */
export type MyRequest = {
  id: string
  kind: RequestKind
  summary: string
  status: RequestStatus
  current_step: number
  created_at: string
  decided_at: string | null
  time_off: TimeOff | null
  steps: {
    step: number
    position: string
    approver: string | null
    status: RequestStatus
    decided_by: string | null
    decided_at: string | null
    note: string | null
  }[]
}
export type NotificationKind =
  | 'approval_needed'
  | 'request_approved'
  | 'request_rejected'
  | 'request_cancelled'
  /** Ready for when Timesheets is built. Nothing sends these yet. */
  | 'timesheet_due'
/** Everything after `open` is about its request, and null without one. */
export type Notification = {
  id: string
  kind: NotificationKind
  created_at: string
  read: boolean
  /** A request that still needs this person's decision. */
  open: boolean | null
  request_kind: RequestKind | null
  summary: string | null
  person: string | null
  decided_by: string | null
  note: string | null
  time_off: TimeOff | null
}
export type Unread = { count: number; newest: string | null }
export type RequestStep = { request_id: string; step: number; approver_position: string; approver_id: string | null }

/** What the signed-in person may do. The database decides this and enforces it again on every call. */
export type Access = {
  owner: boolean
  member_id: string | null
  access: AccessLevel | null
  company: Company | null
}

export const accessNames: Record<AccessLevel, string> = { user: 'User', admin: 'Admin', super_admin: 'Super admin' }
export const accessHints: Record<AccessLevel, string> = {
  user: 'Sees Scheduling, Timesheets and Punch clock.',
  admin: 'Also sees HR and Approvals, manages regular users and can approve.',
  super_admin: 'Sees everything and controls people, positions and approvals.',
}
export const kindNames: Record<RequestKind, string> = {
  timesheet: 'Timesheets',
  time_off: 'Time off',
  schedule_change: 'Schedule changes',
}

/** The rules the database refuses to break, in words. */
const messages: Record<string, string> = {
  own_record: 'You can’t change your own position, manager or access. Ask another super admin.',
  locked_member: 'This account always stays a super admin, so its position and access can’t be changed.',
  last_super_admin: 'A company needs at least one super admin. Add another first.',
  still_manages: 'People still report to this person or position. Move them under someone else first.',
  level_order: 'That would put a manager at or below the level of someone who reports to them. Move that person first.',
  still_approves: 'This position is used in approval steps. Remove it there first.',
  manager_not_allowed: 'A manager needs a position with admin or super admin access.',
  manager_loop: 'That would make two people each other’s manager. Choose someone else.',
  email_in_use_by_account: 'This person has already joined, so their email can’t be changed here.',
  already_set_up: 'This company is already set up. Reload the page to see it.',
  hierarchy_size: 'A hierarchy needs between 2 and 30 positions.',
  needs_super_admin: 'At least one position needs super admin access.',
  needs_user: 'At least one position needs user access, for regular employees.',
  not_a_test_company: 'Only a test company can be cleared.',
  wrong_name: 'That doesn’t match the company’s name.',
  already_decided: 'Someone has already decided this request.',
  approver_not_allowed: 'Only positions with admin or super admin access can approve.',
  time_off_parts: 'Choose at least one time of day.',
  time_off_dates: 'Check the dates. The last day can’t be before the first, and a request can cover up to a year.',
  time_off_past: 'Time off can’t start in the past.',
  time_off_overlap: 'You already have time off, or a request for it, during some of that time. Choose other days.',
  not_allowed: 'You don’t have access to do that.',
}

function explain(error: PostgrestError): Failure {
  const known = messages[error.message]
  if (known) return { code: error.message, message: known }
  if (error.code === '23505') {
    const email = error.message.includes('email')
    return {
      code: 'duplicate',
      message: email ? 'That email has already been added to TimePulz.' : 'There’s already a position with that name.',
    }
  }
  if (error.code === '23503') return { code: 'in_use', message: 'This position is in use. Move its people first.' }
  if (error.code === '42501') return { code: 'not_allowed', message: messages.not_allowed }
  if (!error.code) return { code: 'offline', message: 'We couldn’t reach TimePulz. Check your connection and try again.' }
  return { code: 'unknown', message: 'Something went wrong on our side. Try again in a moment.' }
}

type Reply<T> = PromiseLike<{ data: T | null; error: PostgrestError | null }>

/** Throws a `Failure`, for screens that can't show anything without the data. */
async function read<T>(reply: Reply<unknown>): Promise<T> {
  const { data, error } = await reply
  if (error) throw explain(error)
  return data as T
}

async function write(reply: Reply<unknown>): Promise<Result> {
  const { data, error } = await reply
  if (error) return explain(error)
  // Row level security skips rows it protects instead of failing, so nothing changed.
  if (Array.isArray(data) && data.length === 0) return { code: 'not_allowed', message: messages.not_allowed }
  return null
}

const db = () => supabase!

export const loadAccess = () => read<Access>(db().rpc('my_access'))
export const loadCompanies = () => 
  read<CompanyRow[]>(
    db().from('companies').select('id, name, industry, line_of_business, configured_at, is_test').order('name'),
  )
export const loadPositions = () =>
  read<Position[]>(db().from('positions').select('id, company_id, name, access, rank, approvals').order('rank').order('name'))
export const loadMembers = () =>
  read<Member[]>(
    db()
      .from('members')
      .select('id, company_id, user_id, email, full_name, position_id, manager_id, active, locked, approvals')
      .order('full_name'),
  )
/** Someone's own shifts, from today on. */
export const loadShifts = (member: string) =>
  read<Shift[]>(
    db()
      .from('shifts')
      .select('starts_at, ends_at')
      .eq('member_id', member)
      .gte('ends_at', startOfToday().toISOString())
      .order('starts_at')
      .limit(10),
  )
export async function loadContact(member: string): Promise<Contact> {
  type Row = { phone: string | null; address: string | null }
  const rows = await read<Row[]>(db().from('member_contacts').select('phone, address').eq('member_id', member))
  return { phone: rows[0]?.phone ?? '', address: rows[0]?.address ?? '' }
}
export const loadPending = () =>
  read<Request[]>(
    db()
      .from('approval_requests')
      .select('id, member_id, kind, summary, current_step, created_at')
      .eq('status', 'pending')
      .order('created_at'),
  )
/** Details of the time off requests someone may see, by request. */
export async function loadTimeOff() {
  const rows = await read<(TimeOff & { request_id: string })[]>(
    db().from('time_off').select('request_id, starts_on, ends_on, parts, reason'),
  )
  return new Map(rows.map((row) => [row.request_id, row]))
}
export const loadPendingSteps = () =>
  read<RequestStep[]>(
    db().from('approval_request_steps').select('request_id, step, approver_position, approver_id').eq('status', 'pending'),
  )

// The super admin names their own position during setup.
export const createCompany = (name: string, adminName: string, adminEmail: string, test: boolean) =>
  write(
    db().rpc('create_company', {
      p_name: name,
      p_position: 'Super admin',
      p_admin_name: adminName,
      p_admin_email: adminEmail,
      p_test: test,
    }),
  )

export const setUpCompany = (name: string, industry: string, line: string, draft: DraftLevel[]) =>
  write(
    db().rpc('set_up_company', {
      p_name: name,
      p_industry: industry,
      p_line: line,
      p_positions: draft.flatMap((level, i) =>
        level.positions.map((p) => ({ name: p.name.trim(), access: level.access, level: i })),
      ),
    }),
  )
export const setBusiness = (name: string, industry: string, line: string) =>
  write(db().rpc('set_business', { p_name: name, p_industry: industry, p_line: line }))
export const clearCompany = (confirm: string) => write(db().rpc('clear_company', { p_confirm: confirm }))

type NewMember = { email: string; full_name: string; position_id: string; manager_id: string | null }
export const addMember = (company_id: string, fields: NewMember) =>
  write(db().from('members').insert({ company_id, ...fields }))
export const setActive = (id: string, active: boolean) =>
  write(db().from('members').update({ active }).eq('id', id).select('id'))

export type PersonChange = {
  /** Null for someone new. */
  id: string | null
  name: string
  email: string
  /** Null when they go into `newLevel`. */
  positionId: string | null
  managerId: string | null
  /** Null leaves the saved details alone. */
  contact: Contact | null
  /** People who report to them from now on. */
  reports: string[]
  newLevel: { name: string; access: AccessLevel; below: string } | null
  /** Their own number of approvals, 0 for their position's usual one, or null to leave it alone. */
  approvals: number | null
}
export const savePerson = (p: PersonChange) =>
  write(
    db().rpc('save_person', {
      p_member: p.id,
      p_name: p.name,
      p_email: p.email,
      p_position: p.positionId,
      p_manager: p.managerId,
      p_contact: p.contact,
      p_reports: p.reports,
      p_new_level: p.newLevel,
      p_approvals: p.approvals,
    }),
  )

type PositionFields = { name: string; access: AccessLevel }
export const addPosition = (fields: PositionFields & { id: string; company_id: string; rank: number }) =>
  write(db().from('positions').insert(fields))
export const updatePosition = (id: string, fields: PositionFields) =>
  write(db().from('positions').update(fields).eq('id', id).select('id'))
export const deletePosition = (id: string) => write(db().from('positions').delete().eq('id', id).select('id'))
/** Position ids by level, from the top down. */
export const setLevels = (levels: string[][]) => write(db().rpc('set_levels', { p_levels: levels }))

export const saveApprovals = (position: string, approvals: number) =>
  write(db().from('positions').update({ approvals }).eq('id', position).select('id'))
export const decide = (request: string, approve: boolean, note: string) =>
  write(db().rpc('decide_request', { p_request: request, p_approve: approve, p_note: note }))

export const loadMyRequests = () => read<MyRequest[]>(db().rpc('my_requests'))
/** Who a new request would go to, in order. */
export const loadMyApprovers = () => read<{ position: string; name: string }[]>(db().rpc('my_approvers'))
export const requestTimeOff = (request: TimeOff) =>
  write(
    db().rpc('request_time_off', {
      p_from: request.starts_on,
      p_to: request.ends_on,
      p_parts: request.parts,
      p_reason: request.reason,
    }),
  )
export const cancelRequest = (request: string) => write(db().rpc('cancel_request', { p_request: request }))

export const loadNotifications = () => read<Notification[]>(db().rpc('my_notifications'))
export const loadUnread = () => read<Unread>(db().rpc('my_unread'))
/** Marks one as read, or all of them. */
export const markRead = (id?: string) => write(db().rpc('read_notifications', { p_ids: id ? [id] : null }))
