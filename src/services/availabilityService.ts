import type { SupabaseClient } from '@supabase/supabase-js'
import { supabase } from '../lib/supabase'
import type {
  Database,
  DbAvailabilityType,
  ServiceResult,
} from '../types'
import { formatDatabaseError, unwrapSingleRelation } from './supabaseErrors'

export interface AvailabilityRecord {
  id: string
  employeeId: string
  employeeCode: string
  employeeName: string
  dayOfWeek: number | null
  specificDate: string | null
  availabilityType: DbAvailabilityType
  isMandatory: boolean
  preferredStart: string | null
  preferredEnd: string | null
  effectiveFrom: string
  effectiveTo: string | null
  notes: string | null
  createdAt: string
  updatedAt: string
}

export interface AvailabilityMutationInput {
  employeeId: string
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

interface RawAvailabilityRow {
  id: string
  employee_id: string
  day_of_week: number | null
  specific_date: string | null
  availability_type: DbAvailabilityType
  is_mandatory: boolean
  preferred_start: string | null
  preferred_end: string | null
  effective_from: string
  effective_to: string | null
  notes: string | null
  created_at: string
  updated_at: string
  employees?:
    | { id: string; employee_code: string; full_name: string }
    | { id: string; employee_code: string; full_name: string }[]
    | null
}

const AVAILABILITY_SELECT =
  'id, employee_id, day_of_week, specific_date, availability_type, is_mandatory, preferred_start, preferred_end, effective_from, effective_to, notes, created_at, updated_at, employees:employee_id (id, employee_code, full_name)'

function mapAvailabilityRow(row: RawAvailabilityRow): AvailabilityRecord {
  const emp = unwrapSingleRelation(row.employees)
  return {
    id: row.id,
    employeeId: row.employee_id,
    employeeCode: emp?.employee_code ?? '—',
    employeeName: emp?.full_name ?? 'Unknown Employee',
    dayOfWeek: row.day_of_week,
    specificDate: row.specific_date,
    availabilityType: row.availability_type,
    isMandatory: row.is_mandatory,
    preferredStart: row.preferred_start,
    preferredEnd: row.preferred_end,
    effectiveFrom: row.effective_from,
    effectiveTo: row.effective_to,
    notes: row.notes,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  }
}

/** List employee availability, weekly-off patterns, preferences, and date overrides. */
export async function listAvailabilityRules(
  client: SupabaseClient<Database> = supabase,
): Promise<ServiceResult<AvailabilityRecord[]>> {
  const { data, error } = await client
    .from('employee_availability')
    .select(AVAILABILITY_SELECT)
    .order('effective_from', { ascending: false })

  if (error) {
    return {
      data: null,
      error: formatDatabaseError(
        error,
        'Failed to load availability records.',
      ),
    }
  }

  return {
    data: ((data ?? []) as RawAvailabilityRow[]).map(mapAvailabilityRow),
    error: null,
  }
}

/** Create a weekday or date-specific availability / weekly-off / preference rule. */
export async function createAvailabilityRule(
  input: AvailabilityMutationInput,
  client: SupabaseClient<Database> = supabase,
): Promise<ServiceResult<AvailabilityRecord>> {
  const { data, error } = await client
    .from('employee_availability')
    .insert({
      employee_id: input.employeeId,
      day_of_week: input.dayOfWeek,
      specific_date: input.specificDate,
      availability_type: input.availabilityType,
      is_mandatory: input.isMandatory,
      preferred_start: input.preferredStart,
      preferred_end: input.preferredEnd,
      effective_from: input.effectiveFrom,
      effective_to: input.effectiveTo,
      notes: input.notes,
    })
    .select(AVAILABILITY_SELECT)
    .single()

  if (error || !data) {
    return {
      data: null,
      error: formatDatabaseError(error, 'Failed to save availability rule.', {
        employee_availability_unique_day_effective:
          'An availability rule for this employee on that weekday and start date already exists.',
        idx_employee_availability_specific_date:
          'A date-specific rule for this employee on that exact date already exists.',
      }),
    }
  }

  return {
    data: mapAvailabilityRow(data as RawAvailabilityRow),
    error: null,
  }
}

/** Apply a multi-day weekly-off pattern (e.g., Sat+Sun or Tue+Wed) for an employee. */
export async function applyWeeklyOffPattern(
  employeeId: string,
  weekdays: readonly number[],
  effectiveFrom: string,
  effectiveTo: string | null,
  notes: string | null,
  client: SupabaseClient<Database> = supabase,
): Promise<ServiceResult<AvailabilityRecord[]>> {
  if (weekdays.length === 0) {
    return { data: null, error: 'Select at least one weekday for the weekly-off pattern.' }
  }

  const rows = weekdays.map((dayOfWeek) => ({
    employee_id: employeeId,
    day_of_week: dayOfWeek,
    specific_date: null,
    availability_type: 'WEEKLY_OFF' as const,
    is_mandatory: true,
    preferred_start: null,
    preferred_end: null,
    effective_from: effectiveFrom,
    effective_to: effectiveTo,
    notes,
  }))

  const { data, error } = await client
    .from('employee_availability')
    .insert(rows)
    .select(AVAILABILITY_SELECT)

  if (error || !data) {
    return {
      data: null,
      error: formatDatabaseError(
        error,
        'Failed to save weekly-off pattern.',
        {
          employee_availability_unique_day_effective:
            'One or more selected weekdays already have a rule starting on this date.',
        },
      ),
    }
  }

  return {
    data: ((data ?? []) as RawAvailabilityRow[]).map(mapAvailabilityRow),
    error: null,
  }
}

/** Update an existing availability rule in Supabase. */
export async function updateAvailabilityRule(
  ruleId: string,
  input: AvailabilityMutationInput,
  client: SupabaseClient<Database> = supabase,
): Promise<ServiceResult<AvailabilityRecord>> {
  const { data, error } = await client
    .from('employee_availability')
    .update({
      employee_id: input.employeeId,
      day_of_week: input.dayOfWeek,
      specific_date: input.specificDate,
      availability_type: input.availabilityType,
      is_mandatory: input.isMandatory,
      preferred_start: input.preferredStart,
      preferred_end: input.preferredEnd,
      effective_from: input.effectiveFrom,
      effective_to: input.effectiveTo,
      notes: input.notes,
    })
    .eq('id', ruleId)
    .select(AVAILABILITY_SELECT)
    .single()

  if (error || !data) {
    return {
      data: null,
      error: formatDatabaseError(error, 'Failed to update availability rule.'),
    }
  }

  return {
    data: mapAvailabilityRow(data as RawAvailabilityRow),
    error: null,
  }
}
