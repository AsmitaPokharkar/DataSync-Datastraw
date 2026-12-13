import type { ISODateString } from '../../types'
import { doTimeWindowsOverlap } from './constraints'
import {
  evaluateEmployeeDateAvailability,
  evaluateProcessOperatingDay,
  findApplicableHoliday,
} from './rules'
import type {
  CoverageReport,
  EngineInput,
  EngineRosterEntry,
  SchedulingConflict,
} from './schedulingTypes'
import { isAssignmentActiveOnDate } from './validateRoster'

export interface ConflictDiagnosticView {
  id: string
  type: SchedulingConflict['type']
  typeLabel: string
  severity: SchedulingConflict['severity']
  date: ISODateString
  brandId: string | null
  brandName: string
  processId: string | null
  processName: string
  employeeId: string | null
  employeeName: string
  requiredStaffing: number | null
  availableStaffing: number | null
  message: string
  explanation: string
  suggestedResolution: string
}

const TYPE_LABELS: Record<SchedulingConflict['type'], string> = {
  no_available_employee: 'No Assigned Staff Available',
  coverage_gap: 'Insufficient Staffing',
  overlap: 'Overlapping Responsibilities',
  incompatible_shift: 'Incompatible Shift',
  on_leave: 'Leave / Comp-Off Conflict',
  weekly_off: 'Weekly-Off Conflict',
  public_holiday: 'Public Holiday Restriction',
  public_holiday_coverage: 'Public Holiday Coverage Gap',
  unavailable: 'Unavailable Employee',
  process_closed: 'Process Closed',
  invalid_assignment: 'Invalid Assignment',
  cross_brand_impact: 'Cross-Brand Impact',
  preference_violation: 'Preference Violation',
  unsolvable: 'Unsolvable Staffing Gap',
}

/** Count active assigned employees who are available (not hard-blocked) on a date for a process. */
export function countAvailableStaffForProcessDate(
  input: EngineInput,
  processId: string,
  brandId: string,
  date: ISODateString,
): number {
  const activeEmployees = new Map(
    input.employees
      .filter((e) => e.status === 'active')
      .map((e) => [e.id, e]),
  )

  const eligibleEmployeeIds = new Set<string>()
  for (const asg of input.assignments) {
    if (
      asg.processId === processId &&
      asg.brandId === brandId &&
      isAssignmentActiveOnDate(asg, date) &&
      activeEmployees.has(asg.employeeId)
    ) {
      const avail = evaluateEmployeeDateAvailability(
        asg.employeeId,
        date,
        input.availabilityRules,
        input.leaves,
      )
      if (!avail.isMandatoryBlock) {
        eligibleEmployeeIds.add(asg.employeeId)
      }
    }
  }

  return eligibleEmployeeIds.size
}

/**
 * Enrich base validation conflicts with:
 * - No-available-employee detection
 * - Public holiday coverage gap classification
 * - Incompatible shift window / single-resource brand exclusivity checks
 * - Cross-brand scheduling impact analysis
 * - Explicit required vs. available staffing counts and suggested resolutions
 */
