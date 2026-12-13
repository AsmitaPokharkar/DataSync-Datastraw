import type { SupabaseClient } from '@supabase/supabase-js'
import { supabase } from '../lib/supabase'
import type {
  Database,
  DbEntityStatus,
  DbOperatingCalendarMode,
  DbProcessType,
  ServiceResult,
} from '../types'
import { formatDatabaseError, unwrapSingleRelation } from './supabaseErrors'

export interface ProcessSummary {
  id: string
  brandId: string
  brandName: string
  name: string
  processType: DbProcessType
  operatingCalendarMode: DbOperatingCalendarMode
  holidayCalendar: string
  description: string | null
  status: DbEntityStatus
  assignedEmployeeCount: number
  createdAt: string
  updatedAt: string
}

export interface ProcessAssignedEmployee {
  assignmentId: string
  employeeId: string
  employeeCode: string
  fullName: string
  roleTitle: string
  isPrimary: boolean
  allocationWeight: number
  effectiveFrom: string
  effectiveTo: string | null
  status: DbEntityStatus
}

export interface ProcessDetailData {
  process: ProcessSummary
  assignedEmployees: ProcessAssignedEmployee[]
}

export interface ProcessMutationInput {
  brandId: string
  name: string
  processType: DbProcessType
  operatingCalendarMode?: DbOperatingCalendarMode
  holidayCalendar?: string
  description: string | null
  status: DbEntityStatus
}

interface RawProcessRow {
  id: string
  brand_id: string
  name: string
  process_type: DbProcessType
  operating_calendar_mode?: DbOperatingCalendarMode
  holiday_calendar?: string
  description: string | null
  status: DbEntityStatus
  created_at: string
  updated_at: string
  brands?: { id: string; name: string } | { id: string; name: string }[] | null
}

interface RawProcessAssignmentRow {
  id: string
  employee_id: string
  is_primary: boolean
  allocation_weight: number
  effective_from: string
  effective_to: string | null
  status: DbEntityStatus
  employees?:
    | { id: string; employee_code: string; full_name: string; role_title: string }
    | { id: string; employee_code: string; full_name: string; role_title: string }[]
    | null
}

const PROCESS_SELECT =
  'id, brand_id, name, process_type, operating_calendar_mode, holiday_calendar, description, status, created_at, updated_at, brands:brand_id (id, name)'

function mapProcessRow(
  row: RawProcessRow,
  assignedEmployeeCount: number,
): ProcessSummary {
  const brand = unwrapSingleRelation(row.brands)
  return {
    id: row.id,
    brandId: row.brand_id,
    brandName: brand?.name ?? 'Unknown Brand',
    name: row.name,
    processType: row.process_type,
    operatingCalendarMode: row.operating_calendar_mode ?? 'EXCEPT_HOLIDAYS',
    holidayCalendar: row.holiday_calendar ?? 'GLOBAL',
    description: row.description,
    status: row.status,
    assignedEmployeeCount,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  }
}

/** List all processes joined with parent brand and assigned employee counts. */
export async function listProcesses(
  client: SupabaseClient<Database> = supabase,
): Promise<ServiceResult<ProcessSummary[]>> {
  const [processesRes, assignmentsRes] = await Promise.all([
    client
      .from('processes')
      .select(PROCESS_SELECT)
      .order('name', { ascending: true }),
    client.from('assignments').select('process_id, employee_id, status'),
  ])

  if (processesRes.error) {
    return {
      data: null,
      error: formatDatabaseError(
        processesRes.error,
        'Failed to load processes.',
      ),
    }
  }

  const employeesByProcess = new Map<string, Set<string>>()
  for (const asg of assignmentsRes.data ?? []) {
    if (asg.status !== 'active') continue
    const set = employeesByProcess.get(asg.process_id) ?? new Set<string>()
    set.add(asg.employee_id)
    employeesByProcess.set(asg.process_id, set)
  }

  const processes = ((processesRes.data ?? []) as RawProcessRow[]).map((row) =>
    mapProcessRow(row, employeesByProcess.get(row.id)?.size ?? 0),
  )

  return { data: processes, error: null }
}

