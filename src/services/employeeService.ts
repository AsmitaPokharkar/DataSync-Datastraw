import type { SupabaseClient } from '@supabase/supabase-js'
import { supabase } from '../lib/supabase'
import type {
  Database,
  DbAvailabilityType,
  DbBrandResourceMode,
  DbEntityStatus,
  ServiceResult,
} from '../types'

export interface PodOption {
  id: string
  name: string
  status: DbEntityStatus
}

export interface EmployeeRecord {
  id: string
  employeeCode: string
  fullName: string
  email: string
  phone: string | null
  podId: string | null
  podName: string | null
  roleTitle: string
  status: DbEntityStatus
  createdAt: string
  updatedAt: string
}

export interface EmployeeAssignmentDetail {
  id: string
  brandId: string
  brandName: string
  resourceMode: DbBrandResourceMode
  processId: string
  processName: string
  isPrimary: boolean
  allocationWeight: number
  effectiveFrom: string
  effectiveTo: string | null
  status: DbEntityStatus
}

export interface EmployeeAvailabilityDetail {
  id: string
  dayOfWeek: number | null
  specificDate: string | null
  availabilityType: DbAvailabilityType
  isMandatory: boolean
  preferredStart: string | null
  preferredEnd: string | null
  effectiveFrom: string
  effectiveTo: string | null
  notes: string | null
}

export interface EmployeeProfileData {
  employee: EmployeeRecord
  assignments: EmployeeAssignmentDetail[]
  weeklyOffs: EmployeeAvailabilityDetail[]
  availability: EmployeeAvailabilityDetail[]
}

export interface EmployeeMutationInput {
  employeeCode: string
  fullName: string
  email: string
  phone: string | null
  podId: string | null
  roleTitle: string
  status: DbEntityStatus
}

export interface EmployeeListFilters {
  search?: string
  status?: 'all' | DbEntityStatus
  podId?: string
}

interface RawEmployeeWithPod {
  id: string
  employee_code: string
  full_name: string
  email: string
  phone: string | null
  pod_id: string | null
  role_title: string
  status: DbEntityStatus
  created_at: string
  updated_at: string
  pods?: { id: string; name: string } | { id: string; name: string }[] | null
}

interface RawAssignmentRow {
  id: string
  brand_id: string
  process_id: string
  is_primary: boolean
  allocation_weight: number
  effective_from: string
  effective_to: string | null
  status: DbEntityStatus
  brands?:
    | { id: string; name: string; resource_mode: DbBrandResourceMode }
    | { id: string; name: string; resource_mode: DbBrandResourceMode }[]
    | null
  processes?: { id: string; name: string } | { id: string; name: string }[] | null
}

function unwrapSingle<T>(value: T | T[] | null | undefined): T | null {
  if (!value) return null
  return Array.isArray(value) ? (value[0] ?? null) : value
}

function mapEmployeeRow(row: RawEmployeeWithPod): EmployeeRecord {
  const pod = unwrapSingle(row.pods)
  return {
    id: row.id,
    employeeCode: row.employee_code,
    fullName: row.full_name,
    email: row.email,
    phone: row.phone,
    podId: row.pod_id,
    podName: pod?.name ?? null,
    roleTitle: row.role_title,
    status: row.status,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  }
}

function formatSupabaseError(
  error: { code?: string; message: string },
  fallback: string,
): string {
  if (error.code === '23505') {
    if (error.message.includes('employee_code')) {
      return 'An employee with this employee code already exists.'
    }
    if (error.message.includes('email')) {
      return 'An employee with this email address already exists.'
    }
    return 'A duplicate employee record already exists.'
  }
  if (
    error.code === 'PGRST205' ||
    error.code === '42P01' ||
    error.message.toLowerCase().includes('schema cache')
  ) {
    return 'Database tables are not migrated yet. Apply the SQL migrations in supabase/migrations/ first.'
  }
  return error.message || fallback
}

const EMPLOYEE_SELECT =
  'id, employee_code, full_name, email, phone, pod_id, role_title, status, created_at, updated_at, pods:pod_id (id, name)'

