import type { ISODateString } from '../../types'
import { doTimeWindowsOverlap } from './constraints'
import { generateMonthlyRoster } from './generateRoster'
import {
  evaluateEmployeeDateAvailability,
  evaluateProcessOperatingDay,
  type AvailabilityRuleSpec,
} from './rules'
import type {
  BrandCoverageSummary,
  EngineBrand,
  EngineEmployee,
  EngineInput,
  EngineProcess,
  EngineRosterEntry,
  GenerationResult,
  RosterGenerationStatus,
  SchedulingConflict,
} from './schedulingTypes'
import { isAssignmentActiveOnDate } from './validateRoster'

export interface RosterSimulationRequest {
  employeeId: string
  unavailableDates: readonly ISODateString[]
  reason?: string
}

export interface AffectedProcessComparison {
  processId: string
  brandId: string
  brandName: string
  processName: string
  date: ISODateString
  requiredStaffing: number
  beforeAssigned: number
  afterAssigned: number
  gapCount: number
  hasAlternateAssignedResource: boolean
  validAlternateEmployees: Array<{
    employeeId: string
    employeeCode: string
    fullName: string
    isPrimary: boolean
  }>
  excludedUnassignedNote: string
  status: 'COVERED' | 'REALLOCATED' | 'UNSOLVABLE_GAP'
}

export interface BrandComparisonRow {
  brandId: string
  brandName: string
  resourceMode: EngineBrand['resourceMode']
  beforeRequired: number
  beforeAssigned: number
  beforeCoveragePercent: number
  afterRequired: number
  afterAssigned: number
  afterCoveragePercent: number
  deltaGapShifts: number
}

export interface ReallocatedShiftItem {
  date: ISODateString
  brandName: string
  processName: string
  previousEmployeeName: string
  replacementEmployeeName: string
}

export interface SimulationReport {
  unavailableEmployee: EngineEmployee
  unavailableDates: ISODateString[]
  reason: string
  publishedRosterUntouched: true
  beforeStatus: RosterGenerationStatus
  afterStatus: RosterGenerationStatus
  canMaintainCoverage: boolean
  beforeRoster: GenerationResult
  afterRoster: GenerationResult
  affectedBrands: BrandComparisonRow[]
  affectedProcesses: AffectedProcessComparison[]
  reallocatedShifts: ReallocatedShiftItem[]
  unresolvedMandatoryConflicts: SchedulingConflict[]
  possibleResolutions: string[]
}

function buildBrandComparison(
  brands: readonly EngineBrand[],
  beforeSummary: readonly BrandCoverageSummary[],
  afterSummary: readonly BrandCoverageSummary[],
): BrandComparisonRow[] {
  const beforeMap = new Map(beforeSummary.map((b) => [b.brandId, b]))
  const afterMap = new Map(afterSummary.map((b) => [b.brandId, b]))

  return brands
    .filter((b) => b.status === 'active')
    .map((brand) => {
      const b = beforeMap.get(brand.id)
      const a = afterMap.get(brand.id)
      return {
        brandId: brand.id,
        brandName: brand.name,
        resourceMode: brand.resourceMode,
        beforeRequired: b?.totalRequiredStaffShifts ?? 0,
        beforeAssigned: b?.totalAssignedStaffShifts ?? 0,
        beforeCoveragePercent: b?.coveragePercent ?? 100,
        afterRequired: a?.totalRequiredStaffShifts ?? 0,
        afterAssigned: a?.totalAssignedStaffShifts ?? 0,
        afterCoveragePercent: a?.coveragePercent ?? 100,
        deltaGapShifts: (a?.totalGapShifts ?? 0) - (b?.totalGapShifts ?? 0),
      }
    })
}

