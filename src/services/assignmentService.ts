import type { SupabaseClient } from '@supabase/supabase-js'
import { supabase } from '../lib/supabase'
import type {
  Database,
  DbBrandResourceMode,
  DbEntityStatus,
  DbProcessType,
  ServiceResult,
} from '../types'
import { formatDatabaseError, unwrapSingleRelation } from './supabaseErrors'

export interface AssignmentRecord {
  id: string
  employeeId: string
  employeeCode: string
  employeeName: string
  brandId: string
  brandName: string
  brandResourceMode: DbBrandResourceMode
  processId: string
  processName: string
  processType: DbProcessType
  isPrimary: boolean
  allocationWeight: number
  effectiveFrom: string
  effectiveTo: string | null
  status: DbEntityStatus
  createdAt: string
  updatedAt: string
}

export interface AssignmentMutationInput {
  employeeId: string
  brandId: string
  processId: string
  isPrimary: boolean
  allocationWeight: number
  effectiveFrom: string
  effectiveTo: string | null
  status: DbEntityStatus
}

interface RawAssignmentRow {
  id: string
  employee_id: string
  brand_id: string
  process_id: string
  is_primary: boolean
  allocation_weight: number
  effective_from: string
  effective_to: string | null
  status: DbEntityStatus
  created_at: string
  updated_at: string
  employees?:
    | { id: string; employee_code: string; full_name: string }
    | { id: string; employee_code: string; full_name: string }[]
    | null
  brands?:
    | { id: string; name: string; resource_mode: DbBrandResourceMode }
    | { id: string; name: string; resource_mode: DbBrandResourceMode }[]
    | null
  processes?:
    | { id: string; name: string; process_type: DbProcessType }
    | { id: string; name: string; process_type: DbProcessType }[]
    | null
}

const ASSIGNMENT_SELECT =
  'id, employee_id, brand_id, process_id, is_primary, allocation_weight, effective_from, effective_to, status, created_at, updated_at, employees:employee_id (id, employee_code, full_name), brands:brand_id (id, name, resource_mode), processes:process_id (id, name, process_type)'

function mapAssignmentRow(row: RawAssignmentRow): AssignmentRecord {
  const emp = unwrapSingleRelation(row.employees)
  const brand = unwrapSingleRelation(row.brands)
  const proc = unwrapSingleRelation(row.processes)

  return {
    id: row.id,
    employeeId: row.employee_id,
    employeeCode: emp?.employee_code ?? '—',
    employeeName: emp?.full_name ?? 'Unknown Employee',
    brandId: row.brand_id,
    brandName: brand?.name ?? 'Unknown Brand',
    brandResourceMode: brand?.resource_mode ?? 'multi_resource',
    processId: row.process_id,
    processName: proc?.name ?? 'Unknown Process',
    processType: proc?.process_type ?? 'CUSTOM',
    isPrimary: row.is_primary,
    allocationWeight: Number(row.allocation_weight),
    effectiveFrom: row.effective_from,
    effectiveTo: row.effective_to,
    status: row.status,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  }
}

async function verifyProcessBelongsToBrand(
  processId: string,
  brandId: string,
  client: SupabaseClient<Database>,
): Promise<string | null> {
  const { data, error } = await client
    .from('processes')
    .select('id, brand_id')
    .eq('id', processId)
    .maybeSingle()

  if (error) {
    return formatDatabaseError(
      error,
      'Failed to verify brand-process relationship.',
    )
  }

  if (!data) {
    return 'Selected process does not exist.'
  }

  if (data.brand_id !== brandId) {
    return 'Selected process does not belong to the selected brand.'
  }

  return null
}

/** List all employee-brand-process assignments from Supabase. */
export async function listAssignments(
  client: SupabaseClient<Database> = supabase,
): Promise<ServiceResult<AssignmentRecord[]>> {
  const { data, error } = await client
    .from('assignments')
    .select(ASSIGNMENT_SELECT)
    .order('effective_from', { ascending: false })

  if (error) {
    return {
      data: null,
      error: formatDatabaseError(error, 'Failed to load assignments.'),
    }
  }

  return {
    data: ((data ?? []) as RawAssignmentRow[]).map(mapAssignmentRow),
    error: null,
  }
}

/** Create a validated employee-brand-process assignment in Supabase. */
export async function createAssignment(
  input: AssignmentMutationInput,
  client: SupabaseClient<Database> = supabase,
): Promise<ServiceResult<AssignmentRecord>> {
  const relationError = await verifyProcessBelongsToBrand(
    input.processId,
    input.brandId,
    client,
  )
  if (relationError) {
    return { data: null, error: relationError }
  }

  const { data, error } = await client
    .from('assignments')
    .insert({
      employee_id: input.employeeId,
      brand_id: input.brandId,
      process_id: input.processId,
      is_primary: input.isPrimary,
      allocation_weight: input.allocationWeight,
      effective_from: input.effectiveFrom,
      effective_to: input.effectiveTo,
      status: input.status,
    })
    .select(ASSIGNMENT_SELECT)
    .single()

  if (error || !data) {
    return {
      data: null,
      error: formatDatabaseError(error, 'Failed to create assignment.', {
        assignments_employee_process_effective_unique:
          'This employee is already assigned to that process starting on the same date.',
      }),
    }
  }

  return {
    data: mapAssignmentRow(data as RawAssignmentRow),
    error: null,
  }
}

/** Update an existing employee-brand-process assignment in Supabase. */
export async function updateAssignment(
  assignmentId: string,
  input: AssignmentMutationInput,
  client: SupabaseClient<Database> = supabase,
): Promise<ServiceResult<AssignmentRecord>> {
  const relationError = await verifyProcessBelongsToBrand(
    input.processId,
    input.brandId,
    client,
  )
  if (relationError) {
    return { data: null, error: relationError }
  }

  const { data, error } = await client
    .from('assignments')
    .update({
      employee_id: input.employeeId,
      brand_id: input.brandId,
      process_id: input.processId,
      is_primary: input.isPrimary,
      allocation_weight: input.allocationWeight,
      effective_from: input.effectiveFrom,
      effective_to: input.effectiveTo,
      status: input.status,
    })
    .eq('id', assignmentId)
    .select(ASSIGNMENT_SELECT)
    .single()

  if (error || !data) {
    return {
      data: null,
      error: formatDatabaseError(error, 'Failed to update assignment.', {
        assignments_employee_process_effective_unique:
          'This employee already has an assignment for that process on the selected start date.',
      }),
    }
  }

  return {
    data: mapAssignmentRow(data as RawAssignmentRow),
    error: null,
  }
}

/** Activate or deactivate an assignment in Supabase. */
export async function setAssignmentStatus(
  assignmentId: string,
  status: DbEntityStatus,
  client: SupabaseClient<Database> = supabase,
): Promise<ServiceResult<AssignmentRecord>> {
  const { data, error } = await client
    .from('assignments')
    .update({ status })
    .eq('id', assignmentId)
    .select(ASSIGNMENT_SELECT)
    .single()

  if (error || !data) {
    return {
      data: null,
      error: formatDatabaseError(error, 'Failed to update assignment status.'),
    }
  }

  return {
    data: mapAssignmentRow(data as RawAssignmentRow),
    error: null,
  }
}