/** Fetch all pods available for employee assignment and filtering. */
export async function listPods(
  client: SupabaseClient<Database> = supabase,
): Promise<ServiceResult<PodOption[]>> {
  const { data, error } = await client
    .from('pods')
    .select('id, name, status')
    .order('name', { ascending: true })

  if (error) {
    return {
      data: null,
      error: formatSupabaseError(error, 'Failed to load pods.'),
    }
  }

  return {
    data: (data ?? []).map((row) => ({
      id: row.id,
      name: row.name,
      status: row.status,
    })),
    error: null,
  }
}

/** List employees from Supabase with optional status, pod, and search filters. */
export async function listEmployees(
  filters: EmployeeListFilters = {},
  client: SupabaseClient<Database> = supabase,
): Promise<ServiceResult<EmployeeRecord[]>> {
  let query = client
    .from('employees')
    .select(EMPLOYEE_SELECT)
    .order('full_name', { ascending: true })

  if (filters.status && filters.status !== 'all') {
    query = query.eq('status', filters.status)
  }

  if (filters.podId && filters.podId !== 'all') {
    if (filters.podId === 'unassigned') {
      query = query.is('pod_id', null)
    } else {
      query = query.eq('pod_id', filters.podId)
    }
  }

  const { data, error } = await query

  if (error) {
    return {
      data: null,
      error: formatSupabaseError(error, 'Failed to load employees.'),
    }
  }

  let mapped = ((data ?? []) as RawEmployeeWithPod[]).map(mapEmployeeRow)

  const search = filters.search?.trim().toLowerCase()
  if (search) {
    mapped = mapped.filter(
      (emp) =>
        emp.fullName.toLowerCase().includes(search) ||
        emp.employeeCode.toLowerCase().includes(search) ||
        emp.email.toLowerCase().includes(search) ||
        (emp.phone ?? '').toLowerCase().includes(search) ||
        emp.roleTitle.toLowerCase().includes(search) ||
        (emp.podName ?? '').toLowerCase().includes(search),
    )
  }

  return { data: mapped, error: null }
}

/** Fetch a single employee record by ID. */
export async function getEmployeeById(
  employeeId: string,
  client: SupabaseClient<Database> = supabase,
): Promise<ServiceResult<EmployeeRecord>> {
  const { data, error } = await client
    .from('employees')
    .select(EMPLOYEE_SELECT)
    .eq('id', employeeId)
    .maybeSingle()

  if (error) {
    return {
      data: null,
      error: formatSupabaseError(error, 'Failed to load employee details.'),
    }
  }

  if (!data) {
    return { data: null, error: 'Employee not found.' }
  }

  return {
    data: mapEmployeeRow(data as RawEmployeeWithPod),
    error: null,
  }
}

/** Fetch full employee profile including assigned brands/processes, weekly offs, and availability. */
export async function getEmployeeProfile(
  employeeId: string,
  client: SupabaseClient<Database> = supabase,
): Promise<ServiceResult<EmployeeProfileData>> {
  const [employeeRes, assignmentsRes, availabilityRes] = await Promise.all([
    getEmployeeById(employeeId, client),
    client
      .from('assignments')
      .select(
        'id, brand_id, process_id, is_primary, allocation_weight, effective_from, effective_to, status, brands:brand_id (id, name, resource_mode), processes:process_id (id, name)',
      )
      .eq('employee_id', employeeId)
      .order('is_primary', { ascending: false }),
    client
      .from('employee_availability')
      .select(
        'id, day_of_week, specific_date, availability_type, is_mandatory, preferred_start, preferred_end, effective_from, effective_to, notes',
      )
      .eq('employee_id', employeeId)
      .order('day_of_week', { ascending: true }),
  ])

  if (employeeRes.error || !employeeRes.data) {
    return {
      data: null,
      error: employeeRes.error ?? 'Employee not found.',
    }
  }

  if (assignmentsRes.error) {
    return {
      data: null,
      error: formatSupabaseError(
        assignmentsRes.error,
        'Failed to load assigned brands and processes.',
      ),
    }
  }

  if (availabilityRes.error) {
    return {
      data: null,
      error: formatSupabaseError(
        availabilityRes.error,
        'Failed to load employee availability.',
      ),
    }
  }

  const assignments: EmployeeAssignmentDetail[] = (
    (assignmentsRes.data ?? []) as RawAssignmentRow[]
  ).map((row) => {
    const brand = unwrapSingle(row.brands)
    const proc = unwrapSingle(row.processes)
    return {
      id: row.id,
      brandId: row.brand_id,
      brandName: brand?.name ?? 'Unknown Brand',
      resourceMode: brand?.resource_mode ?? 'multi_resource',
      processId: row.process_id,
      processName: proc?.name ?? 'Unknown Process',
      isPrimary: row.is_primary,
      allocationWeight: Number(row.allocation_weight),
      effectiveFrom: row.effective_from,
      effectiveTo: row.effective_to,
      status: row.status,
    }
  })

  const availability: EmployeeAvailabilityDetail[] = (
    availabilityRes.data ?? []
  ).map((row) => ({
    id: row.id,
    dayOfWeek: row.day_of_week,
    specificDate: row.specific_date,
    availabilityType: row.availability_type,
    isMandatory: row.is_mandatory,
    preferredStart: row.preferred_start,
    preferredEnd: row.preferred_end,
    effectiveFrom: row.effective_from,
    effectiveTo: row.effective_to,
    notes: row.notes,
  }))

  const weeklyOffs = availability.filter(
    (item) => item.availabilityType === 'WEEKLY_OFF',
  )

  return {
    data: {
      employee: employeeRes.data,
      assignments,
      weeklyOffs,
      availability,
    },
    error: null,
  }
}