function findValidAlternateCandidates(
  input: EngineInput,
  unavailableEmployeeId: string,
  process: EngineProcess,
  date: ISODateString,
  shiftWindow: { startTime: string; endTime: string } | null,
  afterEntries: readonly EngineRosterEntry[],
): AffectedProcessComparison['validAlternateEmployees'] {
  const empMap = new Map(input.employees.map((e) => [e.id, e]))
  const candidates: AffectedProcessComparison['validAlternateEmployees'] = []

  for (const asg of input.assignments) {
    if (
      asg.employeeId === unavailableEmployeeId ||
      asg.brandId !== process.brandId ||
      asg.processId !== process.id ||
      !isAssignmentActiveOnDate(asg, date)
    ) {
      continue
    }

    const emp = empMap.get(asg.employeeId)
    if (!emp || emp.status !== 'active') continue

    const avail = evaluateEmployeeDateAvailability(
      emp.id,
      date,
      input.availabilityRules,
      input.leaves,
    )
    if (avail.isMandatoryBlock) continue

    const alreadyWorkingThisProcess = afterEntries.some(
      (entry) =>
        entry.rosterStatus === 'WORKING' &&
        entry.employeeId === emp.id &&
        entry.date === date &&
        entry.processId === process.id,
    )
    if (alreadyWorkingThisProcess) continue

    const hasOverlap =
      shiftWindow !== null &&
      afterEntries.some(
        (entry) =>
          entry.rosterStatus === 'WORKING' &&
          entry.employeeId === emp.id &&
          entry.date === date &&
          entry.shiftWindow !== null &&
          doTimeWindowsOverlap(entry.shiftWindow, shiftWindow),
      )
    if (hasOverlap) continue

    candidates.push({
      employeeId: emp.id,
      employeeCode: emp.employeeCode,
      fullName: emp.fullName,
      isPrimary: asg.isPrimary,
    })
  }

  return candidates.sort((a, b) => a.employeeCode.localeCompare(b.employeeCode))
}

/**
 * Simulate making an employee unavailable on specific date(s) without modifying
 * the saved or published roster. Evaluates impact, recalculates coverage, and
 * recommends only assignment-valid alternatives.
 */
