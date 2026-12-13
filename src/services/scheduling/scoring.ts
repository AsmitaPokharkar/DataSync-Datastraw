import type { ISODateString, TimeWindow } from '../../types'
import type { EmployeeAvailabilityEvaluation, LeaveRuleSpec } from './rules'
import type { EngineAssignment, EngineEmployee } from './schedulingTypes'

export interface EmployeeWorkloadState {
  employeeId: string
  workingDates: Set<ISODateString>
  workingShiftCount: number
  weeklyOffCount: number
  consecutiveWorkDays: number
  lastWorkedDate: ISODateString | null
  brandShiftCounts: Map<string, number>
  processShiftCounts: Map<string, number>
}

export interface CandidateScoreContext {
  employee: EngineEmployee
  assignment: EngineAssignment
  date: ISODateString
  slotWindow: TimeWindow
  availability: EmployeeAvailabilityEvaluation
  pendingLeaves: readonly LeaveRuleSpec[]
  workload: EmployeeWorkloadState
  averageWorkload: number
}

export interface CandidateScoreBreakdown {
  totalScore: number
  violatesSoftPreference: boolean
  softViolationReason: string | null
}

/** Determine if a shift window fits cleanly inside an employee's preferred window. */
export function matchesPreferredShiftWindow(
  shiftWindow: TimeWindow,
  preferredWindow: TimeWindow | null,
): boolean {
  if (!preferredWindow) return true
  return (
    shiftWindow.startTime === preferredWindow.startTime &&
    shiftWindow.endTime === preferredWindow.endTime
  )
}

/** Check if an employee has a pending (planned, unapproved) leave on the target date. */
export function hasPendingLeaveOnDate(
  employeeId: string,
  date: ISODateString,
  leaves: readonly LeaveRuleSpec[],
): boolean {
  return leaves.some(
    (leave) =>
      leave.employeeId === employeeId &&
      leave.status === 'pending' &&
      date >= leave.startDate &&
      date <= leave.endDate,
  )
}

/**
 * Score an eligible candidate for a specific `(process, date)` slot.
 * Higher score = stronger candidate. Mandatory constraints must already be satisfied
 * before calling this function; preferences and fairness act as soft priorities.
 */
export function scoreCandidateForSlot(
  ctx: CandidateScoreContext,
): CandidateScoreBreakdown {
  let score = 100
  let violatesSoftPreference = false
  let softViolationReason: string | null = null

  // 1. Assignment affinity & weight
  if (ctx.assignment.isPrimary) {
    score += 45
  }
  score += Math.round(ctx.assignment.allocationWeight * 25)

  // 2. Soft weekly-off / unavailability preference penalty (avoid unless needed for hard coverage)
  if (
    !ctx.availability.isMandatoryBlock &&
    (ctx.availability.status === 'WEEKLY_OFF' ||
      ctx.availability.status === 'UNAVAILABLE')
  ) {
    score -= 80
    violatesSoftPreference = true
    softViolationReason = ctx.availability.reason
  }

  // 3. Pending (planned) leave avoidance when alternatives exist
  if (hasPendingLeaveOnDate(ctx.employee.id, ctx.date, ctx.pendingLeaves)) {
    score -= 40
    violatesSoftPreference = true
    softViolationReason =
      softViolationReason ??
      'Employee has a pending planned leave request on this date.'
  }

  // 4. Preferred shift window match
  if (ctx.availability.preferredWindow) {
    if (
      matchesPreferredShiftWindow(
        ctx.slotWindow,
        ctx.availability.preferredWindow,
      )
    ) {
      score += 20
    } else {
      score -= 25
      violatesSoftPreference = true
      softViolationReason =
        softViolationReason ??
        `Shift (${ctx.slotWindow.startTime}–${ctx.slotWindow.endTime}) differs from preferred window (${ctx.availability.preferredWindow.startTime}–${ctx.availability.preferredWindow.endTime}).`
    }
  }

  // 5. Fairness: balance workload and weekly-off distribution across staff
  const workloadDelta = ctx.averageWorkload - ctx.workload.workingShiftCount
  score += Math.round(workloadDelta * 12)

  // Prefer employees who have not already worked today (allow split shifts only when needed)
  if (ctx.workload.workingDates.has(ctx.date)) {
    score -= 30
  }

  // Discourage long consecutive work streaks to preserve fair weekly-off distribution
  if (ctx.workload.consecutiveWorkDays >= 5) {
    score -= (ctx.workload.consecutiveWorkDays - 4) * 18
  }

  return {
    totalScore: score,
    violatesSoftPreference,
    softViolationReason,
  }
}

/** Deterministic comparator for two scored candidates. */
export function compareCandidateOrder(
  a: { score: number; employeeCode: string; employeeId: string },
  b: { score: number; employeeCode: string; employeeId: string },
): number {
  if (b.score !== a.score) {
    return b.score - a.score
  }
  const codeCmp = a.employeeCode.localeCompare(b.employeeCode)
  if (codeCmp !== 0) return codeCmp
  return a.employeeId.localeCompare(b.employeeId)
}