/** Insert a new employee record into Supabase. */
export async function createEmployee(
  input: EmployeeMutationInput,
  client: SupabaseClient<Database> = supabase,
): Promise<ServiceResult<EmployeeRecord>> {
  const { data, error } = await client
    .from('employees')
    .insert({
      employee_code: input.employeeCode,
      full_name: input.fullName,
      email: input.email,
      phone: input.phone,
      pod_id: input.podId,
      role_title: input.roleTitle,
      status: input.status,
    })
    .select(EMPLOYEE_SELECT)
    .single()

  if (error || !data) {
    return {
      data: null,
      error: error
        ? formatSupabaseError(error, 'Failed to create employee.')
        : 'Failed to create employee.',
    }
  }

  return {
    data: mapEmployeeRow(data as RawEmployeeWithPod),
    error: null,
  }
}

/** Update an existing employee record in Supabase. */
export async function updateEmployee(
  employeeId: string,
  input: EmployeeMutationInput,
  client: SupabaseClient<Database> = supabase,
): Promise<ServiceResult<EmployeeRecord>> {
  const { data, error } = await client
    .from('employees')
    .update({
      employee_code: input.employeeCode,
      full_name: input.fullName,
      email: input.email,
      phone: input.phone,
      pod_id: input.podId,
      role_title: input.roleTitle,
      status: input.status,
    })
    .eq('id', employeeId)
    .select(EMPLOYEE_SELECT)
    .single()

  if (error || !data) {
    return {
      data: null,
      error: error
        ? formatSupabaseError(error, 'Failed to update employee.')
        : 'Employee not found.',
    }
  }

  return {
    data: mapEmployeeRow(data as RawEmployeeWithPod),
    error: null,
  }
}

/** Update an employee's active/inactive status in Supabase. */
export async function setEmployeeStatus(
  employeeId: string,
  status: DbEntityStatus,
  client: SupabaseClient<Database> = supabase,
): Promise<ServiceResult<EmployeeRecord>> {
  const { data, error } = await client
    .from('employees')
    .update({ status })
    .eq('id', employeeId)
    .select(EMPLOYEE_SELECT)
    .single()

  if (error || !data) {
    return {
      data: null,
      error: error
        ? formatSupabaseError(error, 'Failed to update employee status.')
        : 'Employee not found.',
    }
  }

  return {
    data: mapEmployeeRow(data as RawEmployeeWithPod),
    error: null,
  }
}

/** Deactivate an employee (sets status = 'inactive' in Supabase). */
export function deactivateEmployee(
  employeeId: string,
  client: SupabaseClient<Database> = supabase,
): Promise<ServiceResult<EmployeeRecord>> {
  return setEmployeeStatus(employeeId, 'inactive', client)
}