export function simulateRosterChange(
  baseInput: EngineInput,
  request: RosterSimulationRequest,
  precomputedBeforeRoster?: GenerationResult,
): SimulationReport {
  const targetEmployee = baseInput.employees.find(
    (e) => e.id === request.employeeId,
  )
  if (!targetEmployee) {
    throw new Error(`Employee ${request.employeeId} not found in roster input.`)
  }

  const unavailableDates = [...new Set(request.unavailableDates)].sort()
  const reason =
    request.reason?.trim() || 'Simulated unplanned unavailability'

  // 1. Original roster (never mutated)
  const beforeRoster =
    precomputedBeforeRoster ?? generateMonthlyRoster(baseInput)

  // 2. Cloned input with simulated UNAVAILABLE rules for target employee
  const simulatedRules: AvailabilityRuleSpec[] = [
    ...baseInput.availabilityRules,
    ...unavailableDates.map((date) => ({
      id: `sim-unavail-${targetEmployee.id}-${date}`,
      employeeId: targetEmployee.id,
      dayOfWeek: null,
      specificDate: date,
      availabilityType: 'UNAVAILABLE' as const,
      isMandatory: true,
      preferredStart: null,
      preferredEnd: null,
      effectiveFrom: date,
      effectiveTo: null,
      notes: reason,
    })),
  ]

  const simulatedInput: EngineInput = {
    ...baseInput,
    rosterId: `${baseInput.rosterId}-sim`,
    availabilityRules: simulatedRules,
  }

  // 3. Recalculate roster & staffing coverage under simulated unavailability
  const afterRoster = generateMonthlyRoster(simulatedInput)

  const brandMap = new Map(baseInput.brands.map((b) => [b.id, b]))
  const processMap = new Map(baseInput.processes.map((p) => [p.id, p]))
  const empMap = new Map(baseInput.employees.map((e) => [e.id, e]))

  // 4. Identify processes affected on the simulated unavailable dates
  const affectedProcesses: AffectedProcessComparison[] = []
  const reallocatedShifts: ReallocatedShiftItem[] = []
  const possibleResolutions = new Set<string>()

  const dateSet = new Set(unavailableDates)

  // Processes where targetEmployee was originally scheduled OR holds an active assignment
  const affectedProcessIdsByDate = new Map<string, Set<string>>()
  for (const date of unavailableDates) {
    const set = new Set<string>()
    for (const entry of beforeRoster.entries) {
      if (
        entry.date === date &&
        entry.employeeId === targetEmployee.id &&
        entry.rosterStatus === 'WORKING' &&
        entry.processId
      ) {
        set.add(entry.processId)
      }
    }
    for (const asg of baseInput.assignments) {
      if (
        asg.employeeId === targetEmployee.id &&
        isAssignmentActiveOnDate(asg, date)
      ) {
        set.add(asg.processId)
      }
    }
    affectedProcessIdsByDate.set(date, set)
  }

  for (const date of unavailableDates) {
    const procIds = Array.from(affectedProcessIdsByDate.get(date) ?? []).sort()

    for (const processId of procIds) {
      const proc = processMap.get(processId)
      if (!proc || proc.status !== 'active') continue
      const brand = brandMap.get(proc.brandId)
      if (!brand || brand.status !== 'active') continue

      const opEval = evaluateProcessOperatingDay(
        {
          processId: proc.id,
          brandId: proc.brandId,
          operatingCalendarMode: proc.operatingCalendarMode,
          holidayCalendar: proc.holidayCalendar,
        },
        baseInput.processRules,
        baseInput.holidays,
        date,
      )
      if (!opEval.isOperating) continue

      const beforeWorking = beforeRoster.entries.filter(
        (e) =>
          e.date === date &&
          e.processId === proc.id &&
          e.rosterStatus === 'WORKING',
      )
      const afterWorking = afterRoster.entries.filter(
        (e) =>
          e.date === date &&
          e.processId === proc.id &&
          e.rosterStatus === 'WORKING',
      )

      const gapCount = Math.max(0, opEval.minimumStaffing - afterWorking.length)

      // Check if another employee picked up the shift cleanly
      const beforeEmpIds = new Set(beforeWorking.map((e) => e.employeeId))
      for (const entry of afterWorking) {
        if (!beforeEmpIds.has(entry.employeeId)) {
          reallocatedShifts.push({
            date,
            brandName: brand.name,
            processName: proc.name,
            previousEmployeeName: targetEmployee.fullName,
            replacementEmployeeName:
              empMap.get(entry.employeeId)?.fullName ?? entry.employeeId,
          })
        }
      }

      // Check whether any OTHER validly assigned alternate resource exists
      const validAlternates = findValidAlternateCandidates(
        simulatedInput,
        targetEmployee.id,
        proc,
        date,
        opEval.shiftWindow,
        afterRoster.entries,
      )

      // Also check if ANY other employee is assigned to this process at all (even if busy)
      const anyOtherAssigned = baseInput.assignments.some(
        (a) =>
          a.employeeId !== targetEmployee.id &&
          a.brandId === brand.id &&
          a.processId === proc.id &&
          isAssignmentActiveOnDate(a, date),
      )

      const status: AffectedProcessComparison['status'] =
        gapCount > 0
          ? 'UNSOLVABLE_GAP'
          : reallocatedShifts.some(
                (r) => r.date === date && r.processName === proc.name,
              )
            ? 'REALLOCATED'
            : 'COVERED'

      if (gapCount > 0) {
        if (validAlternates.length > 0) {
          possibleResolutions.add(
            `Assign ${validAlternates.map((v) => v.fullName).join(' or ')} (valid assignment on ${brand.name} · ${proc.name}) to cover ${date}.`,
          )
        } else if (!anyOtherAssigned) {
          possibleResolutions.add(
            `No alternate assigned resource exists for ${brand.name} · ${proc.name} on ${date}. Add a cross-trained assignment in Assignments (unassigned employees cannot be scheduled without an active assignment).`,
          )
        } else {
          possibleResolutions.add(
            `All other assigned staff for ${brand.name} · ${proc.name} on ${date} are unavailable or holding overlapping shifts; adjust weekly offs or shift windows.`,
          )
        }
      } else if (
        reallocatedShifts.some(
          (r) => r.date === date && r.processName === proc.name,
        )
      ) {
        const replNames = reallocatedShifts
          .filter((r) => r.date === date && r.processName === proc.name)
          .map((r) => r.replacementEmployeeName)
          .join(', ')
        possibleResolutions.add(
          `Coverage maintained automatically for ${brand.name} · ${proc.name} on ${date} by reallocating ${replNames} (valid existing assignment).`,
        )
      }

      affectedProcesses.push({
        processId: proc.id,
        brandId: brand.id,
        brandName: brand.name,
        processName: proc.name,
        date,
        requiredStaffing: opEval.minimumStaffing,
        beforeAssigned: beforeWorking.length,
        afterAssigned: afterWorking.length,
        gapCount,
        hasAlternateAssignedResource: anyOtherAssigned,
        validAlternateEmployees: validAlternates,
        excludedUnassignedNote:
          'Employees without an active assignment to this brand/process are strictly excluded.',
        status,
      })
    }
  }

  const affectedBrands = buildBrandComparison(
    baseInput.brands,
    beforeRoster.coverage.byBrand,
    afterRoster.coverage.byBrand,
  )

  const unresolvedMandatoryConflicts = afterRoster.validation.blockingConflicts.filter(
    (c) => dateSet.has(c.date) || c.severity === 'error',
  )

  return {
    unavailableEmployee: targetEmployee,
    unavailableDates,
    reason,
    publishedRosterUntouched: true,
    beforeStatus: beforeRoster.status,
    afterStatus: afterRoster.status,
    canMaintainCoverage:
      afterRoster.isValid && unresolvedMandatoryConflicts.length === 0,
    beforeRoster,
    afterRoster,
    affectedBrands,
    affectedProcesses,
    reallocatedShifts,
    unresolvedMandatoryConflicts,
    possibleResolutions: Array.from(possibleResolutions),
  }
}

