import type { SupabaseClient } from '@supabase/supabase-js'
import { supabase } from '../lib/supabase'
import type {
  Database,
  DbConflictType,
  DbRosterMonthStatus,
  ServiceResult,
} from '../types'
import { getMonthISODates } from '../utils/date'
import {
  calculateCoverage,
  validateRoster,
  type AvailabilityRuleSpec,
  type EngineAssignment,
  type EngineBrand,
  type EngineEmployee,
  type EngineInput,
  type EngineProcess,
  type EngineRosterEntry,
  type GenerationResult,
  type HolidayRuleSpec,
  type LeaveRuleSpec,
  type ProcessRuleSpec,
  type SchedulingConflict,
  type SchedulingConflictType,
} from './scheduling'
import { formatDatabaseError } from './supabaseErrors'

export interface RosterWorkspaceSnapshot {
  pods: Array<{ id: string; name: string }>
  engineInput: EngineInput
  rosterMonthId: string | null
  rosterMonthStatus: DbRosterMonthStatus | null
  savedResult: GenerationResult | null
}

function mapConflictTypeToDb(type: SchedulingConflictType): DbConflictType {
  if (type === 'unsolvable' || type === 'no_available_employee') {
    return 'coverage_gap'
  }
  if (type === 'invalid_assignment') {
    return 'unavailable'
  }
  if (type === 'incompatible_shift' || type === 'cross_brand_impact') {
    return 'overlap'
  }
  if (type === 'public_holiday_coverage') {
    return 'public_holiday'
  }
  return type
}

/**
 * Load all scheduling entities (employees, pods, brands, processes, rules,
 * assignments, availability, leaves, holidays) and any existing saved roster
 * for the selected month/year from Supabase.
 */
