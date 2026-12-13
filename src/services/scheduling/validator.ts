import type {
  CoverageGap,
  LeaveRequest,
  Process,
  PublicHoliday,
  RosterConflict,
  RosterEntry,
  RosterValidationResult,
  WeeklyOffPattern,
} from '../../types'
import {
  findOverlappingAssignmentConflicts,
  isEmployeeOnApprovedLeave,
  isEmployeeWeeklyOff,
  isMandatoryPublicHoliday,
} from './constraints'

export interface RosterValidationInput {
  entries: readonly RosterEntry[]
  processes?: readonly Process[]
  leaves?: readonly LeaveRequest[]
  weeklyOffs?: readonly WeeklyOffPattern[]
  holidays?: readonly PublicHoliday[]
  dates?: readonly string[]
}

/**
 * Pure validation engine for roster entries.
 * Independent of React and UI state; suitable for both live manual revalidation and tests.
 */
export function validateRosterEntries(
  input: RosterValidationInput,
): RosterValidationResult {
  const conflicts: RosterConflict[] = [
    ...findOverlappingAssignmentConflicts(input.entries),
  ]
  const leaves = input.leaves ?? []
  const weeklyOffs = input.weeklyOffs ?? []
  const holidays = input.holidays ?? []

  for (const entry of input.entries) {
    if (isEmployeeOnApprovedLeave(entry.employeeId, entry.date, leaves)) {
      conflicts.push({
        id: `leave-${entry.id}`,
        type: 'on_leave',
        severity: 'error',
        date: entry.date,
        employeeId: entry.employeeId,
        brandId: entry.brandId,
        processId: entry.processId,
        entryIds: [entry.id],
        message: `Employee is scheduled on approved leave (${entry.date}).`,
      })
    }

    if (isEmployeeWeeklyOff(entry.employeeId, entry.date, weeklyOffs)) {
      conflicts.push({
        id: `weekly-off-${entry.id}`,
        type: 'weekly_off',
        severity: 'error',
        date: entry.date,
        employeeId: entry.employeeId,
        brandId: entry.brandId,
        processId: entry.processId,
        entryIds: [entry.id],
        message: `Employee is scheduled on their configured weekly off (${entry.date}).`,
      })
    }

    if (isMandatoryPublicHoliday(entry.date, entry.brandId, holidays)) {
      conflicts.push({
        id: `holiday-${entry.id}`,
        type: 'public_holiday',
        severity: 'error',
        date: entry.date,
        employeeId: entry.employeeId,
        brandId: entry.brandId,
        processId: entry.processId,
        entryIds: [entry.id],
        message: `Assignment falls on a mandatory public holiday (${entry.date}).`,
      })
    }
  }

  const coverageGaps: CoverageGap[] = []
  if (input.processes && input.dates) {
    for (const process of input.processes) {
      if (process.status !== 'active' || process.minimumStaffing <= 0) continue

      for (const date of input.dates) {
        const assignedCount = input.entries.filter(
          (entry) => entry.processId === process.id && entry.date === date,
        ).length

        if (assignedCount < process.minimumStaffing) {
          coverageGaps.push({
            date,
            brandId: process.brandId,
            processId: process.id,
            requiredCount: process.minimumStaffing,
            assignedCount,
          })
          conflicts.push({
            id: `coverage-${process.id}-${date}`,
            type: 'coverage_gap',
            severity: 'error',
            date,
            brandId: process.brandId,
            processId: process.id,
            message: `Coverage gap for process "${process.name}" on ${date}: ${assignedCount}/${process.minimumStaffing} staffed.`,
          })
        }
      }
    }
  }

  const hasBlockingErrors = conflicts.some(
    (conflict) => conflict.severity === 'error',
  )

  return {
    isValid: !hasBlockingErrors && coverageGaps.length === 0,
    hasBlockingErrors,
    conflicts,
    coverageGaps,
  }
}
