import type { ISODateString } from '../../types'
import { doTimeWindowsOverlap } from './constraints'
import { analyzeRosterConflicts } from './conflictAnalyzer'
import {
  evaluateEmployeeDateAvailability,
  evaluateProcessOperatingDay,
} from './rules'
import { matchesPreferredShiftWindow } from './scoring'
import type {
  CoverageReport,
  EngineInput,
  EngineRosterEntry,
  SchedulingConflict,
  ValidationSummary,
} from './schedulingTypes'

export function isAssignmentActiveOnDate(
  assignment: {
    status: string
    effectiveFrom: ISODateString
    effectiveTo: ISODateString | null
  },
  date: ISODateString,
): boolean {
  return (
    assignment.status === 'active' &&
    date >= assignment.effectiveFrom &&
    (assignment.effectiveTo === null || date <= assignment.effectiveTo)
  )
}

/**
 * Validate a generated or manually edited monthly roster against all mandatory
 * constraints (hard errors) and scheduling preferences (soft warnings).
 */
export function validateRoster(
  input: EngineInput,
  dates: readonly ISODateString[],
  entries: readonly EngineRosterEntry[],
  coverage: CoverageReport,
  extraDiagnostics: readonly SchedulingConflict[] = [],
): ValidationSummary {
  const allConflicts: SchedulingConflict[] = [...extraDiagnostics]

  const employeeMap = new Map(input.employees.map((e) => [e.id, e]))
  const brandMap = new Map(input.brands.map((b) => [b.id, b]))
  const processMap = new Map(input.processes.map((p) => [p.id, p]))

  const workingEntriesByEmpDate = new Map<string, EngineRosterEntry[]>()

  for (const entry of entries) {
    if (entry.rosterStatus !== 'WORKING') continue

    const empKey = `${entry.employeeId}::${entry.date}`
    const group = workingEntriesByEmpDate.get(empKey)
    if (group) {
      group.push(entry)
    } else {
      workingEntriesByEmpDate.set(empKey, [entry])
    }

    const employee = employeeMap.get(entry.employeeId)
    const brand = entry.brandId ? brandMap.get(entry.brandId) : undefined
    const process = entry.processId ? processMap.get(entry.processId) : undefined

    // 1. Validate employee, brand, process, and active assignment
    if (!employee || employee.status !== 'active') {
      allConflicts.push({
        id: `invalid-emp-${entry.id}`,
        type: 'invalid_assignment',
        severity: 'error',
        date: entry.date,
        employeeId: entry.employeeId,
        brandId: entry.brandId ?? undefined,
        processId: entry.processId ?? undefined,
        entryIds: [entry.id],
        message: `Inactive or unknown employee scheduled on ${entry.date}.`,
        explanation:
          'Only active employees may be assigned to WORKING shifts.',
      })
    }

    if (!brand || brand.status !== 'active' || !process || process.status !== 'active') {
      allConflicts.push({
        id: `invalid-proc-${entry.id}`,
        type: 'invalid_assignment',
        severity: 'error',
        date: entry.date,
        employeeId: entry.employeeId,
        brandId: entry.brandId ?? undefined,
        processId: entry.processId ?? undefined,
        entryIds: [entry.id],
        message: `Shift references an inactive or missing brand/process on ${entry.date}.`,
        explanation:
          'Active brand and process records are required for WORKING shifts.',
      })
    } else if (process.brandId !== brand.id) {
      allConflicts.push({
        id: `mismatch-${entry.id}`,
        type: 'invalid_assignment',
        severity: 'error',
        date: entry.date,
        employeeId: entry.employeeId,
        brandId: brand.id,
        processId: process.id,
        entryIds: [entry.id],
        message: `Process "${process.name}" does not belong to brand "${brand.name}".`,
        explanation:
          'Assignments and roster entries must match a valid brand-process pair.',
      })
    } else {
      const hasValidAssignment = input.assignments.some(
        (asg) =>
          asg.employeeId === entry.employeeId &&
          asg.brandId === brand.id &&
          asg.processId === process.id &&
          isAssignmentActiveOnDate(asg, entry.date),
      )

      if (!hasValidAssignment) {
        allConflicts.push({
          id: `unassigned-${entry.id}`,
          type: 'invalid_assignment',
          severity: 'error',
          date: entry.date,
          employeeId: entry.employeeId,
          brandId: brand.id,
          processId: process.id,
          entryIds: [entry.id],
          message: `${employee?.fullName ?? entry.employeeId} is not assigned to ${brand.name} · ${process.name} on ${entry.date}.`,
          explanation:
            'Employee lacks an active assignment covering this brand, process, and date.',
        })
      }

      // 2. Process operating calendar check
      const operatingEval = evaluateProcessOperatingDay(
        {
          processId: process.id,
          brandId: process.brandId,
          operatingCalendarMode: process.operatingCalendarMode,
          holidayCalendar: process.holidayCalendar,
        },
        input.processRules,
        input.holidays,
        entry.date,
      )

      if (!operatingEval.isOperating) {
        allConflicts.push({
          id: `closed-${entry.id}`,
          type: 'process_closed',
          severity: 'error',
          date: entry.date,
          employeeId: entry.employeeId,
          brandId: brand.id,
          processId: process.id,
          entryIds: [entry.id],
          message: `${process.name} is not operating on ${entry.date}.`,
          explanation: operatingEval.reason,
        })
      }
    }

    // 3. Employee availability, weekly-off, leave, and preference check
    const availEval = evaluateEmployeeDateAvailability(
      entry.employeeId,
      entry.date,
      input.availabilityRules,
      input.leaves,
    )

    if (availEval.isMandatoryBlock) {
      const conflictType =
        availEval.status === 'LEAVE' || availEval.status === 'COMP_OFF'
          ? 'on_leave'
          : availEval.status === 'WEEKLY_OFF'
            ? 'weekly_off'
            : 'unavailable'

      allConflicts.push({
        id: `avail-${entry.id}`,
        type: conflictType,
        severity: 'error',
        date: entry.date,
        employeeId: entry.employeeId,
        brandId: entry.brandId ?? undefined,
        processId: entry.processId ?? undefined,
        entryIds: [entry.id],
        message: `${employee?.fullName ?? entry.employeeId} cannot work on ${entry.date} (${availEval.status}).`,
        explanation: availEval.reason,
      })
    } else {
      if (
        availEval.status === 'WEEKLY_OFF' ||
        availEval.status === 'UNAVAILABLE'
      ) {
        allConflicts.push({
          id: `pref-off-${entry.id}`,
          type: 'preference_violation',
          severity: 'warning',
          date: entry.date,
          employeeId: entry.employeeId,
          brandId: entry.brandId ?? undefined,
          processId: entry.processId ?? undefined,
          entryIds: [entry.id],
          message: `Preference override for ${employee?.fullName ?? entry.employeeId} on ${entry.date}.`,
          explanation: `${availEval.reason} Scheduled to meet mandatory staffing requirements.`,
        })
      } else if (
        entry.shiftWindow &&
        availEval.preferredWindow &&
        !matchesPreferredShiftWindow(entry.shiftWindow, availEval.preferredWindow)
      ) {
        allConflicts.push({
          id: `pref-win-${entry.id}`,
          type: 'preference_violation',
          severity: 'warning',
          date: entry.date,
          employeeId: entry.employeeId,
          brandId: entry.brandId ?? undefined,
          processId: entry.processId ?? undefined,
          entryIds: [entry.id],
          message: `Shift window outside preferred hours for ${employee?.fullName ?? entry.employeeId} on ${entry.date}.`,
          explanation: `Assigned ${entry.shiftWindow.startTime}–${entry.shiftWindow.endTime} vs. preferred ${availEval.preferredWindow.startTime}–${availEval.preferredWindow.endTime}.`,
        })
      }
    }
  }

  // 4. Overlapping shift checks across all brands & processes
  for (const group of workingEntriesByEmpDate.values()) {
    for (let i = 0; i < group.length; i++) {
      for (let j = i + 1; j < group.length; j++) {
        const first = group[i]
        const second = group[j]
        if (
          first.shiftWindow &&
          second.shiftWindow &&
          doTimeWindowsOverlap(first.shiftWindow, second.shiftWindow)
        ) {
          const empName =
            employeeMap.get(first.employeeId)?.fullName ?? first.employeeId
          allConflicts.push({
            id: `overlap-${first.id}-${second.id}`,
            type: 'overlap',
            severity: 'error',
            date: first.date,
            employeeId: first.employeeId,
            entryIds: [first.id, second.id],
            message: `Overlapping shift assignments for ${empName} on ${first.date}.`,
            explanation: `Shift ${first.shiftWindow.startTime}–${first.shiftWindow.endTime} overlaps with ${second.shiftWindow.startTime}–${second.shiftWindow.endTime}.`,
          })
        }
      }
    }
  }

  // 5. Coverage gap errors (if not already explained by an unsolvable conflict for same process+date)
  const existingGapKeys = new Set(
    allConflicts
      .filter((c) => c.type === 'coverage_gap' || c.type === 'unsolvable')
      .map((c) => `${c.processId ?? ''}::${c.date}`),
  )

  const dateSet = new Set(dates)
  for (const dayCov of coverage.daily) {
    if (!dateSet.has(dayCov.date) || dayCov.gapCount <= 0) continue
    const key = `${dayCov.processId}::${dayCov.date}`
    if (existingGapKeys.has(key)) continue
    allConflicts.push({
      id: `gap-${dayCov.processId}-${dayCov.date}`,
      type: 'coverage_gap',
      severity: 'error',
      date: dayCov.date,
      brandId: dayCov.brandId,
      processId: dayCov.processId,
      message: `Coverage gap for ${dayCov.processName} on ${dayCov.date}: ${dayCov.assignedCount}/${dayCov.requiredCount} staffed.`,
      explanation: `Missing ${dayCov.gapCount} staff to satisfy minimum staffing requirement (${dayCov.requiredCount}).`,
    })
  }

  const analyzedConflicts = analyzeRosterConflicts(
    input,
    dates,
    entries,
    coverage,
    allConflicts,
  )

  const blockingConflicts = analyzedConflicts.filter(
    (c) => c.severity === 'error',
  )
  const preferenceWarnings = analyzedConflicts.filter(
    (c) => c.severity === 'warning',
  )

  return {
    isValid: blockingConflicts.length === 0,
    hasBlockingErrors: blockingConflicts.length > 0,
    blockingConflicts,
    preferenceWarnings,
    allConflicts: analyzedConflicts,
  }
}