export async function loadRosterWorkspace(
  year: number,
  month: number,
  client: SupabaseClient<Database> = supabase,
): Promise<ServiceResult<RosterWorkspaceSnapshot>> {
  const [
    podsRes,
    employeesRes,
    brandsRes,
    processesRes,
    rulesRes,
    assignmentsRes,
    availabilityRes,
    leavesRes,
    holidaysRes,
    rosterMonthRes,
  ] = await Promise.all([
    client.from('pods').select('id, name').order('name', { ascending: true }),
    client
      .from('employees')
      .select('id, employee_code, full_name, pod_id, status')
      .order('employee_code', { ascending: true }),
    client
      .from('brands')
      .select('id, name, pod_id, resource_mode, status')
      .order('name', { ascending: true }),
    client
      .from('processes')
      .select(
        'id, brand_id, name, process_type, operating_calendar_mode, holiday_calendar, status',
      )
      .order('name', { ascending: true }),
    client.from('process_rules').select('*'),
    client.from('assignments').select('*'),
    client.from('employee_availability').select('*'),
    client.from('leave_requests').select('*'),
    client.from('public_holidays').select('*'),
    client
      .from('roster_months')
      .select('*')
      .eq('roster_year', year)
      .eq('roster_month', month)
      .maybeSingle(),
  ])

  const firstError =
    podsRes.error ??
    employeesRes.error ??
    brandsRes.error ??
    processesRes.error ??
    rulesRes.error ??
    assignmentsRes.error ??
    availabilityRes.error ??
    leavesRes.error ??
    holidaysRes.error ??
    rosterMonthRes.error

  if (firstError) {
    return {
      data: null,
      error: formatDatabaseError(
        firstError,
        'Failed to load roster workspace data from Supabase.',
      ),
    }
  }

  const employees: EngineEmployee[] = (employeesRes.data ?? []).map((row) => ({
    id: row.id,
    employeeCode: row.employee_code,
    fullName: row.full_name,
    podId: row.pod_id,
    status: row.status,
  }))

  const brands: EngineBrand[] = (brandsRes.data ?? []).map((row) => ({
    id: row.id,
    name: row.name,
    podId: row.pod_id,
    resourceMode: row.resource_mode,
    status: row.status,
  }))

  const processes: EngineProcess[] = (processesRes.data ?? []).map((row) => ({
    id: row.id,
    brandId: row.brand_id,
    name: row.name,
    processType: row.process_type,
    operatingCalendarMode: row.operating_calendar_mode ?? 'EXCEPT_HOLIDAYS',
    holidayCalendar: row.holiday_calendar ?? 'GLOBAL',
    status: row.status,
  }))

  const processRules: ProcessRuleSpec[] = (rulesRes.data ?? []).map((row) => ({
    id: row.id,
    processId: row.process_id,
    dayOfWeek: row.day_of_week,
    specificDate: row.specific_date,
    isOperating: row.is_operating,
    minimumStaffing: row.minimum_staffing,
    shiftStart: row.shift_start,
    shiftEnd: row.shift_end,
    effectiveFrom: row.effective_from,
    effectiveTo: row.effective_to,
  }))

  const assignments: EngineAssignment[] = (assignmentsRes.data ?? []).map(
    (row) => ({
      id: row.id,
      employeeId: row.employee_id,
      brandId: row.brand_id,
      processId: row.process_id,
      isPrimary: row.is_primary,
      allocationWeight: Number(row.allocation_weight),
      effectiveFrom: row.effective_from,
      effectiveTo: row.effective_to,
      status: row.status,
    }),
  )

  const availabilityRules: AvailabilityRuleSpec[] = (
    availabilityRes.data ?? []
  ).map((row) => ({
    id: row.id,
    employeeId: row.employee_id,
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

  const leaves: LeaveRuleSpec[] = (leavesRes.data ?? []).map((row) => ({
    id: row.id,
    employeeId: row.employee_id,
    leaveType: row.leave_type,
    startDate: row.start_date,
    endDate: row.end_date,
    status: row.status,
  }))

  const holidays: HolidayRuleSpec[] = (holidaysRes.data ?? []).map((row) => ({
    id: row.id,
    name: row.name,
    date: row.holiday_date,
    calendarName: row.calendar_name ?? 'GLOBAL',
    brandId: row.brand_id,
    isMandatoryOff: row.is_mandatory_off,
  }))

  const rosterMonth = rosterMonthRes.data
  const rosterMonthId = rosterMonth?.id ?? null

  const engineInput: EngineInput = {
    rosterId: rosterMonthId ?? `draft-${year}-${String(month).padStart(2, '0')}`,
    year,
    month,
    employees,
    brands,
    processes,
    processRules,
    assignments,
    availabilityRules,
    leaves,
    holidays,
  }

  let savedResult: GenerationResult | null = null

  if (rosterMonthId) {
    const entriesRes = await client
      .from('roster_entries')
      .select('*')
      .eq('roster_month_id', rosterMonthId)
      .order('roster_date', { ascending: true })

    if (entriesRes.error) {
      return {
        data: null,
        error: formatDatabaseError(
          entriesRes.error,
          'Failed to load saved roster entries.',
        ),
      }
    }

    const dates = getMonthISODates(year, month)
    const entries: EngineRosterEntry[] = (entriesRes.data ?? []).map((row) => ({
      id: row.id,
      rosterId: row.roster_month_id,
      date: row.roster_date,
      employeeId: row.employee_id,
      brandId: row.brand_id,
      processId: row.process_id,
      rosterStatus: row.roster_status,
      shiftWindow:
        row.shift_start && row.shift_end
          ? {
              startTime: row.shift_start.slice(0, 5),
              endTime: row.shift_end.slice(0, 5),
            }
          : null,
      source: row.source,
      explanation: row.notes ?? '',
    }))

    const coverage = calculateCoverage({
      dates,
      brands,
      processes,
      processRules,
      holidays,
      entries,
    })
    const validation = validateRoster(engineInput, dates, entries, coverage)

    savedResult = {
      rosterId: rosterMonthId,
      year,
      month,
      status: validation.isValid ? 'VALID' : 'INVALID_UNSOLVABLE',
      isValid: validation.isValid,
      dates,
      entries,
      coverage,
      validation,
      diagnostics: {
        totalWorkingShifts: entries.filter((e) => e.rosterStatus === 'WORKING')
          .length,
        totalWeeklyOffEntries: entries.filter(
          (e) => e.rosterStatus === 'WEEKLY_OFF',
        ).length,
        totalLeaveEntries: entries.filter((e) => e.rosterStatus === 'LEAVE')
          .length,
        totalCompOffEntries: entries.filter((e) => e.rosterStatus === 'COMP_OFF')
          .length,
        totalHolidayEntries: entries.filter(
          (e) => e.rosterStatus === 'PUBLIC_HOLIDAY',
        ).length,
        totalNotRequiredEntries: entries.filter(
          (e) => e.rosterStatus === 'NOT_REQUIRED',
        ).length,
        unsolvableReasons: validation.blockingConflicts.map(
          (c) => c.explanation,
        ),
        preferenceViolationsCount: validation.preferenceWarnings.length,
      },
    }
  }

  return {
    data: {
      pods: podsRes.data ?? [],
      engineInput,
      rosterMonthId,
      rosterMonthStatus: rosterMonth?.status ?? null,
      savedResult,
    },
    error: null,
  }
}

async function syncConflictReports(
  rosterMonthId: string,
  conflicts: readonly SchedulingConflict[],
  client: SupabaseClient<Database>,
): Promise<string | null> {
  const deleteRes = await client
    .from('conflict_reports')
    .delete()
    .eq('roster_month_id', rosterMonthId)

  if (deleteRes.error) {
    return formatDatabaseError(
      deleteRes.error,
      'Failed to refresh conflict reports.',
    )
  }

  if (conflicts.length === 0) return null

  const payload: Database['public']['Tables']['conflict_reports']['Insert'][] =
    conflicts.map((conflict) => ({
      roster_month_id: rosterMonthId,
      conflict_date: conflict.date,
      severity: conflict.severity,
      conflict_type: mapConflictTypeToDb(conflict.type),
      employee_id: conflict.employeeId ?? null,
      brand_id: conflict.brandId ?? null,
      process_id: conflict.processId ?? null,
      roster_entry_id: null,
      message: `${conflict.message} ${conflict.explanation}`.trim(),
      resolution_status: 'open',
    }))

  const insertRes = await client.from('conflict_reports').insert(payload)
  if (insertRes.error) {
    return formatDatabaseError(
      insertRes.error,
      'Failed to save conflict reports.',
    )
  }

  return null
}

/**
 * Persist a full generated or updated monthly roster and its conflict diagnostics
 * to Supabase (`roster_months`, `roster_entries`, `conflict_reports`).
 */
export async function saveMonthlyRosterToSupabase(
  year: number,
  month: number,
  result: GenerationResult,
  userId: string | null,
  client: SupabaseClient<Database> = supabase,
): Promise<ServiceResult<{ rosterMonthId: string; status: DbRosterMonthStatus }>> {
  const nextMonthStatus: DbRosterMonthStatus = result.isValid
    ? 'validated'
    : 'draft'

  const existingRes = await client
    .from('roster_months')
    .select('id')
    .eq('roster_year', year)
    .eq('roster_month', month)
    .maybeSingle()

  if (existingRes.error) {
    return {
      data: null,
      error: formatDatabaseError(
        existingRes.error,
        'Failed to inspect existing roster month.',
      ),
    }
  }

  let rosterMonthId = existingRes.data?.id ?? null

  if (!rosterMonthId) {
    const insertMonth = await client
      .from('roster_months')
      .insert({
        roster_year: year,
        roster_month: month,
        status: nextMonthStatus,
        generated_by: userId,
      })
      .select('id')
      .single()

    if (insertMonth.error || !insertMonth.data) {
      return {
        data: null,
        error: formatDatabaseError(
          insertMonth.error,
          'Failed to create roster month record.',
        ),
      }
    }
    rosterMonthId = insertMonth.data.id
  } else {
    const updateMonth = await client
      .from('roster_months')
      .update({
        status: nextMonthStatus,
        generated_by: userId,
      })
      .eq('id', rosterMonthId)

    if (updateMonth.error) {
      return {
        data: null,
        error: formatDatabaseError(
          updateMonth.error,
          'Failed to update roster month status.',
        ),
      }
    }
  }

  const clearEntries = await client
    .from('roster_entries')
    .delete()
    .eq('roster_month_id', rosterMonthId)

  if (clearEntries.error) {
    return {
      data: null,
      error: formatDatabaseError(
        clearEntries.error,
        'Failed to replace prior roster entries.',
      ),
    }
  }

  if (result.entries.length > 0) {
    const entryRows: Database['public']['Tables']['roster_entries']['Insert'][] =
      result.entries.map((entry) => ({
        roster_month_id: rosterMonthId!,
        roster_date: entry.date,
        employee_id: entry.employeeId,
        brand_id: entry.rosterStatus === 'WORKING' ? entry.brandId : null,
        process_id: entry.rosterStatus === 'WORKING' ? entry.processId : null,
        roster_status: entry.rosterStatus,
        shift_start:
          entry.rosterStatus === 'WORKING' && entry.shiftWindow
            ? entry.shiftWindow.startTime
            : null,
        shift_end:
          entry.rosterStatus === 'WORKING' && entry.shiftWindow
            ? entry.shiftWindow.endTime
            : null,
        source: entry.source,
        notes: entry.explanation || null,
      }))

    const insertEntries = await client.from('roster_entries').insert(entryRows)
    if (insertEntries.error) {
      return {
        data: null,
        error: formatDatabaseError(
          insertEntries.error,
          'Failed to save roster entries.',
        ),
      }
    }
  }

  const syncError = await syncConflictReports(
    rosterMonthId,
    result.validation.allConflicts,
    client,
  )
  if (syncError) {
    return { data: null, error: syncError }
  }

  return {
    data: {
      rosterMonthId,
      status: nextMonthStatus,
    },
    error: null,
  }
}

/**
 * Save a manual `(employee, date)` roster edit to Supabase after revalidation.
 */
export async function saveManualRosterEdit(
  rosterMonthId: string,
  employeeId: string,
  date: string,
  replacementEntries: readonly EngineRosterEntry[],
  updatedValidation: GenerationResult['validation'],
  client: SupabaseClient<Database> = supabase,
): Promise<ServiceResult<DbRosterMonthStatus>> {
  const nextStatus: DbRosterMonthStatus = updatedValidation.isValid
    ? 'validated'
    : 'draft'

  const deleteExisting = await client
    .from('roster_entries')
    .delete()
    .eq('roster_month_id', rosterMonthId)
    .eq('employee_id', employeeId)
    .eq('roster_date', date)

  if (deleteExisting.error) {
    return {
      data: null,
      error: formatDatabaseError(
        deleteExisting.error,
        'Failed to replace roster entry for manual edit.',
      ),
    }
  }

  if (replacementEntries.length > 0) {
    const rows: Database['public']['Tables']['roster_entries']['Insert'][] =
      replacementEntries.map((entry) => ({
        roster_month_id: rosterMonthId,
        roster_date: entry.date,
        employee_id: entry.employeeId,
        brand_id: entry.rosterStatus === 'WORKING' ? entry.brandId : null,
        process_id: entry.rosterStatus === 'WORKING' ? entry.processId : null,
        roster_status: entry.rosterStatus,
        shift_start:
          entry.rosterStatus === 'WORKING' && entry.shiftWindow
            ? entry.shiftWindow.startTime
            : null,
        shift_end:
          entry.rosterStatus === 'WORKING' && entry.shiftWindow
            ? entry.shiftWindow.endTime
            : null,
        source: 'manual',
        notes: entry.explanation || 'Manual edit',
      }))

    const insertRes = await client.from('roster_entries').insert(rows)
    if (insertRes.error) {
      return {
        data: null,
        error: formatDatabaseError(
          insertRes.error,
          'Failed to save manual roster entry.',
        ),
      }
    }
  }

  const updateMonth = await client
    .from('roster_months')
    .update({ status: nextStatus })
    .eq('id', rosterMonthId)

  if (updateMonth.error) {
    return {
      data: null,
      error: formatDatabaseError(
        updateMonth.error,
        'Failed to update roster month validation status.',
      ),
    }
  }

  const syncError = await syncConflictReports(
    rosterMonthId,
    updatedValidation.allConflicts,
    client,
  )
  if (syncError) {
    return { data: null, error: syncError }
  }

  return { data: nextStatus, error: null }
}

/**
 * Publish a validated roster month (strictly refuses to publish if invalid).
 */
export async function publishValidatedRoster(
  rosterMonthId: string,
  isValid: boolean,
  userId: string | null,
  client: SupabaseClient<Database> = supabase,
): Promise<ServiceResult<boolean>> {
  if (!isValid) {
    return {
      data: false,
      error:
        'Cannot publish an invalid roster. Resolve all blocking conflicts and coverage gaps first.',
    }
  }

  const { error } = await client
    .from('roster_months')
    .update({
      status: 'published',
      published_by: userId,
      published_at: new Date().toISOString(),
    })
    .eq('id', rosterMonthId)

  if (error) {
    return {
      data: false,
      error: formatDatabaseError(error, 'Failed to publish roster month.'),
    }
  }

  return { data: true, error: null }
}
