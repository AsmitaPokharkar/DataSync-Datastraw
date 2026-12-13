import type {
  Employee,
  EmployeeAssignment,
  EmployeeAvailability,
  LeaveRequest,
  Process,
  PublicHoliday,
  RosterEntry,
  RosterValidationResult,
  WeeklyOffPattern,
} from '../../types'
import { getMonthISODates } from '../../utils/date'
import { validateRosterEntries } from './validator'

export interface MonthlyRosterGenerationInput {
  rosterId: string
  year: number
  month: number
  employees: readonly Employee[]
  processes: readonly Process[]
  assignments: readonly EmployeeAssignment[]
  availability: readonly EmployeeAvailability[]
  weeklyOffs: readonly WeeklyOffPattern[]
  leaves: readonly LeaveRequest[]
  holidays: readonly PublicHoliday[]
}

export interface MonthlyRosterPlan {
  rosterId: string
  dates: string[]
  entries: RosterEntry[]
  validation: RosterValidationResult
}

/**
 * Placeholder monthly roster generator stub.
 * Full constraint-solving logic will be implemented in the roster generation milestone.
 */
export function planMonthlyRoster(
  input: MonthlyRosterGenerationInput,
): MonthlyRosterPlan {
  const dates = getMonthISODates(input.year, input.month)
  const entries: RosterEntry[] = []

  const validation = validateRosterEntries({
    entries,
    processes: input.processes,
    leaves: input.leaves,
    weeklyOffs: input.weeklyOffs,
    holidays: input.holidays,
    dates,
  })

  return {
    rosterId: input.rosterId,
    dates,
    entries,
    validation,
  }
}
