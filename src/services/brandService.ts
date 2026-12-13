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

export interface BrandSummary {
  id: string
  name: string
  category: string | null
  podId: string | null
  podName: string | null
  resourceMode: DbBrandResourceMode
  status: DbEntityStatus
  processCount: number
  assignedEmployeeCount: number
  createdAt: string
  updatedAt: string
}

export interface BrandProcessItem {
  id: string
  name: string
  processType: DbProcessType
  description: string | null
  status: DbEntityStatus
}

export interface BrandAssignedEmployeeItem {
  assignmentId: string
  employeeId: string
  employeeCode: string
  fullName: string
  roleTitle: string
  processId: string
  processName: string
  isPrimary: boolean
  allocationWeight: number
  effectiveFrom: string
  effectiveTo: string | null
  status: DbEntityStatus
}

export interface BrandDetailData {
  brand: BrandSummary
  processes: BrandProcessItem[]
  assignedEmployees: BrandAssignedEmployeeItem[]
}

export interface BrandMutationInput {
  name: string
  category: string | null
  podId: string | null
  resourceMode: DbBrandResourceMode
  status: DbEntityStatus
}

interface RawBrandRow {
  id: string
  name: string
  category: string | null
  pod_id: string | null
  resource_mode: DbBrandResourceMode
  status: DbEntityStatus
  created_at: string
  updated_at: string
  pods?: { id: string; name: string } | { id: string; name: string }[] | null
}

interface RawBrandAssignmentRow {
  id: string
  employee_id: string
  process_id: string
  is_primary: boolean
  allocation_weight: number
  effective_from: string
  effective_to: string | null
  status: DbEntityStatus
  employees?:
    | { id: string; employee_code: string; full_name: string; role_title: string }
    | { id: string; employee_code: string; full_name: string; role_title: string }[]
    | null
  processes?: { id: string; name: string } | { id: string; name: string }[] | null
}

const BRAND_SELECT =
  'id, name, category, pod_id, resource_mode, status, created_at, updated_at, pods:pod_id (id, name)'

function mapBrandRow(
  row: RawBrandRow,
  processCount: number,
  assignedEmployeeCount: number,
): BrandSummary {
  const pod = unwrapSingleRelation(row.pods)
  return {
    id: row.id,
    name: row.name,
    category: row.category,
    podId: row.pod_id,
    podName: pod?.name ?? null,
    resourceMode: row.resource_mode,
    status: row.status,
    processCount,
    assignedEmployeeCount,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  }
}

/** List all brands with process and distinct assigned employee counts. */
export async function listBrands(
  client: SupabaseClient<Database> = supabase,
): Promise<ServiceResult<BrandSummary[]>> {
  const [brandsRes, processesRes, assignmentsRes] = await Promise.all([
    client.from('brands').select(BRAND_SELECT).order('name', { ascending: true }),
    client.from('processes').select('id, brand_id'),
    client.from('assignments').select('brand_id, employee_id, status'),
  ])

  if (brandsRes.error) {
    return {
      data: null,
      error: formatDatabaseError(brandsRes.error, 'Failed to load brands.'),
    }
  }

  const processCounts = new Map<string, number>()
  for (const proc of processesRes.data ?? []) {
    processCounts.set(proc.brand_id, (processCounts.get(proc.brand_id) ?? 0) + 1)
  }

  const employeesByBrand = new Map<string, Set<string>>()
  for (const asg of assignmentsRes.data ?? []) {
    if (asg.status !== 'active') continue
    const set = employeesByBrand.get(asg.brand_id) ?? new Set<string>()
    set.add(asg.employee_id)
    employeesByBrand.set(asg.brand_id, set)
  }

  const brands = ((brandsRes.data ?? []) as RawBrandRow[]).map((row) =>
    mapBrandRow(
      row,
      processCounts.get(row.id) ?? 0,
      employeesByBrand.get(row.id)?.size ?? 0,
    ),
  )

  return { data: brands, error: null }
}

