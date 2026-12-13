import { describe, expect, it } from 'vitest'
import {
  evaluateEmployeeDateAvailability,
  evaluateProcessOperatingDay,
  type AvailabilityRuleSpec,
  type HolidayRuleSpec,
  type LeaveRuleSpec,
  type ProcessCalendarConfig,
  type ProcessRuleSpec,
} from '../../src/services/scheduling'

const HOLIDAYS: readonly HolidayRuleSpec[] = [
  {
    id: 'hol-1',
    name: 'Christmas Day',
    date: '2026-12-25', // Friday
    calendarName: 'GLOBAL',
    brandId: null,
    isMandatoryOff: true,
  },
  {
    id: 'hol-2',
    name: 'India Regional Holiday',
    date: '2026-12-28', // Monday
    calendarName: 'INDIA',
    brandId: null,
    isMandatoryOff: true,
  },
]

describe('Process operating calendars & minimum staffing rules (separate from employee schedules)', () => {
  it('supports 365-day operations including Sundays and public holidays', () => {
    const process: ProcessCalendarConfig = {
      processId: 'proc-365',
      brandId: 'brand-1',
      operatingCalendarMode: 'OPERATE_365',
      holidayCalendar: 'GLOBAL',
    }
    const rules: ProcessRuleSpec[] = [
      {
        id: 'r-sun',
        processId: 'proc-365',
        dayOfWeek: 0, // Sunday
        specificDate: null,
        isOperating: true,
        minimumStaffing: 3,
        shiftStart: '09:00:00',
        shiftEnd: '18:00:00',
        effectiveFrom: '2026-01-01',
        effectiveTo: null,
      },
      {
        id: 'r-fri',
        processId: 'proc-365',
        dayOfWeek: 5, // Friday
        specificDate: null,
        isOperating: true,
        minimumStaffing: 5,
        shiftStart: '08:00:00',
        shiftEnd: '20:00:00',
        effectiveFrom: '2026-01-01',
        effectiveTo: null,
      },
    ]

    // Sunday 2026-12-20
    const sundayEval = evaluateProcessOperatingDay(
      process,
      rules,
      HOLIDAYS,
      '2026-12-20',
    )
    expect(sundayEval.isOperating).toBe(true)
    expect(sundayEval.minimumStaffing).toBe(3)

    // Public holiday 2026-12-25 (Friday) still operates on 365-day mode
    const holidayEval = evaluateProcessOperatingDay(
      process,
      rules,
      HOLIDAYS,
      '2026-12-25',
    )
    expect(holidayEval.isOperating).toBe(true)
    expect(holidayEval.minimumStaffing).toBe(5)
  })

  it('supports every-day-except-public-holidays calendar', () => {
    const process: ProcessCalendarConfig = {
      processId: 'proc-ex-hol',
      brandId: 'brand-1',
      operatingCalendarMode: 'EXCEPT_HOLIDAYS',
      holidayCalendar: 'GLOBAL',
    }
    const rules: ProcessRuleSpec[] = [
      {
        id: 'r-sun',
        processId: 'proc-ex-hol',
        dayOfWeek: 0,
        specificDate: null,
        isOperating: true,
        minimumStaffing: 2,
        shiftStart: '09:00:00',
        shiftEnd: '18:00:00',
        effectiveFrom: '2026-01-01',
        effectiveTo: null,
      },
    ]

    // Sunday operates
    const sundayEval = evaluateProcessOperatingDay(
      process,
      rules,
      HOLIDAYS,
      '2026-12-20',
    )
    expect(sundayEval.isOperating).toBe(true)
    expect(sundayEval.minimumStaffing).toBe(2)

    // Public holiday closed
    const holidayEval = evaluateProcessOperatingDay(
      process,
      rules,
      HOLIDAYS,
      '2026-12-25',
    )
    expect(holidayEval.isOperating).toBe(false)
    expect(holidayEval.minimumStaffing).toBe(0)
  })

  it('supports Sundays-and-public-holidays-off calendar', () => {
    const process: ProcessCalendarConfig = {
      processId: 'proc-sun-hol-off',
      brandId: 'brand-1',
      operatingCalendarMode: 'SUNDAYS_AND_HOLIDAYS_OFF',
      holidayCalendar: 'INDIA',
    }
    const rules: ProcessRuleSpec[] = [
      {
        id: 'r-mon',
        processId: 'proc-sun-hol-off',
        dayOfWeek: 1,
        specificDate: null,
        isOperating: true,
        minimumStaffing: 4,
        shiftStart: '09:00:00',
        shiftEnd: '18:00:00',
        effectiveFrom: '2026-01-01',
        effectiveTo: null,
      },
    ]

    expect(
      evaluateProcessOperatingDay(process, rules, HOLIDAYS, '2026-12-20')
        .isOperating,
    ).toBe(false)
    expect(
      evaluateProcessOperatingDay(process, rules, HOLIDAYS, '2026-12-25')
        .isOperating,
    ).toBe(false)
    expect(
      evaluateProcessOperatingDay(process, rules, HOLIDAYS, '2026-12-28')
        .isOperating,
    ).toBe(false)
    expect(
      evaluateProcessOperatingDay(process, rules, HOLIDAYS, '2026-12-21'),
    ).toMatchObject({ isOperating: true, minimumStaffing: 4 })
  })

  it('supports different calendars for different processes under one brand and date-specific staffing overrides', () => {
    const csProcess: ProcessCalendarConfig = {
      processId: 'proc-cs',
      brandId: 'brand-1',
      operatingCalendarMode: 'OPERATE_365',
      holidayCalendar: 'GLOBAL',
    }
    const accProcess: ProcessCalendarConfig = {
      processId: 'proc-acc',
      brandId: 'brand-1',
      operatingCalendarMode: 'SUNDAYS_AND_HOLIDAYS_OFF',
      holidayCalendar: 'INDIA',
    }
    const rules: ProcessRuleSpec[] = [
      {
        id: 'r-cs-weekday',
        processId: 'proc-cs',
        dayOfWeek: 1,
        specificDate: null,
        isOperating: true,
        minimumStaffing: 3,
        shiftStart: '09:00:00',
        shiftEnd: '18:00:00',
        effectiveFrom: '2026-01-01',
        effectiveTo: null,
      },
      {
        id: 'r-cs-peak-date',
        processId: 'proc-cs',
        dayOfWeek: null,
        specificDate: '2026-12-28',
        isOperating: true,
        minimumStaffing: 7,
        shiftStart: '08:00:00',
        shiftEnd: '22:00:00',
        effectiveFrom: '2026-12-28',
        effectiveTo: null,
      },
    ]

    // On 2026-12-28 (Monday, INDIA holiday):
    // CS under brand-1 operates with peak date override = 7 staff
    const csEval = evaluateProcessOperatingDay(
      csProcess,
      rules,
      HOLIDAYS,
      '2026-12-28',
    )
    expect(csEval.isOperating).toBe(true)
    expect(csEval.minimumStaffing).toBe(7)

    // ACC under the SAME brand-1 is closed due to INDIA holiday calendar
    const accEval = evaluateProcessOperatingDay(
      accProcess,
      rules,
      HOLIDAYS,
      '2026-12-28',
    )
    expect(accEval.isOperating).toBe(false)
    expect(accEval.minimumStaffing).toBe(0)
  })
})

