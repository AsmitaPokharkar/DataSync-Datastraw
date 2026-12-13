import type { SupabaseClient } from '@supabase/supabase-js'
import { supabase } from '../lib/supabase'
import type {
  Database,
  DbLeaveStatus,
  DbLeaveType,
  ServiceResult,
} from '../types'
import { formatDatabaseError, unwrapSingleRelation } from './supabaseErrors'

export interface LeaveRequestRecord {
  id: string
  employeeId: string
  employeeCode: string
  employeeName: string
  leaveType: DbLeaveType
  startDate: string
  endDate: string
  status: DbLeaveStatus
  reason: string | null
  reviewedBy: string | null
  reviewedAt: string | null
  createdAt: string
  updatedAt: string
}

export interface LeaveRequestMutationInput {
  employeeId: string
  leaveType: DbLeaveType
  startDate: string
  endDate: string
  reason: string | null
}

interface RawLeaveRow {
  id: string
  employee_id: string
  leave_type: DbLeaveType
  start_date: string
  end_date: string
  status: DbLeaveStatus
  reason: string | null
  reviewed_by: string | null
  reviewed_at: string | null
  created_at: string
  updated_at: string
  employees?:
    | { id: string; employee_code: string; full_name: string }
    | { id: string; employee_code: string; full_name: string }[]
    | null
}

const LEAVE_SELECT =
  'id, employee_id, leave_type, start_date, end_date, status, reason, reviewed_by, reviewed_at, created_at, updated_at, employees:employee_id (id, employee_code, full_name)'

function mapLeaveRow(row: RawLeaveRow): LeaveRequestRecord {
  const emp = unwrapSingleRelation(row.employees)
  return {
    id: row.id,
    employeeId: row.employee_id,
    employeeCode: emp?.employee_code ?? '—',
    employeeName: emp?.full_name ?? 'Unknown Employee',
    leaveType: row.leave_type,
    startDate: row.start_date,
    endDate: row.end_date,
    status: row.status,
    reason: row.reason,
    reviewedBy: row.reviewed_by,
    reviewedAt: row.reviewed_at,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  }
}

/** List all planned, approved, rejected, and comp-off leave requests. */
export async function listLeaveRequests(
  client: SupabaseClient<Database> = supabase,
): Promise<ServiceResult<LeaveRequestRecord[]>> {
  const { data, error } = await client
    .from('leave_requests')
    .select(LEAVE_SELECT)
    .order('start_date', { ascending: false })

  if (error) {
    return {
      data: null,
      error: formatDatabaseError(error, 'Failed to load leave requests.'),
    }
  }

  return {
    data: ((data ?? []) as RawLeaveRow[]).map(mapLeaveRow),
    error: null,
  }
}

/** Submit a new leave or comp-off request (defaults to pending). */
export async function createLeaveRequest(
  input: LeaveRequestMutationInput,
  client: SupabaseClient<Database> = supabase,
): Promise<ServiceResult<LeaveRequestRecord>> {
  const { data, error } = await client
    .from('leave_requests')
    .insert({
      employee_id: input.employeeId,
      leave_type: input.leaveType,
      start_date: input.startDate,
      end_date: input.endDate,
      status: 'pending',
      reason: input.reason,
    })
    .select(LEAVE_SELECT)
    .single()

  if (error || !data) {
    return {
      data: null,
      error: formatDatabaseError(error, 'Failed to create leave request.'),
    }
  }

  return {
    data: mapLeaveRow(data as RawLeaveRow),
    error: null,
  }
}

/** Approve or reject a pending leave or comp-off request. */
export async function reviewLeaveRequest(
  leaveId: string,
  decision: 'approved' | 'rejected',
  reviewerUserId: string | null = null,
  client: SupabaseClient<Database> = supabase,
): Promise<ServiceResult<LeaveRequestRecord>> {
  const { data, error } = await client
    .from('leave_requests')
    .update({
      status: decision,
      reviewed_by: reviewerUserId,
      reviewed_at: new Date().toISOString(),
    })
    .eq('id', leaveId)
    .select(LEAVE_SELECT)
    .single()

  if (error || !data) {
    return {
      data: null,
      error: formatDatabaseError(
        error,
        `Failed to mark leave request as ${decision}.`,
      ),
    }
  }

  return {
    data: mapLeaveRow(data as RawLeaveRow),
    error: null,
  }
}

/** Cancel a leave request without deleting historical records. */
export async function cancelLeaveRequest(
  leaveId: string,
  client: SupabaseClient<Database> = supabase,
): Promise<ServiceResult<LeaveRequestRecord>> {
  const { data, error } = await client
    .from('leave_requests')
    .update({ status: 'cancelled' })
    .eq('id', leaveId)
    .select(LEAVE_SELECT)
    .single()

  if (error || !data) {
    return {
      data: null,
      error: formatDatabaseError(error, 'Failed to cancel leave request.'),
    }
  }

  return {
    data: mapLeaveRow(data as RawLeaveRow),
    error: null,
  }
}
