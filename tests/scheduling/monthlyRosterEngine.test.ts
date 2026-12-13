import { describe, expect, it } from 'vitest'
import {
  calculateCoverage,
  generateMonthlyRoster,
  validateRoster,
  type AvailabilityRuleSpec,
  type EngineAssignment,
  type EngineBrand,
  type EngineEmployee,
  type EngineInput,
  type EngineProcess,
  type EngineRosterEntry,
  type HolidayRuleSpec,
  type LeaveRuleSpec,
  type ProcessRuleSpec,
} from '../../src/services/scheduling'

function makeWeekdayRules(
  processId: string,
  minimumStaffing: number,
  shiftStart = '09:00:00',
  shiftEnd = '18:00:00',
  weekdays: readonly number[] = [0, 1, 2, 3, 4, 5, 6],
): ProcessRuleSpec[] {
  return weekdays.map((day) => ({
    id: `rule-${processId}-${day}`,
    processId,
    dayOfWeek: day,
    specificDate: null,
    isOperating: true,
    minimumStaffing,
    shiftStart,
    shiftEnd,
    effectiveFrom: '2026-01-01',
    effectiveTo: null,
  }))
}

function buildBaselineInput(): EngineInput {
  const employees: EngineEmployee[] = [
    {
      id: 'emp-1',
      employeeCode: 'DS-101',
      fullName: 'Ananya Rao',
      podId: 'pod-1',
      status: 'active',
    },
    {
      id: 'emp-2',
      employeeCode: 'DS-102',
      fullName: 'Rohan Mehta',
      podId: 'pod-1',
      status: 'active',
    },
    {
      id: 'emp-3',
      employeeCode: 'DS-103',
      fullName: 'Elena Vance',
      podId: 'pod-1',
      status: 'active',
    },
  ]

  const brands: EngineBrand[] = [
    {
      id: 'brand-1',
      name: 'Velora Skincare',
      podId: 'pod-1',
      resourceMode: 'multi_resource',
      status: 'active',
    },
    {
      id: 'brand-2',
      name: 'Solis Nutrition',
      podId: 'pod-1',
      resourceMode: 'multi_resource',
      status: 'active',
    },
  ]

  const processes: EngineProcess[] = [
    {
      id: 'proc-cs',
      brandId: 'brand-1',
      name: 'Velora CS',
      processType: 'CS',
      operatingCalendarMode: 'OPERATE_365',
      holidayCalendar: 'GLOBAL',
      status: 'active',
    },
    {
      id: 'proc-acc',
      brandId: 'brand-2',
      name: 'Solis ACC',
      processType: 'ACC',
      operatingCalendarMode: 'SUNDAYS_AND_HOLIDAYS_OFF',
      holidayCalendar: 'GLOBAL',
      status: 'active',
    },
  ]

  const processRules: ProcessRuleSpec[] = [
    ...makeWeekdayRules('proc-cs', 1, '09:00:00', '13:00:00'),
    ...makeWeekdayRules('proc-acc', 1, '14:00:00', '18:00:00', [1, 2, 3, 4, 5, 6]),
  ]

  const assignments: EngineAssignment[] = [
    {
      id: 'asg-1',
      employeeId: 'emp-1',
      brandId: 'brand-1',
      processId: 'proc-cs',
      isPrimary: true,
      allocationWeight: 1,
      effectiveFrom: '2026-01-01',
      effectiveTo: null,
      status: 'active',
    },
    {
      id: 'asg-2',
      employeeId: 'emp-2',
      brandId: 'brand-1',
      processId: 'proc-cs',
      isPrimary: true,
      allocationWeight: 1,
      effectiveFrom: '2026-01-01',
      effectiveTo: null,
      status: 'active',
    },
    {
      id: 'asg-3',
      employeeId: 'emp-3',
      brandId: 'brand-1',
      processId: 'proc-cs',
      isPrimary: false,
      allocationWeight: 0.5,
      effectiveFrom: '2026-01-01',
      effectiveTo: null,
      status: 'active',
    },
    {
      id: 'asg-4',
      employeeId: 'emp-2',
      brandId: 'brand-2',
      processId: 'proc-acc',
      isPrimary: true,
      allocationWeight: 1,
      effectiveFrom: '2026-01-01',
      effectiveTo: null,
      status: 'active',
    },
    {
      id: 'asg-5',
      employeeId: 'emp-3',
      brandId: 'brand-2',
      processId: 'proc-acc',
      isPrimary: true,
      allocationWeight: 1,
      effectiveFrom: '2026-01-01',
      effectiveTo: null,
      status: 'active',
    },
  ]

  const availabilityRules: AvailabilityRuleSpec[] = [
    // emp-1 off Sunday
    {
      id: 'av-1',
      employeeId: 'emp-1',
      dayOfWeek: 0,
      specificDate: null,
      availabilityType: 'WEEKLY_OFF',
      isMandatory: true,
      preferredStart: null,
      preferredEnd: null,
      effectiveFrom: '2026-01-01',
      effectiveTo: null,
      notes: 'Sunday off',
    },
    // emp-2 off Tuesday
    {
      id: 'av-2',
      employeeId: 'emp-2',
      dayOfWeek: 2,
      specificDate: null,
      availabilityType: 'WEEKLY_OFF',
      isMandatory: true,
      preferredStart: null,
      preferredEnd: null,
      effectiveFrom: '2026-01-01',
      effectiveTo: null,
      notes: 'Tuesday off',
    },
    // emp-3 temporarily unavailable on 2026-12-16
    {
      id: 'av-3',
      employeeId: 'emp-3',
      dayOfWeek: null,
      specificDate: '2026-12-16',
      availabilityType: 'UNAVAILABLE',
      isMandatory: true,
      preferredStart: null,
      preferredEnd: null,
      effectiveFrom: '2026-12-16',
      effectiveTo: null,
      notes: 'Medical appointment',
    },
  ]

  const leaves: LeaveRuleSpec[] = [
    {
      id: 'lv-1',
      employeeId: 'emp-1',
      leaveType: 'ANNUAL',
      startDate: '2026-12-10',
      endDate: '2026-12-11',
      status: 'approved',
    },
    {
      id: 'lv-2',
      employeeId: 'emp-2',
      leaveType: 'COMP_OFF',
      startDate: '2026-12-19',
      endDate: '2026-12-19',
      status: 'approved',
    },
  ]

  const holidays: HolidayRuleSpec[] = [
    {
      id: 'hol-1',
      name: 'Christmas Day',
      date: '2026-12-25',
      calendarName: 'GLOBAL',
      brandId: null,
      isMandatoryOff: true,
    },
  ]

  return {
    rosterId: 'roster-2026-12',
    year: 2026,
    month: 12,
    employees,
    brands,
    processes,
    processRules,
    assignments,
    availabilityRules,
    leaves,
    holidays,
  }
}

