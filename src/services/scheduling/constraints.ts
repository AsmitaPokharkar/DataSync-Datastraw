import type {
  ISODateString,
  LeaveRequest,
  PublicHoliday,
  RosterConflict,
  RosterEntry,
  TimeWindow,
  WeeklyOffPattern,
} from '../../types'
import { getWeekdayFromISODate } from '../../utils/date'

function toMinutes(hhmm: string): number {
  const [hours, minutes] = hhmm.split(':').map(Number)
  return hours * 60 + minutes
}

/** Determine whether two same-day shift windows overlap. */
export function doTimeWindowsOverlap(a: TimeWindow, b: TimeWindow): boolean {
  const aStart = toMinutes(a.startTime)
  const aEnd = toMinutes(a.endTime)
  const bStart = toMinutes(b.startTime)
  const bEnd = toMinutes(b.endTime)
  return aStart < bEnd && bStart < aEnd
}

/** Detect overlapping assignments for the same employee on the same date. */
export function findOverlappingAssignmentConflicts(
  entries: readonly RosterEntry[],
): RosterConflict[] {
  const conflicts: RosterConflict[] = []
  const byEmployeeAndDate = new Map<string, RosterEntry[]>()

  for (const entry of entries) {
    const key = `${entry.employeeId}::${entry.date}`
    const group = byEmployeeAndDate.get(key)
    if (group) {
      group.push(entry)
    } else {
      byEmployeeAndDate.set(key, [entry])
    }
  }

  for (const group of byEmployeeAndDate.values()) {
    for (let i = 0; i < group.length; i++) {
      for (let j = i + 1; j < group.length; j++) {
        const first = group[i]
        const second = group[j]
        if (doTimeWindowsOverlap(first.shiftWindow, second.shiftWindow)) {
          conflicts.push({
            id: `overlap-${first.id}-${second.id}`,
            type: 'overlap',
            severity: 'error',
            date: first.date,
            employeeId: first.employeeId,
            entryIds: [first.id, second.id],
            message: `Overlapping shift assignments on ${first.date} (${first.shiftWindow.startTime}-${first.shiftWindow.endTime} and ${second.shiftWindow.startTime}-${second.shiftWindow.endTime}).`,
          })
        }
      }
    }
  }

  return conflicts
}

/** Check whether an employee has an approved leave covering the given date. */
export function isEmployeeOnApprovedLeave(
  employeeId: string,
  date: ISODateString,
  leaves: readonly LeaveRequest[],
): boolean {
  return leaves.some(
    (leave) =>
      leave.employeeId === employeeId &&
      leave.status === 'approved' &&
      date >= leave.startDate &&
      date <= leave.endDate,
  )
}

/** Check whether a date falls on an employee's active weekly-off pattern. */
export function isEmployeeWeeklyOff(
  employeeId: string,
  date: ISODateString,
  patterns: readonly WeeklyOffPattern[],
): boolean {
  const weekday = getWeekdayFromISODate(date)
  return patterns.some(
    (pattern) =>
      pattern.employeeId === employeeId &&
      date >= pattern.effectiveFrom &&
      (pattern.effectiveTo === null || date <= pattern.effectiveTo) &&
      pattern.weekdays.includes(weekday),
  )
}

/** Check whether a date is a mandatory public holiday for the given brand. */
export function isMandatoryPublicHoliday(
  date: ISODateString,
  brandId: string,
  holidays: readonly PublicHoliday[],
): boolean {
  return holidays.some(
    (holiday) =>
      holiday.date === date &&
      holiday.isMandatoryOff &&
      (!holiday.brandIds || holiday.brandIds.includes(brandId)),
  )
}