/**
 * Built-in SCENARIO A — SINGLE RESOURCE BRAND
 * One dedicated employee managing all processes of Solis Nutrition becomes unavailable
 * on a required operating day (2026-12-15). Another employee exists in the org for a
 * different brand, proving unassigned employees are never silently recommended.
 */
export function buildScenarioASingleResource(): {
  input: EngineInput
  request: RosterSimulationRequest
} {
  const input: EngineInput = {
    rosterId: 'sim-scenario-a',
    year: 2026,
    month: 12,
    employees: [
      {
        id: 'emp-a1',
        employeeCode: 'DS-201',
        fullName: 'Ananya Rao',
        podId: 'pod-1',
        status: 'active',
      },
      {
        id: 'emp-other',
        employeeCode: 'DS-299',
        fullName: 'Marcus Chen',
        podId: 'pod-2',
        status: 'active',
      },
    ],
    brands: [
      {
        id: 'brand-solis',
        name: 'Solis Nutrition',
        podId: 'pod-1',
        resourceMode: 'single_resource',
        status: 'active',
      },
      {
        id: 'brand-kinetix',
        name: 'Kinetix Gear',
        podId: 'pod-2',
        resourceMode: 'single_resource',
        status: 'active',
      },
    ],
    processes: [
      {
        id: 'proc-solis-cs',
        brandId: 'brand-solis',
        name: 'Solis Customer Support (CS)',
        processType: 'CS',
        operatingCalendarMode: 'OPERATE_365',
        holidayCalendar: 'GLOBAL',
        status: 'active',
      },
      {
        id: 'proc-solis-ret',
        brandId: 'brand-solis',
        name: 'Solis Retention Desk',
        processType: 'RETENTION',
        operatingCalendarMode: 'OPERATE_365',
        holidayCalendar: 'GLOBAL',
        status: 'active',
      },
    ],
    processRules: [
      {
        id: 'ra-1',
        processId: 'proc-solis-cs',
        dayOfWeek: null,
        specificDate: '2026-12-15',
        isOperating: true,
        minimumStaffing: 1,
        shiftStart: '09:00:00',
        shiftEnd: '13:00:00',
        effectiveFrom: '2026-12-15',
        effectiveTo: null,
      },
      {
        id: 'ra-2',
        processId: 'proc-solis-ret',
        dayOfWeek: null,
        specificDate: '2026-12-15',
        isOperating: true,
        minimumStaffing: 1,
        shiftStart: '14:00:00',
        shiftEnd: '18:00:00',
        effectiveFrom: '2026-12-15',
        effectiveTo: null,
      },
    ],
    assignments: [
      {
        id: 'asg-a1',
        employeeId: 'emp-a1',
        brandId: 'brand-solis',
        processId: 'proc-solis-cs',
        isPrimary: true,
        allocationWeight: 0.5,
        effectiveFrom: '2026-01-01',
        effectiveTo: null,
        status: 'active',
      },
      {
        id: 'asg-a2',
        employeeId: 'emp-a1',
        brandId: 'brand-solis',
        processId: 'proc-solis-ret',
        isPrimary: true,
        allocationWeight: 0.5,
        effectiveFrom: '2026-01-01',
        effectiveTo: null,
        status: 'active',
      },
    ],
    availabilityRules: [],
    leaves: [],
    holidays: [],
  }

  return {
    input,
    request: {
      employeeId: 'emp-a1',
      unavailableDates: ['2026-12-15'],
      reason: 'Dedicated Solis resource sick leave on 2026-12-15',
    },
  }
}

/**
 * Built-in SCENARIO B — MULTI RESOURCE BRAND
 * Velora Skincare has 3 employees across different processes, with a shared CS process.
 * When Rohan Mehta becomes unavailable on 2026-12-15, the remaining two employees
 * (Elena Vance & Priya Nair) maintain 100% required process coverage via valid assignments.
 */
