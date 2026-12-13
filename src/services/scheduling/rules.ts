import { parseISO } from 'date-fns'
import type {
  DbAvailabilityType,
  DbLeaveStatus,
  DbLeaveType,
  DbOperatingCalendarMode,
  ISODateString,
  TimeWindow,
} from '../../types'

export interface ProcessCalendarConfig {
  processId: string
  brandId: string
  operatingCalendarMode: DbOperatingCalendarMode
  holidayCalendar: string
}

export interface ProcessRuleSpec {
  id: string
  processId: string
  dayOfWeek: number | null
  specificDate: ISODateString | null
  isOperating: boolean
  minimumStaffing: number
  shiftStart: string | null
  shiftEnd: string | null
  effectiveFrom: ISODateString
  effectiveTo: ISODateString | null
}

export interface HolidayRuleSpec {
  id: string
  name: string
  date: ISODateString
  calendarName: string
  brandId: string | null
  isMandatoryOff: boolean
}

export interface ProcessOperatingEvaluation {
  isOperating: boolean
  minimumStaffing: number
  shiftWindow: TimeWindow | null
  reason: string
}

export interface AvailabilityRuleSpec {
  id: string
  employeeId: string
  dayOfWeek: number | null
  specificDate: ISODateString | null
  availabilityType: DbAvailabilityType
  isMandatory: boolean
  preferredStart: string | null
  preferredEnd: string | null
  effectiveFrom: ISODateString
  effectiveTo: ISODateString | null
  notes?: string | null
}

export interface LeaveRuleSpec {
  id: string
  employeeId: string
  leaveType: DbLeaveType
  startDate: ISODateString
  endDate: ISODateString
  status: DbLeaveStatus
}

export interface EmployeeAvailabilityEvaluation {
  status: 'AVAILABLE' | 'WEEKLY_OFF' | 'LEAVE' | 'COMP_OFF' | 'UNAVAILABLE'
  isMandatoryBlock: boolean
  preferredWindow: TimeWindow | null
  hasPreference: boolean
  reason: string
}

function getJsDayOfWeek(date: ISODateString): number {
  return parseISO(date).getDay()
}

function isEffectiveOnDate(
  date: ISODateString,
  effectiveFrom: ISODateString,
  effectiveTo: ISODateString | null,
): boolean {
  return date >= effectiveFrom && (effectiveTo === null || date <= effectiveTo)
}

function toWindow(
  start: string | null,
  end: string | null,
): TimeWindow | null {
  if (!start || !end) return null
  return {
    startTime: start.slice(0, 5),
    endTime: end.slice(0, 5),
  }
}

/**
 * Determine if a public holiday applies to a specific process calendar.
 * Matches brand-scoped holidays or global/matching calendar holidays.
 */
export function findApplicableHoliday(
  process: ProcessCalendarConfig,
  date: ISODateString,
  holidays: readonly HolidayRuleSpec[],
): HolidayRuleSpec | null {
  return (
    holidays.find((holiday) => {
      if (holiday.date !== date || !holiday.isMandatoryOff) return false
      if (holiday.brandId !== null) {
        return holiday.brandId === process.brandId
      }
      return (
        holiday.calendarName === process.holidayCalendar ||
        holiday.calendarName === 'GLOBAL'
      )
    }) ?? null
  )
}

/**
 * Evaluate a process's operating status and minimum staffing for a date.
 * Strictly independent of employee working schedules.
 */
export function evaluateProcessOperatingDay(
  process: ProcessCalendarConfig,
  rules: readonly ProcessRuleSpec[],
  holidays: readonly HolidayRuleSpec[],
  date: ISODateString,
): ProcessOperatingEvaluation {
  const processRules = rules.filter((r) => r.processId === process.processId)
  const dateOverride = processRules.find((r) => r.specificDate === date)

  if (dateOverride) {
    if (!dateOverride.isOperating) {
      return {
        isOperating: false,
        minimumStaffing: 0,
        shiftWindow: null,
        reason: `Date-specific rule marks process closed on ${date}.`,
      }
    }
    return {
      isOperating: true,
      minimumStaffing: dateOverride.minimumStaffing,
      shiftWindow: toWindow(dateOverride.shiftStart, dateOverride.shiftEnd),
      reason: `Date-specific staffing override (${dateOverride.minimumStaffing} required).`,
    }
  }

  const dayOfWeek = getJsDayOfWeek(date)
  const applicableHoliday = findApplicableHoliday(process, date, holidays)

  if (
    process.operatingCalendarMode === 'SUNDAYS_AND_HOLIDAYS_OFF' &&
    dayOfWeek === 0
  ) {
    return {
      isOperating: false,
      minimumStaffing: 0,
      shiftWindow: null,
      reason: 'Closed on Sunday (Sundays & public holidays off calendar).',
    }
  }

  if (
    (process.operatingCalendarMode === 'EXCEPT_HOLIDAYS' ||
      process.operatingCalendarMode === 'SUNDAYS_AND_HOLIDAYS_OFF') &&
    applicableHoliday
  ) {
    return {
      isOperating: false,
      minimumStaffing: 0,
      shiftWindow: null,
      reason: `Closed for public holiday: ${applicableHoliday.name}.`,
    }
  }

  const weekdayRule = processRules.find(
    (r) =>
      r.specificDate === null &&
      r.dayOfWeek === dayOfWeek &&
      isEffectiveOnDate(date, r.effectiveFrom, r.effectiveTo),
  )

  if (weekdayRule) {
    if (!weekdayRule.isOperating) {
      return {
        isOperating: false,
        minimumStaffing: 0,
        shiftWindow: null,
        reason: 'Weekday rule marks process non-operating.',
      }
    }
    return {
      isOperating: true,
      minimumStaffing: weekdayRule.minimumStaffing,
      shiftWindow: toWindow(weekdayRule.shiftStart, weekdayRule.shiftEnd),
      reason:
        process.operatingCalendarMode === 'OPERATE_365'
          ? '365-day operation active.'
          : 'Operating per weekday calendar.',
    }
  }

  return {
    isOperating: true,
    minimumStaffing: 0,
    shiftWindow: null,
    reason:
      process.operatingCalendarMode === 'OPERATE_365'
        ? '365-day operation active (no minimum rule configured).'
        : 'Operating day (no minimum rule configured).',
  }
}