/** Fetch full brand details including processes handled and assigned employees. */
export async function getBrandDetail(
  brandId: string,
  client: SupabaseClient<Database> = supabase,
): Promise<ServiceResult<BrandDetailData>> {
  const [brandRes, processesRes, assignmentsRes] = await Promise.all([
    client.from('brands').select(BRAND_SELECT).eq('id', brandId).maybeSingle(),
    client
      .from('processes')
      .select('id, name, process_type, description, status')
      .eq('brand_id', brandId)
      .order('name', { ascending: true }),
    client
      .from('assignments')
      .select(
        'id, employee_id, process_id, is_primary, allocation_weight, effective_from, effective_to, status, employees:employee_id (id, employee_code, full_name, role_title), processes:process_id (id, name)',
      )
      .eq('brand_id', brandId)
      .order('is_primary', { ascending: false }),
  ])

  if (brandRes.error) {
    return {
      data: null,
      error: formatDatabaseError(brandRes.error, 'Failed to load brand details.'),
    }
  }

  if (!brandRes.data) {
    return { data: null, error: 'Brand not found.' }
  }

  if (processesRes.error) {
    return {
      data: null,
      error: formatDatabaseError(
        processesRes.error,
        'Failed to load brand processes.',
      ),
    }
  }

  if (assignmentsRes.error) {
    return {
      data: null,
      error: formatDatabaseError(
        assignmentsRes.error,
        'Failed to load assigned employees.',
      ),
    }
  }

  const processes: BrandProcessItem[] = (processesRes.data ?? []).map((proc) => ({
    id: proc.id,
    name: proc.name,
    processType: proc.process_type,
    description: proc.description,
    status: proc.status,
  }))

  const assignedEmployees: BrandAssignedEmployeeItem[] = (
    (assignmentsRes.data ?? []) as RawBrandAssignmentRow[]
  ).map((row) => {
    const emp = unwrapSingleRelation(row.employees)
    const proc = unwrapSingleRelation(row.processes)
    return {
      assignmentId: row.id,
      employeeId: row.employee_id,
      employeeCode: emp?.employee_code ?? '—',
      fullName: emp?.full_name ?? 'Unknown Employee',
      roleTitle: emp?.role_title ?? '',
      processId: row.process_id,
      processName: proc?.name ?? 'Unknown Process',
      isPrimary: row.is_primary,
      allocationWeight: Number(row.allocation_weight),
      effectiveFrom: row.effective_from,
      effectiveTo: row.effective_to,
      status: row.status,
    }
  })

  const uniqueActiveEmployees = new Set(
    assignedEmployees
      .filter((item) => item.status === 'active')
      .map((item) => item.employeeId),
  )

  return {
    data: {
      brand: mapBrandRow(
        brandRes.data as RawBrandRow,
        processes.length,
        uniqueActiveEmployees.size,
      ),
      processes,
      assignedEmployees,
    },
    error: null,
  }
}

/** Create a new brand record in Supabase. */
export async function createBrand(
  input: BrandMutationInput,
  client: SupabaseClient<Database> = supabase,
): Promise<ServiceResult<BrandSummary>> {
  const { data, error } = await client
    .from('brands')
    .insert({
      name: input.name,
      category: input.category,
      pod_id: input.podId,
      resource_mode: input.resourceMode,
      status: input.status,
    })
    .select(BRAND_SELECT)
    .single()

  if (error || !data) {
    return {
      data: null,
      error: formatDatabaseError(error, 'Failed to create brand.', {
        brands_name_key: 'A brand with this name already exists.',
      }),
    }
  }

  return {
    data: mapBrandRow(data as RawBrandRow, 0, 0),
    error: null,
  }
}

/** Update an existing brand record in Supabase. */
export async function updateBrand(
  brandId: string,
  input: BrandMutationInput,
  client: SupabaseClient<Database> = supabase,
): Promise<ServiceResult<BrandSummary>> {
  const { data, error } = await client
    .from('brands')
    .update({
      name: input.name,
      category: input.category,
      pod_id: input.podId,
      resource_mode: input.resourceMode,
      status: input.status,
    })
    .eq('id', brandId)
    .select(BRAND_SELECT)
    .single()

  if (error || !data) {
    return {
      data: null,
      error: formatDatabaseError(error, 'Failed to update brand.', {
        brands_name_key: 'A brand with this name already exists.',
      }),
    }
  }

  return {
    data: mapBrandRow(data as RawBrandRow, 0, 0),
    error: null,
  }
}

/** Activate or deactivate a brand in Supabase. */
export async function setBrandStatus(
  brandId: string,
  status: DbEntityStatus,
  client: SupabaseClient<Database> = supabase,
): Promise<ServiceResult<BrandSummary>> {
  const { data, error } = await client
    .from('brands')
    .update({ status })
    .eq('id', brandId)
    .select(BRAND_SELECT)
    .single()

  if (error || !data) {
    return {
      data: null,
      error: formatDatabaseError(error, 'Failed to update brand status.'),
    }
  }

  return {
    data: mapBrandRow(data as RawBrandRow, 0, 0),
    error: null,
  }
}