export function buildScenarioBMultiResource(): {
  input: EngineInput
  request: RosterSimulationRequest
} {
  const input: EngineInput = {
    rosterId: 'sim-scenario-b',
    year: 2026,
    month: 12,
    employees: [
      {
        id: 'emp-b1',
        employeeCode: 'DS-301',
        fullName: 'Rohan Mehta',
        podId: 'pod-1',
        status: 'active',
      },
      {
        id: 'emp-b2',
        employeeCode: 'DS-302',
        fullName: 'Elena Vance',
        podId: 'pod-1',
        status: 'active',
      },
      {
        id: 'emp-b3',
        employeeCode: 'DS-303',
        fullName: 'Priya Nair',
        podId: 'pod-1',
        status: 'active',
      },
    ],
    brands: [
      {
        id: 'brand-velora',
        name: 'Velora Skincare',
        podId: 'pod-1',
        resourceMode: 'multi_resource',
        status: 'active',
      },
    ],
    processes: [
      {
        id: 'proc-velora-cs',
        brandId: 'brand-velora',
        name: 'Order Support (CS)',
        processType: 'CS',
        operatingCalendarMode: 'OPERATE_365',
        holidayCalendar: 'GLOBAL',
        status: 'active',
      },
      {
        id: 'proc-velora-ndr',
        brandId: 'brand-velora',
        name: 'NDR Recovery (NDR)',
        processType: 'NDR',
        operatingCalendarMode: 'OPERATE_365',
        holidayCalendar: 'GLOBAL',
        status: 'active',
      },
      {
        id: 'proc-velora-acc',
        brandId: 'brand-velora',
        name: 'Claims & Returns (ACC)',
        processType: 'ACC',
        operatingCalendarMode: 'OPERATE_365',
        holidayCalendar: 'GLOBAL',
        status: 'active',
      },
    ],
    processRules: [
      {
        id: 'rb-1',
        processId: 'proc-velora-cs',
        dayOfWeek: null,
        specificDate: '2026-12-15',
        isOperating: true,
        minimumStaffing: 1,
        shiftStart: '09:00:00',
        shiftEnd: '13:00:00',
        effectiveFrom: '2026-12-15',
        effectiveTo: null,
      },
      {
        id: 'rb-2',
        processId: 'proc-velora-ndr',
        dayOfWeek: null,
        specificDate: '2026-12-15',
        isOperating: true,
        minimumStaffing: 1,
        shiftStart: '09:00:00',
        shiftEnd: '13:00:00',
        effectiveFrom: '2026-12-15',
        effectiveTo: null,
      },
      {
        id: 'rb-3',
        processId: 'proc-velora-acc',
        dayOfWeek: null,
        specificDate: '2026-12-15',
        isOperating: true,
        minimumStaffing: 1,
        shiftStart: '14:00:00',
        shiftEnd: '18:00:00',
        effectiveFrom: '2026-12-15',
        effectiveTo: null,
      },
    ],
    assignments: [
      // Shared process: Order Support (CS) has both Rohan (primary) and Elena (cross-trained)
      {
        id: 'asg-b1',
        employeeId: 'emp-b1',
        brandId: 'brand-velora',
        processId: 'proc-velora-cs',
        isPrimary: true,
        allocationWeight: 1,
        effectiveFrom: '2026-01-01',
        effectiveTo: null,
        status: 'active',
      },
      {
        id: 'asg-b2',
        employeeId: 'emp-b2',
        brandId: 'brand-velora',
        processId: 'proc-velora-cs',
        isPrimary: false,
        allocationWeight: 0.5,
        effectiveFrom: '2026-01-01',
        effectiveTo: null,
        status: 'active',
      },
      // NDR Recovery (NDR) has Elena (primary) and Priya (cross-trained)
      {
        id: 'asg-b3',
        employeeId: 'emp-b2',
        brandId: 'brand-velora',
        processId: 'proc-velora-ndr',
        isPrimary: true,
        allocationWeight: 1,
        effectiveFrom: '2026-01-01',
        effectiveTo: null,
        status: 'active',
      },
      {
        id: 'asg-b4',
        employeeId: 'emp-b3',
        brandId: 'brand-velora',
        processId: 'proc-velora-ndr',
        isPrimary: false,
        allocationWeight: 0.5,
        effectiveFrom: '2026-01-01',
        effectiveTo: null,
        status: 'active',
      },
      // Claims & Returns (ACC) afternoon shift covered by Priya
      {
        id: 'asg-b5',
        employeeId: 'emp-b3',
        brandId: 'brand-velora',
        processId: 'proc-velora-acc',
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

  return {
    input,
    request: {
      employeeId: 'emp-b1',
      unavailableDates: ['2026-12-15'],
      reason: 'Rohan Mehta emergency leave on 2026-12-15',
    },
  }
}