describe('Monthly Roster Generation Engine (generateMonthlyRoster)', () => {
  it('generates a complete valid monthly roster honoring calendars, leaves, comp-offs, weekly offs, and holidays', () => {
    const input = buildBaselineInput()
    const result = generateMonthlyRoster(input)

    expect(result.status).toBe('VALID')
    expect(result.isValid).toBe(true)
    expect(result.dates).toHaveLength(31)
    expect(result.validation.blockingConflicts).toHaveLength(0)

    // Coverage is 100% for every brand and process
    for (const procCov of result.coverage.byProcess) {
      expect(procCov.coveragePercent).toBe(100)
      expect(procCov.totalGapShifts).toBe(0)
    }
    for (const brandCov of result.coverage.byBrand) {
      expect(brandCov.coveragePercent).toBe(100)
    }

    // emp-1 never works on approved leave (2026-12-10, 2026-12-11) or Sunday weekly offs
    const emp1Leaves = result.entries.filter(
      (e) =>
        e.employeeId === 'emp-1' &&
        (e.date === '2026-12-10' || e.date === '2026-12-11'),
    )
    expect(emp1Leaves.every((e) => e.rosterStatus === 'LEAVE')).toBe(true)

    // emp-2 never works on approved comp-off (2026-12-19)
    const emp2CompOff = result.entries.find(
      (e) => e.employeeId === 'emp-2' && e.date === '2026-12-19',
    )
    expect(emp2CompOff?.rosterStatus).toBe('COMP_OFF')

    // emp-3 never works on unavailable date (2026-12-16)
    const emp3Unavail = result.entries.find(
      (e) => e.employeeId === 'emp-3' && e.date === '2026-12-16',
    )
    expect(emp3Unavail?.rosterStatus).toBe('WEEKLY_OFF')

    // 365-day process (proc-cs) still staffed on Christmas (2026-12-25) while proc-acc is closed
    const xmasCsWorking = result.entries.filter(
      (e) =>
        e.date === '2026-12-25' &&
        e.processId === 'proc-cs' &&
        e.rosterStatus === 'WORKING',
    )
    const xmasAccWorking = result.entries.filter(
      (e) =>
        e.date === '2026-12-25' &&
        e.processId === 'proc-acc' &&
        e.rosterStatus === 'WORKING',
    )
    expect(xmasCsWorking).toHaveLength(1)
    expect(xmasAccWorking).toHaveLength(0)

    // PUBLIC_HOLIDAY status emitted for idle employees assigned to holiday-closed processes
    expect(result.diagnostics.totalHolidayEntries).toBeGreaterThanOrEqual(1)
  })

  it('produces identical deterministic outputs regardless of input array order', () => {
    const inputA = buildBaselineInput()
    const inputB: EngineInput = {
      ...inputA,
      employees: [...inputA.employees].reverse(),
      brands: [...inputA.brands].reverse(),
      processes: [...inputA.processes].reverse(),
      assignments: [...inputA.assignments].reverse(),
    }

    const resultA = generateMonthlyRoster(inputA)
    const resultB = generateMonthlyRoster(inputB)

    expect(resultA).toEqual(resultB)
  })

  it('prioritizes mandatory coverage over soft preferences and reports preference warnings separately', () => {
    const input: EngineInput = {
      rosterId: 'roster-pref-test',
      year: 2026,
      month: 12,
      employees: [
        {
          id: 'emp-1',
          employeeCode: 'DS-101',
          fullName: 'Ananya Rao',
          podId: null,
          status: 'active',
        },
      ],
      brands: [
        {
          id: 'brand-1',
          name: 'Velora Skincare',
          podId: null,
          resourceMode: 'single_resource',
          status: 'active',
        },
      ],
      processes: [
        {
          id: 'proc-1',
          brandId: 'brand-1',
          name: 'Order CS',
          processType: 'CS',
          operatingCalendarMode: 'OPERATE_365',
          holidayCalendar: 'GLOBAL',
          status: 'active',
        },
      ],
      processRules: makeWeekdayRules('proc-1', 1, '09:00:00', '18:00:00'),
      assignments: [
        {
          id: 'asg-1',
          employeeId: 'emp-1',
          brandId: 'brand-1',
          processId: 'proc-1',
          isPrimary: true,
          allocationWeight: 1,
          effectiveFrom: '2026-01-01',
          effectiveTo: null,
          status: 'active',
        },
      ],
      availabilityRules: [
        // Soft preference: prefers Sunday off (isMandatory = false)
        {
          id: 'av-soft',
          employeeId: 'emp-1',
          dayOfWeek: 0,
          specificDate: null,
          availabilityType: 'WEEKLY_OFF',
          isMandatory: false,
          preferredStart: null,
          preferredEnd: null,
          effectiveFrom: '2026-01-01',
          effectiveTo: null,
          notes: 'Prefers Sundays off when covered',
        },
      ],
      leaves: [],
      holidays: [],
    }

    const result = generateMonthlyRoster(input)

    // Mandatory staffing must override soft preference so roster remains VALID
    expect(result.status).toBe('VALID')
    expect(result.isValid).toBe(true)
    expect(result.validation.blockingConflicts).toHaveLength(0)
    // Sundays in Dec 2026 (Dec 6, 13, 20, 27) should emit 4 soft preference warnings
    expect(result.validation.preferenceWarnings).toHaveLength(4)
    expect(result.validation.preferenceWarnings[0]?.type).toBe(
      'preference_violation',
    )
  })

  it('recovers from scarce-pool conflicts via swap repair when a naive primary choice would block another process', () => {
    // 2 overlapping processes (09:00-18:00) on Monday 2026-12-07:
    // emp-1 can work proc-A (primary) and proc-B (secondary)
    // emp-2 can ONLY work proc-A (primary)
    // Both have equal slack on proc-A vs proc-B unless swap repair/MRV resolves it cleanly.
    const input: EngineInput = {
      rosterId: 'roster-swap',
      year: 2026,
      month: 12,
      employees: [
        {
          id: 'emp-1',
          employeeCode: 'DS-101',
          fullName: 'Ananya Rao',
          podId: null,
          status: 'active',
        },
        {
          id: 'emp-2',
          employeeCode: 'DS-102',
          fullName: 'Rohan Mehta',
          podId: null,
          status: 'active',
        },
      ],
      brands: [
        {
          id: 'brand-1',
          name: 'Velora',
          podId: null,
          resourceMode: 'multi_resource',
          status: 'active',
        },
      ],
      processes: [
        {
          id: 'proc-a',
          brandId: 'brand-1',
          name: 'Process A',
          processType: 'CS',
          operatingCalendarMode: 'OPERATE_365',
          holidayCalendar: 'GLOBAL',
          status: 'active',
        },
        {
          id: 'proc-b',
          brandId: 'brand-1',
          name: 'Process B',
          processType: 'NDR',
          operatingCalendarMode: 'OPERATE_365',
          holidayCalendar: 'GLOBAL',
          status: 'active',
        },
      ],
      processRules: [
        {
          id: 'r-a',
          processId: 'proc-a',
          dayOfWeek: null,
          specificDate: '2026-12-07',
          isOperating: true,
          minimumStaffing: 1,
          shiftStart: '09:00:00',
          shiftEnd: '18:00:00',
          effectiveFrom: '2026-12-07',
          effectiveTo: null,
        },
        {
          id: 'r-b',
          processId: 'proc-b',
          dayOfWeek: null,
          specificDate: '2026-12-07',
          isOperating: true,
          minimumStaffing: 1,
          shiftStart: '09:00:00',
          shiftEnd: '18:00:00',
          effectiveFrom: '2026-12-07',
          effectiveTo: null,
        },
      ],
      assignments: [
        {
          id: 'asg-1',
          employeeId: 'emp-1',
          brandId: 'brand-1',
          processId: 'proc-a',
          isPrimary: true,
          allocationWeight: 1,
          effectiveFrom: '2026-01-01',
          effectiveTo: null,
          status: 'active',
        },
        {
          id: 'asg-2',
          employeeId: 'emp-1',
          brandId: 'brand-1',
          processId: 'proc-b',
          isPrimary: false,
          allocationWeight: 0.5,
          effectiveFrom: '2026-01-01',
          effectiveTo: null,
          status: 'active',
        },
        {
          id: 'asg-3',
          employeeId: 'emp-2',
          brandId: 'brand-1',
          processId: 'proc-a',
          isPrimary: true,
          allocationWeight: 1,
          effectiveFrom: '2026-01-01',
          effectiveTo: null,
          status: 'active',
        },
      ],
      availabilityRules: [],
      leaves: [],
      holidays: [],
    }

    const result = generateMonthlyRoster(input)
    expect(result.status).toBe('VALID')
    expect(result.isValid).toBe(true)

    const dec7Entries = result.entries.filter(
      (e) => e.date === '2026-12-07' && e.rosterStatus === 'WORKING',
    )
    expect(dec7Entries).toHaveLength(2)
    expect(dec7Entries.find((e) => e.processId === 'proc-b')?.employeeId).toBe(
      'emp-1',
    )
    expect(dec7Entries.find((e) => e.processId === 'proc-a')?.employeeId).toBe(
      'emp-2',
    )
  })

  it('never silently marks an unsolvable roster valid and explains root causes clearly', () => {
    const input = buildBaselineInput()
    // Require 3 staff on proc-cs on 2026-12-10 when emp-1 is on approved leave (leaving max 2)
    input.processRules.push({
      id: 'rule-spike',
      processId: 'proc-cs',
      dayOfWeek: null,
      specificDate: '2026-12-10',
      isOperating: true,
      minimumStaffing: 3,
      shiftStart: '09:00:00',
      shiftEnd: '13:00:00',
      effectiveFrom: '2026-12-10',
      effectiveTo: null,
    })

    const result = generateMonthlyRoster(input)

    expect(result.status).toBe('INVALID_UNSOLVABLE')
    expect(result.isValid).toBe(false)
    expect(result.validation.hasBlockingErrors).toBe(true)
    expect(result.coverage.dailyGaps).toHaveLength(1)
    expect(result.coverage.dailyGaps[0]).toMatchObject({
      date: '2026-12-10',
      processId: 'proc-cs',
      requiredCount: 3,
      assignedCount: 2,
    })

    const unsolvable = result.validation.blockingConflicts.find(
      (c) => c.type === 'unsolvable' && c.date === '2026-12-10',
    )
    expect(unsolvable).toBeDefined()
    expect(unsolvable?.explanation).toContain('approved leave/comp-off')
    expect(result.diagnostics.unsolvableReasons.length).toBeGreaterThanOrEqual(1)
  })

  it('balances working shifts and weekly offs fairly across equal candidates', () => {
    const input: EngineInput = {
      rosterId: 'roster-fairness',
      year: 2026,
      month: 12,
      employees: [
        {
          id: 'emp-1',
          employeeCode: 'DS-101',
          fullName: 'Alice',
          podId: null,
          status: 'active',
        },
        {
          id: 'emp-2',
          employeeCode: 'DS-102',
          fullName: 'Bob',
          podId: null,
          status: 'active',
        },
      ],
      brands: [
        {
          id: 'brand-1',
          name: 'Velora',
          podId: null,
          resourceMode: 'multi_resource',
          status: 'active',
        },
      ],
      processes: [
        {
          id: 'proc-1',
          brandId: 'brand-1',
          name: 'Support',
          processType: 'CS',
          operatingCalendarMode: 'OPERATE_365',
          holidayCalendar: 'GLOBAL',
          status: 'active',
        },
      ],
      processRules: makeWeekdayRules('proc-1', 1),
      assignments: [
        {
          id: 'asg-1',
          employeeId: 'emp-1',
          brandId: 'brand-1',
          processId: 'proc-1',
          isPrimary: true,
          allocationWeight: 1,
          effectiveFrom: '2026-01-01',
          effectiveTo: null,
          status: 'active',
        },
        {
          id: 'asg-2',
          employeeId: 'emp-2',
          brandId: 'brand-1',
          processId: 'proc-1',
          isPrimary: true,
          allocationWeight: 1,
          effectiveFrom: '2026-01-01',
          effectiveTo: null,
          status: 'active',
        },
      ],
      availabilityRules: [],
      leaves: [],
      holidays: [],
    }

    const result = generateMonthlyRoster(input)
    expect(result.status).toBe('VALID')

    const emp1Shifts = result.entries.filter(
      (e) => e.employeeId === 'emp-1' && e.rosterStatus === 'WORKING',
    ).length
    const emp2Shifts = result.entries.filter(
      (e) => e.employeeId === 'emp-2' && e.rosterStatus === 'WORKING',
    ).length

    // 31 days split fairly: 16 and 15
    expect(Math.abs(emp1Shifts - emp2Shifts)).toBeLessThanOrEqual(1)
  })
})