describe('Employee weekly-off patterns, date availability, preferences & leaves', () => {
  it('evaluates different weekly-off patterns, temporary unavailability, preferences, and approved leaves/comp-offs', () => {
    const availabilityRules: AvailabilityRuleSpec[] = [
      // emp-1 has Tue (2) & Wed (3) off
      {
        id: 'av-1',
        employeeId: 'emp-1',
        dayOfWeek: 2,
        specificDate: null,
        availabilityType: 'WEEKLY_OFF',
        isMandatory: true,
        preferredStart: null,
        preferredEnd: null,
        effectiveFrom: '2026-01-01',
        effectiveTo: null,
      },
      // emp-1 has soft preference on Thursday (4)
      {
        id: 'av-2',
        employeeId: 'emp-1',
        dayOfWeek: 4,
        specificDate: null,
        availabilityType: 'PREFERRED',
        isMandatory: false,
        preferredStart: '10:00:00',
        preferredEnd: '19:00:00',
        effectiveFrom: '2026-01-01',
        effectiveTo: null,
      },
      // emp-1 has temporary unavailability on specific date 2026-12-18 (Friday)
      {
        id: 'av-3',
        employeeId: 'emp-1',
        dayOfWeek: null,
        specificDate: '2026-12-18',
        availabilityType: 'UNAVAILABLE',
        isMandatory: true,
        preferredStart: null,
        preferredEnd: null,
        effectiveFrom: '2026-12-18',
        effectiveTo: null,
      },
    ]

    const leaves: LeaveRuleSpec[] = [
      {
        id: 'lv-1',
        employeeId: 'emp-1',
        leaveType: 'ANNUAL',
        startDate: '2026-12-21',
        endDate: '2026-12-21',
        status: 'approved',
      },
      {
        id: 'lv-2',
        employeeId: 'emp-1',
        leaveType: 'COMP_OFF',
        startDate: '2026-12-26',
        endDate: '2026-12-26',
        status: 'approved',
      },
      {
        id: 'lv-3',
        employeeId: 'emp-1',
        leaveType: 'ANNUAL',
        startDate: '2026-12-19',
        endDate: '2026-12-19',
        status: 'pending', // pending leave must not block yet
      },
    ]

    // Tuesday 2026-12-15 -> mandatory weekly off
    expect(
      evaluateEmployeeDateAvailability(
        'emp-1',
        '2026-12-15',
        availabilityRules,
        leaves,
      ),
    ).toMatchObject({ status: 'WEEKLY_OFF', isMandatoryBlock: true })

    // Thursday 2026-12-17 -> available with preference window
    expect(
      evaluateEmployeeDateAvailability(
        'emp-1',
        '2026-12-17',
        availabilityRules,
        leaves,
      ),
    ).toMatchObject({
      status: 'AVAILABLE',
      isMandatoryBlock: false,
      hasPreference: true,
      preferredWindow: { startTime: '10:00', endTime: '19:00' },
    })

    // Friday 2026-12-18 -> temporary date unavailability
    expect(
      evaluateEmployeeDateAvailability(
        'emp-1',
        '2026-12-18',
        availabilityRules,
        leaves,
      ),
    ).toMatchObject({ status: 'UNAVAILABLE', isMandatoryBlock: true })

    // Saturday 2026-12-19 -> pending leave does not block
    expect(
      evaluateEmployeeDateAvailability(
        'emp-1',
        '2026-12-19',
        availabilityRules,
        leaves,
      ),
    ).toMatchObject({ status: 'AVAILABLE', isMandatoryBlock: false })

    // Monday 2026-12-21 -> approved leave
    expect(
      evaluateEmployeeDateAvailability(
        'emp-1',
        '2026-12-21',
        availabilityRules,
        leaves,
      ),
    ).toMatchObject({ status: 'LEAVE', isMandatoryBlock: true })

    // Saturday 2026-12-26 -> approved comp-off
    expect(
      evaluateEmployeeDateAvailability(
        'emp-1',
        '2026-12-26',
        availabilityRules,
        leaves,
      ),
    ).toMatchObject({ status: 'COMP_OFF', isMandatoryBlock: true })
  })
})