/** Fetch process details along with all employees assigned to this process. */
export async function getProcessDetail(
  processId: string,
  client: SupabaseClient<Database> = supabase,
): Promise<ServiceResult<ProcessDetailData>> {
  const [processRes, assignmentsRes] = await Promise.all([
    client
      .from('processes')
      .select(PROCESS_SELECT)
      .eq('id', processId)
      .maybeSingle(),
    client
      .from('assignments')
      .select(
        'id, employee_id, is_primary, allocation_weight, effective_from, effective_to, status, employees:employee_id (id, employee_code, full_name, role_title)',
      )
      .eq('process_id', processId)
      .order('is_primary', { ascending: false }),
  ])

  if (processRes.error) {
    return {
      data: null,
      error: formatDatabaseError(
        processRes.error,
        'Failed to load process details.',
      ),
    }
  }

  if (!processRes.data) {
    return { data: null, error: 'Process not found.' }
  }

  if (assignmentsRes.error) {
    return {
      data: null,
      error: formatDatabaseError(
        assignmentsRes.error,
        'Failed to load process assignments.',
      ),
    }
  }

  const assignedEmployees: ProcessAssignedEmployee[] = (
    (assignmentsRes.data ?? []) as RawProcessAssignmentRow[]
  ).map((row) => {
    const emp = unwrapSingleRelation(row.employees)
    return {
      assignmentId: row.id,
      employeeId: row.employee_id,
      employeeCode: emp?.employee_code ?? '—',
      fullName: emp?.full_name ?? 'Unknown Employee',
      roleTitle: emp?.role_title ?? '',
      isPrimary: row.is_primary,
      allocationWeight: Number(row.allocation_weight),
      effectiveFrom: row.effective_from,
      effectiveTo: row.effective_to,
      status: row.status,
    }
  })

  const uniqueActive = new Set(
    assignedEmployees
      .filter((item) => item.status === 'active')
      .map((item) => item.employeeId),
  )

  return {
    data: {
      process: mapProcessRow(
        processRes.data as RawProcessRow,
        uniqueActive.size,
      ),
      assignedEmployees,
    },
    error: null,
  }
}

/** Create a new process for a brand in Supabase. */
export async function createProcess(
  input: ProcessMutationInput,
  client: SupabaseClient<Database> = supabase,
): Promise<ServiceResult<ProcessSummary>> {
  const { data, error } = await client
    .from('processes')
    .insert({
      brand_id: input.brandId,
      name: input.name,
      process_type: input.processType,
      operating_calendar_mode: input.operatingCalendarMode ?? 'EXCEPT_HOLIDAYS',
      holiday_calendar: input.holidayCalendar ?? 'GLOBAL',
      description: input.description,
      status: input.status,
    })
    .select(PROCESS_SELECT)
    .single()

  if (error || !data) {
    return {
      data: null,
      error: formatDatabaseError(error, 'Failed to create process.', {
        processes_brand_name_unique:
          'A process with this name already exists for the selected brand.',
      }),
    }
  }

  return {
    data: mapProcessRow(data as RawProcessRow, 0),
    error: null,
  }
}

/** Update an existing process in Supabase. */
export async function updateProcess(
  processId: string,
  input: ProcessMutationInput,
  client: SupabaseClient<Database> = supabase,
): Promise<ServiceResult<ProcessSummary>> {
  const { data, error } = await client
    .from('processes')
    .update({
      brand_id: input.brandId,
      name: input.name,
      process_type: input.processType,
      operating_calendar_mode: input.operatingCalendarMode ?? 'EXCEPT_HOLIDAYS',
      holiday_calendar: input.holidayCalendar ?? 'GLOBAL',
      description: input.description,
      status: input.status,
    })
    .eq('id', processId)
    .select(PROCESS_SELECT)
    .single()

  if (error || !data) {
    return {
      data: null,
      error: formatDatabaseError(error, 'Failed to update process.', {
        processes_brand_name_unique:
          'A process with this name already exists for the selected brand.',
      }),
    }
  }

  return {
    data: mapProcessRow(data as RawProcessRow, 0),
    error: null,
  }
}
