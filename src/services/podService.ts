import type { SupabaseClient } from '@supabase/supabase-js'
import { supabase } from '../lib/supabase'
import type {
  Database,
  DbBrandResourceMode,
  DbEntityStatus,
  ServiceResult,
} from '../types'
import { formatDatabaseError, unwrapSingleRelation } from './supabaseErrors'

export interface PodSummary {
  id: string
  name: string
  description: string | null
  leadEmployeeId: string | null
  leadName: string | null
  status: DbEntityStatus
  memberCount: number
  brandCount: number
  createdAt: string
  updatedAt: string
}

export interface PodMemberItem {
  id: string
  employeeCode: string
  fullName: string
  email: string
  roleTitle: string
  status: DbEntityStatus
}

export interface PodBrandItem {
  id: string
  name: string
  resourceMode: DbBrandResourceMode
  status: DbEntityStatus
}

export interface PodDetailData {
  pod: PodSummary
  members: PodMemberItem[]
  brands: PodBrandItem[]
}

export interface PodMutationInput {
  name: string
  description: string | null
  leadEmployeeId: string | null
  status: DbEntityStatus
}

interface RawPodRow {
  id: string
  name: string
  description: string | null
  lead_employee_id: string | null
  status: DbEntityStatus
  created_at: string
  updated_at: string
  lead?: { id: string; full_name: string } | { id: string; full_name: string }[] | null
}

const POD_SELECT =
  'id, name, description, lead_employee_id, status, created_at, updated_at, lead:lead_employee_id (id, full_name)'

function mapPodRow(
  row: RawPodRow,
  memberCount: number,
  brandCount: number,
): PodSummary {
  const lead = unwrapSingleRelation(row.lead)
  return {
    id: row.id,
    name: row.name,
    description: row.description,
    leadEmployeeId: row.lead_employee_id,
    leadName: lead?.full_name ?? null,
    status: row.status,
    memberCount,
    brandCount,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  }
}

/** List all pods along with member and brand counts from Supabase. */
export async function listPodsWithStats(
  client: SupabaseClient<Database> = supabase,
): Promise<ServiceResult<PodSummary[]>> {
  const [podsRes, employeesRes, brandsRes] = await Promise.all([
    client.from('pods').select(POD_SELECT).order('name', { ascending: true }),
    client.from('employees').select('id, pod_id'),
    client.from('brands').select('id, pod_id'),
  ])

  if (podsRes.error) {
    return {
      data: null,
      error: formatDatabaseError(podsRes.error, 'Failed to load pods.'),
    }
  }

  const memberCounts = new Map<string, number>()
  for (const emp of employeesRes.data ?? []) {
    if (emp.pod_id) {
      memberCounts.set(emp.pod_id, (memberCounts.get(emp.pod_id) ?? 0) + 1)
    }
  }

  const brandCounts = new Map<string, number>()
  for (const brand of brandsRes.data ?? []) {
    if (brand.pod_id) {
      brandCounts.set(brand.pod_id, (brandCounts.get(brand.pod_id) ?? 0) + 1)
    }
  }

  const pods = ((podsRes.data ?? []) as RawPodRow[]).map((row) =>
    mapPodRow(
      row,
      memberCounts.get(row.id) ?? 0,
      brandCounts.get(row.id) ?? 0,
    ),
  )

  return { data: pods, error: null }
}