export function analyzeRosterConflicts(
  input: EngineInput,
  dates: readonly ISODateString[],
  entries: readonly EngineRosterEntry[],
  coverage: CoverageReport,
  baseConflicts: readonly SchedulingConflict[],
): SchedulingConflict[] {
  const employeeMap = new Map(input.employees.map((e) => [e.id, e]))
  const brandMap = new Map(input.brands.map((b) => [b.id, b]))
  const processMap = new Map(input.processes.map((p) => [p.id, p]))
  const workingEntries = entries.filter((e) => e.rosterStatus === 'WORKING')

  const enriched: SchedulingConflict[] = []

  // 1. Enrich base conflicts with staffing counts & suggested resolutions
  for (const conflict of baseConflicts) {
    const process = conflict.processId
      ? processMap.get(conflict.processId)
      : undefined
    const brand = conflict.brandId
      ? brandMap.get(conflict.brandId)
      : process
        ? brandMap.get(process.brandId)
        : undefined

    const dayCov =
      conflict.processId
        ? coverage.daily.find(
            (d) => d.processId === conflict.processId && d.date === conflict.date,
          )
        : undefined

    const requiredStaffing =
      conflict.requiredStaffing ?? dayCov?.requiredCount ?? null
    const availableStaffing =
      conflict.availableStaffing ??
      (conflict.processId && brand
        ? countAvailableStaffForProcessDate(
            input,
            conflict.processId,
            brand.id,
            conflict.date,
          )
        : null)

    let type = conflict.type
    let message = conflict.message
    let explanation = conflict.explanation
    let suggestedResolution = conflict.suggestedResolution ?? ''

    if (
      (conflict.type === 'coverage_gap' || conflict.type === 'unsolvable') &&
      availableStaffing === 0 &&
      (requiredStaffing ?? 0) > 0
    ) {
      type = 'no_available_employee'
      message = `No assigned employee available for ${brand?.name ?? 'Brand'} · ${process?.name ?? 'Process'} on ${conflict.date}.`
      explanation = `${conflict.explanation} Available eligible staff: 0 of ${requiredStaffing} required.`
      suggestedResolution =
        'Assign additional active employees to this process or adjust leave/weekly-off schedules.'
    } else if (
      (conflict.type === 'coverage_gap' || conflict.type === 'unsolvable') &&
      process &&
      findApplicableHoliday(
        {
          processId: process.id,
          brandId: process.brandId,
          operatingCalendarMode: process.operatingCalendarMode,
          holidayCalendar: process.holidayCalendar,
        },
        conflict.date,
        input.holidays,
      )
    ) {
      type = 'public_holiday_coverage'
      message = `Public holiday coverage gap for ${brand?.name ?? 'Brand'} · ${process.name} on ${conflict.date}.`
      explanation = `${conflict.explanation} Process operates on this holiday (${process.operatingCalendarMode}).`
      suggestedResolution =
        'Assign holiday skeleton coverage or grant comp-off incentives to eligible pod staff.'
    } else if (!suggestedResolution) {
      suggestedResolution = defaultResolutionForType(type, employeeMap.get(conflict.employeeId ?? '')?.fullName)
    }

    enriched.push({
      ...conflict,
      type,
      brandId: brand?.id ?? conflict.brandId,
      requiredStaffing,
      availableStaffing,
      message,
      explanation,
      suggestedResolution,
    })
  }

  // 2. Detect incompatible shifts & cross-brand scheduling impacts
  const workingByEmpDate = new Map<string, EngineRosterEntry[]>()
  for (const entry of workingEntries) {
    const key = `${entry.employeeId}::${entry.date}`
    const list = workingByEmpDate.get(key)
    if (list) {
      list.push(entry)
    } else {
      workingByEmpDate.set(key, [entry])
    }

    if (!entry.processId || !entry.shiftWindow) continue
    const proc = processMap.get(entry.processId)
    if (!proc) continue

    const opEval = evaluateProcessOperatingDay(
      {
        processId: proc.id,
        brandId: proc.brandId,
        operatingCalendarMode: proc.operatingCalendarMode,
        holidayCalendar: proc.holidayCalendar,
      },
      input.processRules,
      input.holidays,
      entry.date,
    )

    if (
      opEval.isOperating &&
      opEval.shiftWindow &&
      (entry.shiftWindow.startTime < opEval.shiftWindow.startTime ||
        entry.shiftWindow.endTime > opEval.shiftWindow.endTime)
    ) {
      const emp = employeeMap.get(entry.employeeId)
      enriched.push({
        id: `incompat-shift-${entry.id}`,
        type: 'incompatible_shift',
        severity: 'error',
        date: entry.date,
        employeeId: entry.employeeId,
        brandId: entry.brandId ?? proc.brandId,
        processId: proc.id,
        entryIds: [entry.id],
        requiredStaffing: opEval.minimumStaffing,
        availableStaffing: countAvailableStaffForProcessDate(
          input,
          proc.id,
          proc.brandId,
          entry.date,
        ),
        message: `Incompatible shift window for ${emp?.fullName ?? entry.employeeId} on ${proc.name} (${entry.date}).`,
        explanation: `Assigned shift ${entry.shiftWindow.startTime}–${entry.shiftWindow.endTime} extends outside process operating hours ${opEval.shiftWindow.startTime}–${opEval.shiftWindow.endTime}.`,
        suggestedResolution: `Align shift window to ${opEval.shiftWindow.startTime}–${opEval.shiftWindow.endTime}.`,
      })
    }
  }

  const dateSet = new Set(dates)
  for (const group of workingByEmpDate.values()) {
    if (group.length < 2 || !dateSet.has(group[0].date)) continue

    const distinctBrands = new Set(
      group.map((g) => g.brandId).filter((b): b is string => Boolean(b)),
    )
    if (distinctBrands.size < 2) continue

    const emp = employeeMap.get(group[0].employeeId)
    const brandNames = Array.from(distinctBrands).map(
      (id) => brandMap.get(id)?.name ?? id,
    )
    const hasSingleResourceBrand = Array.from(distinctBrands).some(
      (id) => brandMap.get(id)?.resourceMode === 'single_resource',
    )

    const hasOverlap = group.some((a, i) =>
      group.some(
        (b, j) =>
          i < j &&
          a.shiftWindow &&
          b.shiftWindow &&
          doTimeWindowsOverlap(a.shiftWindow, b.shiftWindow),
      ),
    )

    if (hasSingleResourceBrand || hasOverlap) {
      enriched.push({
        id: `cross-brand-${group[0].employeeId}-${group[0].date}`,
        type: 'cross_brand_impact',
        severity: 'error',
        date: group[0].date,
        employeeId: group[0].employeeId,
        brandId: group[0].brandId ?? undefined,
        processId: group[0].processId ?? undefined,
        entryIds: group.map((g) => g.id),
        requiredStaffing: null,
        availableStaffing: null,
        message: `Cross-brand scheduling conflict for ${emp?.fullName ?? group[0].employeeId} on ${group[0].date}.`,
        explanation: hasSingleResourceBrand
          ? `Employee is scheduled across ${brandNames.join(' & ')}, violating single-resource brand exclusivity.`
          : `Cross-brand assignments across ${brandNames.join(' & ')} create overlapping responsibilities.`,
        suggestedResolution:
          'Dedicate the employee to one brand on this date or reassign one shift to a pod backup.',
      })
    }
  }

  return enriched
}

