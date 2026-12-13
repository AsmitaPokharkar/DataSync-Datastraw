import { describe, expect, it } from 'vitest'
import {
  buildConflictDiagnosticViews,
  calculateCoverage,
  validateRoster,
  type AvailabilityRuleSpec,
  type EngineInput,
  type EngineRosterEntry,
  type HolidayRuleSpec,
  type LeaveRuleSpec,
  type ProcessRuleSpec,
} from '../../src/services/scheduling'

function createBaseInput(): EngineInput {
  return {
    rosterId: 'roster-2026-12',
    year: 2026,
    month: 12,
    employees: [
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
    ],
    brands: [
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
        resourceMode: 'single_resource',
        status: 'active',
      },
    ],
    processes: [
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
        operatingCalendarMode: 'EXCEPT_HOLIDAYS',
        holidayCalendar: 'GLOBAL',
        status: 'active',
      },
    ],
    processRules: [
      {
        id: 'r-cs',
        processId: 'proc-cs',
        dayOfWeek: null,
        specificDate: '2026-12-25',
        isOperating: true,
        minimumStaffing: 2,
        shiftStart: '09:00:00',
        shiftEnd: '18:00:00',
        effectiveFrom: '2026-12-25',
        effectiveTo: null,
      },
      {
        id: 'r-cs-10',
        processId: 'proc-cs',
        dayOfWeek: null,
        specificDate: '2026-12-10',
        isOperating: true,
        minimumStaffing: 1,
        shiftStart: '09:00:00',
        shiftEnd: '18:00:00',
        effectiveFrom: '2026-12-10',
        effectiveTo: null,
      },
      {
        id: 'r-acc-10',
        processId: 'proc-acc',
        dayOfWeek: null,
        specificDate: '2026-12-10',
        isOperating: true,
        minimumStaffing: 1,
        shiftStart: '09:00:00',
        shiftEnd: '18:00:00',
        effectiveFrom: '2026-12-10',
        effectiveTo: null,
      },
    ] satisfies ProcessRuleSpec[],
    assignments: [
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
        employeeId: 'emp-1',
        brandId: 'brand-2',
        processId: 'proc-acc',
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
        processId: 'proc-cs',
        isPrimary: true,
        allocationWeight: 1,
        effectiveFrom: '2026-01-01',
        effectiveTo: null,
        status: 'active',
      },
    ],
    availabilityRules: [
      // emp-1 mandatory weekly off on Sunday 2026-12-20
      {
        id: 'av-wo',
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
      // emp-2 soft preferred shift window on Thursday (4) 2026-12-10
      {
        id: 'av-pref',
        employeeId: 'emp-2',
        dayOfWeek: 4,
        specificDate: null,
        availabilityType: 'PREFERRED',
        isMandatory: false,
        preferredStart: '10:00:00',
        preferredEnd: '19:00:00',
        effectiveFrom: '2026-01-01',
        effectiveTo: null,
        notes: 'Late morning preference',
      },
      // emp-2 temporarily unavailable on 2026-12-25
      {
        id: 'av-unavail',
        employeeId: 'emp-2',
        dayOfWeek: null,
        specificDate: '2026-12-25',
        availabilityType: 'UNAVAILABLE',
        isMandatory: true,
        preferredStart: null,
        preferredEnd: null,
        effectiveFrom: '2026-12-25',
        effectiveTo: null,
        notes: 'Holiday travel',
      },
    ] satisfies AvailabilityRuleSpec[],
    leaves: [
      // emp-1 approved leave on 2026-12-25
      {
        id: 'lv-1',
        employeeId: 'emp-1',
        leaveType: 'ANNUAL',
        startDate: '2026-12-25',
        endDate: '2026-12-25',
        status: 'approved',
      },
    ] satisfies LeaveRuleSpec[],
    holidays: [
      {
        id: 'hol-1',
        name: 'Christmas Day',
        date: '2026-12-25',
        calendarName: 'GLOBAL',
        brandId: null,
        isMandatoryOff: true,
      },
    ] satisfies HolidayRuleSpec[],
  }
}