/**
 * Evaluate an employee's working availability for a specific date.
 * Strictly separate from brand/process operating calendars.
 */
export function evaluateEmployeeDateAvailability(
  employeeId: string,
  date: ISODateString,
  availabilityRules: readonly AvailabilityRuleSpec[],
  leaves: readonly LeaveRuleSpec[],
): EmployeeAvailabilityEvaluation {
  const approvedLeave = leaves.find(
    (leave) =>
      leave.employeeId === employeeId &&
      leave.status === 'approved' &&
      date >= leave.startDate &&
      date <= leave.endDate,
  )

  if (approvedLeave) {
    const isCompOff = approvedLeave.leaveType === 'COMP_OFF'
    return {
      status: isCompOff ? 'COMP_OFF' : 'LEAVE',
      isMandatoryBlock: true,
      preferredWindow: null,
      hasPreference: false,
      reason: isCompOff
        ? 'Employee has an approved comp-off on this date.'
        : `Employee is on approved ${approvedLeave.leaveType} leave.`,
    }
  }

  const empRules = availabilityRules.filter((r) => r.employeeId === employeeId)
  const dateRule = empRules.find((r) => r.specificDate === date)

  if (dateRule) {
    const window = toWindow(dateRule.preferredStart, dateRule.preferredEnd)
    if (dateRule.availabilityType === 'UNAVAILABLE') {
      return {
        status: 'UNAVAILABLE',
        isMandatoryBlock: dateRule.isMandatory,
        preferredWindow: null,
        hasPreference: !dateRule.isMandatory,
        reason: dateRule.notes || 'Temporary unavailability on this date.',
      }
    }
    if (dateRule.availabilityType === 'WEEKLY_OFF') {
      return {
        status: 'WEEKLY_OFF',
        isMandatoryBlock: dateRule.isMandatory,
        preferredWindow: null,
        hasPreference: !dateRule.isMandatory,
        reason: dateRule.notes || 'Date-specific off.',
      }
    }
    return {
      status: 'AVAILABLE',
      isMandatoryBlock: false,
      preferredWindow: window,
      hasPreference: dateRule.availabilityType === 'PREFERRED',
      reason: dateRule.notes || 'Available by date override.',
    }
  }

  const dayOfWeek = getJsDayOfWeek(date)
  const weekdayRules = empRules.filter(
    (r) =>
      r.specificDate === null &&
      r.dayOfWeek === dayOfWeek &&
      isEffectiveOnDate(date, r.effectiveFrom, r.effectiveTo),
  )

  const mandatoryBlock = weekdayRules.find(
    (r) =>
      r.isMandatory &&
      (r.availabilityType === 'WEEKLY_OFF' ||
        r.availabilityType === 'UNAVAILABLE'),
  )
  if (mandatoryBlock) {
    return {
      status:
        mandatoryBlock.availabilityType === 'WEEKLY_OFF'
          ? 'WEEKLY_OFF'
          : 'UNAVAILABLE',
      isMandatoryBlock: true,
      preferredWindow: null,
      hasPreference: false,
      reason:
        mandatoryBlock.notes ||
        (mandatoryBlock.availabilityType === 'WEEKLY_OFF'
          ? 'Configured mandatory weekly off.'
          : 'Recurring mandatory unavailability.'),
    }
  }

  const softOff = weekdayRules.find(
    (r) =>
      !r.isMandatory &&
      (r.availabilityType === 'WEEKLY_OFF' ||
        r.availabilityType === 'UNAVAILABLE'),
  )
  if (softOff) {
    return {
      status:
        softOff.availabilityType === 'WEEKLY_OFF'
          ? 'WEEKLY_OFF'
          : 'UNAVAILABLE',
      isMandatoryBlock: false,
      preferredWindow: null,
      hasPreference: true,
      reason: softOff.notes || 'Soft off preference.',
    }
  }

  const preferredRule = weekdayRules.find(
    (r) =>
      r.availabilityType === 'PREFERRED' || r.availabilityType === 'AVAILABLE',
  )

  return {
    status: 'AVAILABLE',
    isMandatoryBlock: false,
    preferredWindow: preferredRule
      ? toWindow(preferredRule.preferredStart, preferredRule.preferredEnd)
      : null,
    hasPreference: preferredRule?.availabilityType === 'PREFERRED',
    reason: preferredRule?.notes || 'Available for scheduling.',
  }
}