function defaultResolutionForType(
  type: SchedulingConflict['type'],
  employeeName?: string,
): string {
  const who = employeeName ?? 'the employee'
  switch (type) {
    case 'overlap':
      return `Adjust shift windows so ${who}'s shifts do not overlap, or reassign one process.`
    case 'on_leave':
      return `Replace ${who} with an available pod member; approved leave/comp-off cannot be overridden.`
    case 'weekly_off':
      return `Restore ${who}'s mandatory weekly off and assign an eligible backup employee.`
    case 'unavailable':
      return `Reassign this shift to an available colleague.`
    case 'public_holiday':
    case 'process_closed':
      return `Set entry to PH/NA since the process is closed on this date.`
    case 'invalid_assignment':
      return `Select a process with an active assignment for ${who} or update Assignments.`
    case 'preference_violation':
      return `Optional advisory: swap with a volunteer if shift preference balance is desired.`
    case 'coverage_gap':
    case 'unsolvable':
      return `Assign an available cross-trained employee to meet minimum staffing.`
    default:
      return `Inspect the affected entry in the Monthly Roster editor and revalidate.`
  }
}

/** Format scheduling conflicts for rich UI inspection tables and resolution drawers. */
export function buildConflictDiagnosticViews(
  input: EngineInput,
  conflicts: readonly SchedulingConflict[],
): ConflictDiagnosticView[] {
  const employeeMap = new Map(input.employees.map((e) => [e.id, e]))
  const brandMap = new Map(input.brands.map((b) => [b.id, b]))
  const processMap = new Map(input.processes.map((p) => [p.id, p]))

  return conflicts.map((c) => {
    const proc = c.processId ? processMap.get(c.processId) : undefined
    const resolvedBrandId = c.brandId ?? proc?.brandId ?? null
    const brand = resolvedBrandId ? brandMap.get(resolvedBrandId) : undefined
    const emp = c.employeeId ? employeeMap.get(c.employeeId) : undefined

    return {
      id: c.id,
      type: c.type,
      typeLabel: TYPE_LABELS[c.type] ?? c.type,
      severity: c.severity,
      date: c.date,
      brandId: resolvedBrandId,
      brandName: brand?.name ?? 'All / Unspecified',
      processId: c.processId ?? null,
      processName: proc?.name ?? 'Unassigned / N/A',
      employeeId: c.employeeId ?? null,
      employeeName: emp ? `${emp.fullName} (${emp.employeeCode})` : 'Multiple / Process-Level',
      requiredStaffing: c.requiredStaffing ?? null,
      availableStaffing: c.availableStaffing ?? null,
      message: c.message,
      explanation: c.explanation,
      suggestedResolution:
        c.suggestedResolution ?? defaultResolutionForType(c.type, emp?.fullName),
    }
  })
}
