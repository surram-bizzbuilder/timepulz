import type { PostgrestError } from '@supabase/supabase-js'
import type { Failure, Result } from './auth'
import type { DraftPosition } from './industries'
import { startOfToday, type Shift } from './shifts'
import { supabase } from './supabase'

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
export type Position = { id: string; company_id: string; name: string; access: AccessLevel; rank: number }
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
}
export type Step = { position_id: string; kind: RequestKind; step: number; approver_position_id: string }
export type Request = {
  id: string
  member_id: string
  kind: RequestKind
  summary: string
  current_step: number
  created_at: string
}
export type RequestStep = { request_id: string; step: number; approver_position: string; approver_id: string | null }

/** What the signed-in person may do. The database decides this and enforces it again on every call. */
export type Access = {
  owner: boolean
  member_id: string | null
  access: AccessLevel | null
  company: Company | null
}

export const accessNames: Record<AccessLevel, string> = { user: 'User', admin: 'Admin', super_admin: 'Super admin' }
export const kindNames: Record<RequestKind, string> = {
  timesheet: 'Timesheets',
  time_off: 'Time off',
  schedule_change: 'Schedule changes',
}
export const kinds = Object.keys(kindNames) as RequestKind[]

/** The rules the database refuses to break, in words. */
const messages: Record<string, string> = {
  own_record: 'You can’t change your own position, manager or access. Ask another super admin.',
  locked_member: 'This account always stays a super admin, so its position and access can’t be changed.',
  last_super_admin: 'A company needs at least one super admin. Add another first.',
  still_manages: 'People still report to this person or position. Give them a new manager first.',
  still_approves: 'This position is used in approval steps. Remove it there first.',
  manager_not_allowed: 'A manager needs a position with admin or super admin access.',
  manager_loop: 'That would make two people each other’s manager. Choose someone else.',
  approver_not_allowed: 'Only positions with admin or super admin access can approve.',
  email_in_use_by_account: 'This person has already joined, so their email can’t be changed here.',
  already_set_up: 'This company is already set up. Reload the page to see it.',
  hierarchy_size: 'A hierarchy needs between 2 and 30 positions.',
  needs_super_admin: 'At least one position needs super admin access.',
  needs_user: 'At least one position needs user access, for regular employees.',
  not_a_test_company: 'Only a test company can be cleared.',
  wrong_name: 'That doesn’t match the company’s name.',
  already_decided: 'Someone has already decided this request.',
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
  if (error.code === '23503') return { code: 'in_use', message: 'This position is in use. Move its people and approval steps first.' }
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
  read<Position[]>(db().from('positions').select('id, company_id, name, access, rank').order('rank').order('name'))
export const loadMembers = () =>
  read<Member[]>(
    db()
      .from('members')
      .select('id, company_id, user_id, email, full_name, position_id, manager_id, active, locked')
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
export const loadSteps = () =>
  read<Step[]>(db().from('approval_steps').select('position_id, kind, step, approver_position_id').order('step'))
export const loadPending = () =>
  read<Request[]>(
    db()
      .from('approval_requests')
      .select('id, member_id, kind, summary, current_step, created_at')
      .eq('status', 'pending')
      .order('created_at'),
  )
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

export const setUpCompany = (industry: string, line: string, draft: DraftPosition[]) =>
  write(
    db().rpc('set_up_company', {
      p_industry: industry,
      p_line: line,
      p_positions: draft.map((p) => ({
        name: p.name.trim(),
        access: p.access,
        approvers: p.approvers.map((id) => draft.findIndex((other) => other.id === id)),
      })),
    }),
  )
export const setBusiness = (industry: string, line: string) =>
  write(db().rpc('set_business', { p_industry: industry, p_line: line }))
export const clearCompany = (confirm: string) => write(db().rpc('clear_company', { p_confirm: confirm }))

export type MemberFields = { email: string; full_name: string; position_id: string; manager_id: string | null }
export const addMember = (company_id: string, fields: MemberFields) =>
  write(db().from('members').insert({ company_id, ...fields }))
export const updateMember = (id: string, fields: Partial<MemberFields & { active: boolean }>) =>
  write(db().from('members').update(fields).eq('id', id).select('id'))

export type PositionFields = { name: string; access: AccessLevel; rank: number }
export const addPosition = (company_id: string, fields: PositionFields) =>
  write(db().from('positions').insert({ company_id, ...fields }))
export const updatePosition = (id: string, fields: Partial<PositionFields>) =>
  write(db().from('positions').update(fields).eq('id', id).select('id'))
export const deletePosition = (id: string) => write(db().from('positions').delete().eq('id', id).select('id'))

export const saveSteps = (position: string, forKinds: RequestKind[], approvers: string[]) =>
  write(db().rpc('set_approval_steps', { p_position: position, p_kinds: forKinds, p_approvers: approvers }))
export const decide = (request: string, approve: boolean, note: string) =>
  write(db().rpc('decide_request', { p_request: request, p_approve: approve, p_note: note }))