/** Fetch full pod detail including assigned member employees and linked brands. */
export async function getPodDetail(
  podId: string,
  client: SupabaseClient<Database> = supabase,
): Promise<ServiceResult<PodDetailData>> {
  const [podRes, membersRes, brandsRes] = await Promise.all([
    client.from('pods').select(POD_SELECT).eq('id', podId).maybeSingle(),
    client
      .from('employees')
      .select('id, employee_code, full_name, email, role_title, status')
      .eq('pod_id', podId)
      .order('full_name', { ascending: true }),
    client
      .from('brands')
      .select('id, name, resource_mode, status')
      .eq('pod_id', podId)
      .order('name', { ascending: true }),
  ])

  if (podRes.error) {
    return {
      data: null,
      error: formatDatabaseError(podRes.error, 'Failed to load pod details.'),
    }
  }

  if (!podRes.data) {
    return { data: null, error: 'Pod not found.' }
  }

  if (membersRes.error) {
    return {
      data: null,
      error: formatDatabaseError(membersRes.error, 'Failed to load pod members.'),
    }
  }

  if (brandsRes.error) {
    return {
      data: null,
      error: formatDatabaseError(brandsRes.error, 'Failed to load pod brands.'),
    }
  }

  const members: PodMemberItem[] = (membersRes.data ?? []).map((emp) => ({
    id: emp.id,
    employeeCode: emp.employee_code,
    fullName: emp.full_name,
    email: emp.email,
    roleTitle: emp.role_title,
    status: emp.status,
  }))

  const brands: PodBrandItem[] = (brandsRes.data ?? []).map((brand) => ({
    id: brand.id,
    name: brand.name,
    resourceMode: brand.resource_mode,
    status: brand.status,
  }))

  return {
    data: {
      pod: mapPodRow(podRes.data as RawPodRow, members.length, brands.length),
      members,
      brands,
    },
    error: null,
  }
}

/** Create a new pod and optionally assign initial employees to it. */
export async function createPod(
  input: PodMutationInput,
  memberEmployeeIds: readonly string[] = [],
  client: SupabaseClient<Database> = supabase,
): Promise<ServiceResult<PodSummary>> {
  const { data, error } = await client
    .from('pods')
    .insert({
      name: input.name,
      description: input.description,
      lead_employee_id: input.leadEmployeeId,
      status: input.status,
    })
    .select(POD_SELECT)
    .single()

  if (error || !data) {
    return {
      data: null,
      error: formatDatabaseError(error, 'Failed to create pod.', {
        pods_name_key: 'A pod with this name already exists.',
      }),
    }
  }

  const idsToAssign = new Set(memberEmployeeIds)
  if (input.leadEmployeeId) {
    idsToAssign.add(input.leadEmployeeId)
  }

  if (idsToAssign.size > 0) {
    const assignRes = await addEmployeesToPod(
      data.id,
      Array.from(idsToAssign),
      client,
    )
    if (assignRes.error) {
      return { data: null, error: assignRes.error }
    }
  }

  return {
    data: mapPodRow(data as RawPodRow, idsToAssign.size, 0),
    error: null,
  }
}

/** Update an existing pod's metadata and pod lead. */
export async function updatePod(
  podId: string,
  input: PodMutationInput,
  client: SupabaseClient<Database> = supabase,
): Promise<ServiceResult<PodSummary>> {
  const { data, error } = await client
    .from('pods')
    .update({
      name: input.name,
      description: input.description,
      lead_employee_id: input.leadEmployeeId,
      status: input.status,
    })
    .eq('id', podId)
    .select(POD_SELECT)
    .single()

  if (error || !data) {
    return {
      data: null,
      error: formatDatabaseError(error, 'Failed to update pod.', {
        pods_name_key: 'A pod with this name already exists.',
      }),
    }
  }

  return {
    data: mapPodRow(data as RawPodRow, 0, 0),
    error: null,
  }
}

/** Add selected employees to a pod by setting employees.pod_id. */
export async function addEmployeesToPod(
  podId: string,
  employeeIds: readonly string[],
  client: SupabaseClient<Database> = supabase,
): Promise<ServiceResult<number>> {
  if (employeeIds.length === 0) {
    return { data: 0, error: null }
  }

  const { data, error } = await client
    .from('employees')
    .update({ pod_id: podId })
    .in('id', [...employeeIds])
    .select('id')

  if (error) {
    return {
      data: null,
      error: formatDatabaseError(error, 'Failed to add employees to pod.'),
    }
  }

  return { data: data?.length ?? employeeIds.length, error: null }
}

/** Remove an employee from a pod (sets employees.pod_id = null). */
export async function removeEmployeeFromPod(
  employeeId: string,
  client: SupabaseClient<Database> = supabase,
): Promise<ServiceResult<boolean>> {
  const { error } = await client
    .from('employees')
    .update({ pod_id: null })
    .eq('id', employeeId)

  if (error) {
    return {
      data: false,
      error: formatDatabaseError(error, 'Failed to remove employee from pod.'),
    }
  }

  return { data: true, error: null }
}