describe('Conflict Detection & Validation Engine (all 9 conflict categories)', () => {
  it('detects no-available-employee, public holiday coverage gaps, incompatible shifts, cross-brand impacts, leave/weekly-off conflicts, and preference warnings', () => {
    const input = createBaseInput()
    const dates = ['2026-12-10', '2026-12-20', '2026-12-25']

    const entries: EngineRosterEntry[] = [
      // 1. Overlapping + Cross-brand single-resource impact for emp-1 on 2026-12-10
      // Plus incompatible shift window (07:00-12:00 starts before 09:00 operating start)
      {
        id: 'e-1',
        rosterId: input.rosterId,
        date: '2026-12-10',
        employeeId: 'emp-1',
        brandId: 'brand-1',
        processId: 'proc-cs',
        rosterStatus: 'WORKING',
        shiftWindow: { startTime: '07:00', endTime: '12:00' },
        source: 'manual',
        explanation: 'Early cross-brand shift 1',
      },
      {
        id: 'e-2',
        rosterId: input.rosterId,
        date: '2026-12-10',
        employeeId: 'emp-1',
        brandId: 'brand-2',
        processId: 'proc-acc',
        rosterStatus: 'WORKING',
        shiftWindow: { startTime: '11:00', endTime: '18:00' },
        source: 'manual',
        explanation: 'Single-resource brand shift 2',
      },
      // 2. Preference violation for emp-2 on 2026-12-10 (09:00-18:00 vs preferred 10:00-19:00)
      {
        id: 'e-3',
        rosterId: input.rosterId,
        date: '2026-12-10',
        employeeId: 'emp-2',
        brandId: 'brand-1',
        processId: 'proc-cs',
        rosterStatus: 'WORKING',
        shiftWindow: { startTime: '09:00', endTime: '18:00' },
        source: 'manual',
        explanation: 'Preference mismatch',
      },
      // 3. Weekly-off violation for emp-1 on Sunday 2026-12-20
      {
        id: 'e-4',
        rosterId: input.rosterId,
        date: '2026-12-20',
        employeeId: 'emp-1',
        brandId: 'brand-1',
        processId: 'proc-cs',
        rosterStatus: 'WORKING',
        shiftWindow: { startTime: '09:00', endTime: '18:00' },
        source: 'manual',
        explanation: 'Weekly off conflict',
      },
      // 4. Approved leave + closed holiday process on 2026-12-25:
      // emp-1 on approved leave; proc-acc closed for Christmas; proc-cs has 0 available staff
      {
        id: 'e-5',
        rosterId: input.rosterId,
        date: '2026-12-25',
        employeeId: 'emp-1',
        brandId: 'brand-2',
        processId: 'proc-acc',
        rosterStatus: 'WORKING',
        shiftWindow: { startTime: '09:00', endTime: '18:00' },
        source: 'manual',
        explanation: 'Leave & holiday closed conflict',
      },
    ]

    const coverage = calculateCoverage({
      dates,
      brands: input.brands,
      processes: input.processes,
      processRules: input.processRules,
      holidays: input.holidays,
      entries,
    })

    const validation = validateRoster(input, dates, entries, coverage)

    expect(validation.isValid).toBe(false)
    expect(validation.hasBlockingErrors).toBe(true)

    const blockingTypes = new Set(
      validation.blockingConflicts.map((c) => c.type),
    )

    // Mandatory blocking conflict types detected
    expect(blockingTypes.has('overlap')).toBe(true)
    expect(blockingTypes.has('cross_brand_impact')).toBe(true)
    expect(blockingTypes.has('incompatible_shift')).toBe(true)
    expect(blockingTypes.has('weekly_off')).toBe(true)
    expect(blockingTypes.has('on_leave')).toBe(true)
    expect(blockingTypes.has('process_closed')).toBe(true)
    expect(blockingTypes.has('no_available_employee')).toBe(true)

    // Preference violations separated into non-blocking preferenceWarnings
    expect(validation.preferenceWarnings.length).toBeGreaterThanOrEqual(1)
    expect(validation.preferenceWarnings[0]?.type).toBe('preference_violation')
    expect(validation.preferenceWarnings[0]?.severity).toBe('warning')

    // Every diagnostic view includes required display fields
    const views = buildConflictDiagnosticViews(input, validation.allConflicts)
    for (const view of views) {
      expect(view.typeLabel.length).toBeGreaterThan(0)
      expect(view.date).toMatch(/^\d{4}-\d{2}-\d{2}$/)
      expect(view.brandName.length).toBeGreaterThan(0)
      expect(view.processName.length).toBeGreaterThan(0)
      expect(view.employeeName.length).toBeGreaterThan(0)
      expect(view.explanation.length).toBeGreaterThan(0)
      expect(view.suggestedResolution.length).toBeGreaterThan(0)
    }

    const noAvailView = views.find((v) => v.type === 'no_available_employee')
    expect(noAvailView).toMatchObject({
      date: '2026-12-25',
      requiredStaffing: 2,
      availableStaffing: 0,
      severity: 'error',
    })
  })

  it('detects public_holiday_coverage gap when some staff are available on a holiday but fewer than minimum required', () => {
    const input = createBaseInput()
    // Remove emp-2 unavailability on 2026-12-25 so 1 of 2 required staff is available
    input.availabilityRules = input.availabilityRules.filter(
      (r) => r.id !== 'av-unavail',
    )

    const dates = ['2026-12-25']
    const entries: EngineRosterEntry[] = [
      {
        id: 'e-ok',
        rosterId: input.rosterId,
        date: '2026-12-25',
        employeeId: 'emp-2',
        brandId: 'brand-1',
        processId: 'proc-cs',
        rosterStatus: 'WORKING',
        shiftWindow: { startTime: '09:00', endTime: '18:00' },
        source: 'generated',
        explanation: 'Holiday coverage',
      },
    ]

    const coverage = calculateCoverage({
      dates,
      brands: input.brands,
      processes: input.processes,
      processRules: input.processRules,
      holidays: input.holidays,
      entries,
    })

    const validation = validateRoster(input, dates, entries, coverage)
    const holidayGap = validation.blockingConflicts.find(
      (c) => c.type === 'public_holiday_coverage',
    )
    expect(holidayGap).toBeDefined()
    expect(holidayGap?.requiredStaffing).toBe(2)
    expect(holidayGap?.availableStaffing).toBe(1)
  })
})