describe('validateRoster direct constraint & conflict checks', () => {
  it('detects overlapping shifts, leave/off conflicts, closed process days, and invalid assignments', () => {
    const input = buildBaselineInput()
    const dates = ['2026-12-10', '2026-12-25']

    const badEntries: EngineRosterEntry[] = [
      // Overlap for emp-2 on 2026-12-10 + emp-2 lacks active assignment? (has both, so tests overlap)
      {
        id: 'bad-1',
        rosterId: input.rosterId,
        date: '2026-12-10',
        employeeId: 'emp-2',
        brandId: 'brand-1',
        processId: 'proc-cs',
        rosterStatus: 'WORKING',
        shiftWindow: { startTime: '09:00', endTime: '15:00' },
        source: 'manual',
        explanation: 'Manual edit 1',
      },
      {
        id: 'bad-2',
        rosterId: input.rosterId,
        date: '2026-12-10',
        employeeId: 'emp-2',
        brandId: 'brand-2',
        processId: 'proc-acc',
        rosterStatus: 'WORKING',
        shiftWindow: { startTime: '14:00', endTime: '18:00' },
        source: 'manual',
        explanation: 'Manual edit 2',
      },
      // emp-1 scheduled on approved leave (2026-12-10)
      {
        id: 'bad-3',
        rosterId: input.rosterId,
        date: '2026-12-10',
        employeeId: 'emp-1',
        brandId: 'brand-1',
        processId: 'proc-cs',
        rosterStatus: 'WORKING',
        shiftWindow: { startTime: '09:00', endTime: '13:00' },
        source: 'manual',
        explanation: 'Manual leave conflict',
      },
      // proc-acc scheduled on Christmas public holiday (closed) + emp-1 not assigned to proc-acc
      {
        id: 'bad-4',
        rosterId: input.rosterId,
        date: '2026-12-25',
        employeeId: 'emp-1',
        brandId: 'brand-2',
        processId: 'proc-acc',
        rosterStatus: 'WORKING',
        shiftWindow: { startTime: '14:00', endTime: '18:00' },
        source: 'manual',
        explanation: 'Manual holiday & unassigned conflict',
      },
    ]

    const coverage = calculateCoverage({
      dates,
      brands: input.brands,
      processes: input.processes,
      processRules: input.processRules,
      holidays: input.holidays,
      entries: badEntries,
    })

    const validation = validateRoster(input, dates, badEntries, coverage)

    expect(validation.isValid).toBe(false)
    expect(validation.hasBlockingErrors).toBe(true)

    const types = new Set(validation.blockingConflicts.map((c) => c.type))
    expect(types.has('overlap')).toBe(true)
    expect(types.has('on_leave')).toBe(true)
    expect(types.has('process_closed')).toBe(true)
    expect(types.has('invalid_assignment')).toBe(true)
    expect(
      types.has('coverage_gap') || types.has('public_holiday_coverage'),
    ).toBe(true)
  })
})
