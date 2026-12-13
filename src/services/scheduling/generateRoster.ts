import type { TimeWindow } from '../../types'
import { getMonthISODates } from '../../utils/date'
import { calculateCoverage } from './calculateCoverage'
import { doTimeWindowsOverlap } from './constraints'
import {
  attemptSwapRepairForSlot,
  explainUnsolvableSlot,
  type DemandSlot,
} from './resolveConflicts'
import {
  evaluateEmployeeDateAvailability,
  evaluateProcessOperatingDay,
  findApplicableHoliday,
  type EmployeeAvailabilityEvaluation,
} from './rules'
import type {
  EngineAssignment,
  EngineInput,
  EngineRosterEntry,
  EngineRosterStatus,
  GenerationResult,
  SchedulingConflict,
} from './schedulingTypes'
import {
  compareCandidateOrder,
  scoreCandidateForSlot,
  type EmployeeWorkloadState,
} from './scoring'
import { isAssignmentActiveOnDate, validateRoster } from './validateRoster'

const DEFAULT_SHIFT_WINDOW: TimeWindow = {
  startTime: '09:00',
  endTime: '18:00',
}

function getPreviousDateISO(
  dates: readonly string[],
  currentIndex: number,
): string | null {
  return currentIndex > 0 ? dates[currentIndex - 1] : null
}

function computeConsecutiveWorkDays(
  workingDates: ReadonlySet<string>,
  dates: readonly string[],
  targetDate: string,
): number {
  const index = dates.indexOf(targetDate)
  if (index <= 0) return 0
  let streak = 0
  for (let i = index - 1; i >= 0; i--) {
    const prev = getPreviousDateISO(dates, i + 1)
    if (prev && workingDates.has(prev)) {
      streak += 1
    } else {
      break
    }
  }
  return streak
}

/**
 * Deterministic Monthly Roster Generation Engine.
 *
 * Guarantees:
 * - React-independent pure function.
 * - Identical inputs always yield identical outputs.
 * - Mandatory constraints strictly outrank employee preferences.
 * - Never marks an invalid or understaffed roster as valid.
 */
export function generateMonthlyRoster(input: EngineInput): GenerationResult {
  const dates = getMonthISODates(input.year, input.month)

  // Deterministic input normalization
  const employees = [...input.employees].sort((a, b) => {
    const codeCmp = a.employeeCode.localeCompare(b.employeeCode)
    return codeCmp !== 0 ? codeCmp : a.id.localeCompare(b.id)
  })
  const brands = [...input.brands].sort((a, b) => a.id.localeCompare(b.id))
  const brandMap = new Map(brands.map((b) => [b.id, b]))
  const processes = [...input.processes].sort((a, b) => a.id.localeCompare(b.id))
  const assignments = [...input.assignments].sort((a, b) =>
    a.id.localeCompare(b.id),
  )
  const pendingLeaves = input.leaves.filter((l) => l.status === 'pending')

  // 1. Pre-compute employee daily availability evaluations
  const availabilityByEmpDate = new Map<string, EmployeeAvailabilityEvaluation>()
  for (const emp of employees) {
    for (const date of dates) {
      availabilityByEmpDate.set(
        `${emp.id}::${date}`,
        evaluateEmployeeDateAvailability(
          emp.id,
          date,
          input.availabilityRules,
          input.leaves,
        ),
      )
    }
  }

  // 2. Pre-compute operating demand slots for every active process and date
  const demandSlots: DemandSlot[] = []
  const slotByProcessDate = new Map<string, DemandSlot>()

  for (const proc of processes) {
    if (proc.status !== 'active') continue
    const brand = brandMap.get(proc.brandId)
    if (!brand || brand.status !== 'active') continue

    for (const date of dates) {
      const opEval = evaluateProcessOperatingDay(
        {
          processId: proc.id,
          brandId: proc.brandId,
          operatingCalendarMode: proc.operatingCalendarMode,
          holidayCalendar: proc.holidayCalendar,
        },
        input.processRules,
        input.holidays,
        date,
      )

      if (!opEval.isOperating || opEval.minimumStaffing <= 0) continue

      const slot: DemandSlot = {
        date,
        brand,
        process: proc,
        requiredCount: opEval.minimumStaffing,
        shiftWindow:
          opEval.shiftWindow ?? proc.defaultShiftWindow ?? DEFAULT_SHIFT_WINDOW,
        operatingReason: opEval.reason,
      }
      demandSlots.push(slot)
      slotByProcessDate.set(`${proc.id}::${date}`, slot)
    }
  }

  // Compute scarcity (eligible available employees - minimumStaffing) for MRV ordering
  const scarcityMap = new Map<DemandSlot, number>()
  for (const slot of demandSlots) {
    let availableCandidates = 0
    for (const emp of employees) {
      if (emp.status !== 'active') continue
      const hasAsg = assignments.some(
        (a) =>
          a.employeeId === emp.id &&
          a.brandId === slot.brand.id &&
          a.processId === slot.process.id &&
          isAssignmentActiveOnDate(a, slot.date),
      )
      if (!hasAsg) continue
      const avail = availabilityByEmpDate.get(`${emp.id}::${slot.date}`)
      if (!avail?.isMandatoryBlock) {
        availableCandidates += 1
      }
    }
    scarcityMap.set(slot, availableCandidates - slot.requiredCount)
  }

  demandSlots.sort((a, b) => {
    const slackA = scarcityMap.get(a) ?? 0
    const slackB = scarcityMap.get(b) ?? 0
    if (slackA !== slackB) return slackA - slackB
    const dateCmp = a.date.localeCompare(b.date)
    if (dateCmp !== 0) return dateCmp
    return a.process.id.localeCompare(b.process.id)
  })

  // 3. Initialize per-employee workload tracking
  const workloadMap = new Map<string, EmployeeWorkloadState>()
  for (const emp of employees) {
    workloadMap.set(emp.id, {
      employeeId: emp.id,
      workingDates: new Set<string>(),
      workingShiftCount: 0,
      weeklyOffCount: 0,
      consecutiveWorkDays: 0,
      lastWorkedDate: null,
      brandShiftCounts: new Map<string, number>(),
      processShiftCounts: new Map<string, number>(),
    })
  }

  const workingEntries: EngineRosterEntry[] = []
  const assignedCountByProcessDate = new Map<string, number>()

  // 4. Primary deterministic greedy assignment respecting all mandatory Tier 1 rules
  for (const slot of demandSlots) {
    const totalWorkload = Array.from(workloadMap.values()).reduce(
      (sum, w) => sum + w.workingShiftCount,
      0,
    )
    const averageWorkload =
      employees.length > 0 ? totalWorkload / employees.length : 0

    interface ScoredCandidate {
      employeeCode: string
      employeeId: string
      assignment: EngineAssignment
      score: number
      softViolationReason: string | null
    }

    const candidates: ScoredCandidate[] = []

    for (const emp of employees) {
      if (emp.status !== 'active') continue

      const assignment = assignments.find(
        (a) =>
          a.employeeId === emp.id &&
          a.brandId === slot.brand.id &&
          a.processId === slot.process.id &&
          isAssignmentActiveOnDate(a, slot.date),
      )
      if (!assignment) continue

      const avail = availabilityByEmpDate.get(`${emp.id}::${slot.date}`)
      if (!avail || avail.isMandatoryBlock) continue

      const hasOverlap = workingEntries.some(
        (entry) =>
          entry.employeeId === emp.id &&
          entry.date === slot.date &&
          entry.shiftWindow !== null &&
          doTimeWindowsOverlap(entry.shiftWindow, slot.shiftWindow),
      )
      if (hasOverlap) continue

      const workload = workloadMap.get(emp.id)!
      const streak = computeConsecutiveWorkDays(
        workload.workingDates,
        dates,
        slot.date,
      )
      workload.consecutiveWorkDays = streak

      const scoreRes = scoreCandidateForSlot({
        employee: emp,
        assignment,
        date: slot.date,
        slotWindow: slot.shiftWindow,
        availability: avail,
        pendingLeaves,
        workload,
        averageWorkload,
      })

      candidates.push({
        employeeCode: emp.employeeCode,
        employeeId: emp.id,
        assignment,
        score: scoreRes.totalScore,
        softViolationReason: scoreRes.softViolationReason,
      })
    }

    candidates.sort(compareCandidateOrder)

    let assignedCount = 0
    for (const candidate of candidates) {
      if (assignedCount >= slot.requiredCount) break

      workingEntries.push({
        id: `gen-${slot.date}-${slot.process.id}-${candidate.employeeId}`,
        rosterId: input.rosterId,
        date: slot.date,
        employeeId: candidate.employeeId,
        brandId: slot.brand.id,
        processId: slot.process.id,
        rosterStatus: 'WORKING',
        shiftWindow: slot.shiftWindow,
        source: 'generated',
        explanation: candidate.softViolationReason
          ? `Assigned to satisfy ${slot.process.name} staffing (${candidate.softViolationReason})`
          : `Scheduled for ${slot.brand.name} · ${slot.process.name}.`,
      })

      const workload = workloadMap.get(candidate.employeeId)!
      workload.workingDates.add(slot.date)
      workload.workingShiftCount += 1
      workload.lastWorkedDate = slot.date
      workload.brandShiftCounts.set(
        slot.brand.id,
        (workload.brandShiftCounts.get(slot.brand.id) ?? 0) + 1,
      )
      workload.processShiftCounts.set(
        slot.process.id,
        (workload.processShiftCounts.get(slot.process.id) ?? 0) + 1,
      )

      assignedCount += 1
    }

    assignedCountByProcessDate.set(
      `${slot.process.id}::${slot.date}`,
      assignedCount,
    )
  }

  // 5. Conflict repair pass (swap/reallocation) for any remaining unfilled slots
  const unsolvableDiagnostics: SchedulingConflict[] = []
  for (const slot of demandSlots) {
    const key = `${slot.process.id}::${slot.date}`
    let currentCount = assignedCountByProcessDate.get(key) ?? 0

    if (currentCount < slot.requiredCount) {
      const recovered = attemptSwapRepairForSlot({
        slot,
        currentAssignedCount: currentCount,
        workingEntries,
        employees,
        assignments,
        availabilityByEmpDate,
        slotByProcessDate,
        assignedCountByProcessDate,
      })
      currentCount += recovered
    }

    if (currentCount < slot.requiredCount) {
      unsolvableDiagnostics.push(
        explainUnsolvableSlot(
          slot,
          currentCount,
          employees,
          assignments,
          workingEntries,
          availabilityByEmpDate,
        ),
      )
    }
  }

  // 6. Populate explicit non-working day statuses for every active employee & date
  const workingEmpDateKeys = new Set(
    workingEntries.map((entry) => `${entry.employeeId}::${entry.date}`),
  )

  const nonWorkingEntries: EngineRosterEntry[] = []
  const processMap = new Map(processes.map((p) => [p.id, p]))

  for (const emp of employees) {
    if (emp.status !== 'active') continue

    for (const date of dates) {
      if (workingEmpDateKeys.has(`${emp.id}::${date}`)) continue

      const avail = availabilityByEmpDate.get(`${emp.id}::${date}`)!
      let rosterStatus: EngineRosterStatus = 'NOT_REQUIRED'
      let explanation = 'Available, not required to meet minimum staffing.'

      if (avail.status === 'COMP_OFF') {
        rosterStatus = 'COMP_OFF'
        explanation = avail.reason
      } else if (avail.status === 'LEAVE') {
        rosterStatus = 'LEAVE'
        explanation = avail.reason
      } else if (
        avail.status === 'WEEKLY_OFF' ||
        avail.status === 'UNAVAILABLE'
      ) {
        rosterStatus = 'WEEKLY_OFF'
        explanation = avail.reason
      } else {
        // Check if employee's active assigned processes are closed due to a public holiday
        const empAssignments = assignments.filter(
          (a) => a.employeeId === emp.id && isAssignmentActiveOnDate(a, date),
        )
        const holidayMatch = empAssignments
          .map((asg) => {
            const proc = processMap.get(asg.processId)
            if (!proc) return null
            return findApplicableHoliday(
              {
                processId: proc.id,
                brandId: proc.brandId,
                operatingCalendarMode: proc.operatingCalendarMode,
                holidayCalendar: proc.holidayCalendar,
              },
              date,
              input.holidays,
            )
          })
          .find((h) => h !== null)

        if (holidayMatch) {
          rosterStatus = 'PUBLIC_HOLIDAY'
          explanation = `Public holiday: ${holidayMatch.name}.`
        }
      }

      nonWorkingEntries.push({
        id: `status-${date}-${emp.id}`,
        rosterId: input.rosterId,
        date,
        employeeId: emp.id,
        brandId: null,
        processId: null,
        rosterStatus,
        shiftWindow: null,
        source: 'generated',
        explanation,
      })
    }
  }

  // Deterministic entry ordering: date asc, employeeId asc, WORKING before status
  const allEntries = [...workingEntries, ...nonWorkingEntries].sort((a, b) => {
    const dateCmp = a.date.localeCompare(b.date)
    if (dateCmp !== 0) return dateCmp
    const empCmp = a.employeeId.localeCompare(b.employeeId)
    if (empCmp !== 0) return empCmp
    const procA = a.processId ?? ''
    const procB = b.processId ?? ''
    return procA.localeCompare(procB)
  })

  // 7. Coverage, validation, and explicit status determination
  const coverage = calculateCoverage({
    dates,
    brands,
    processes,
    processRules: input.processRules,
    holidays: input.holidays,
    entries: allEntries,
  })

  const validation = validateRoster(
    input,
    dates,
    allEntries,
    coverage,
    unsolvableDiagnostics,
  )

  const status = validation.isValid ? 'VALID' : 'INVALID_UNSOLVABLE'

  return {
    rosterId: input.rosterId,
    year: input.year,
    month: input.month,
    status,
    isValid: validation.isValid,
    dates,
    entries: allEntries,
    coverage,
    validation,
    diagnostics: {
      totalWorkingShifts: workingEntries.length,
      totalWeeklyOffEntries: nonWorkingEntries.filter(
        (e) => e.rosterStatus === 'WEEKLY_OFF',
      ).length,
      totalLeaveEntries: nonWorkingEntries.filter(
        (e) => e.rosterStatus === 'LEAVE',
      ).length,
      totalCompOffEntries: nonWorkingEntries.filter(
        (e) => e.rosterStatus === 'COMP_OFF',
      ).length,
      totalHolidayEntries: nonWorkingEntries.filter(
        (e) => e.rosterStatus === 'PUBLIC_HOLIDAY',
      ).length,
      totalNotRequiredEntries: nonWorkingEntries.filter(
        (e) => e.rosterStatus === 'NOT_REQUIRED',
      ).length,
      unsolvableReasons: validation.blockingConflicts.map((c) => c.explanation),
      preferenceViolationsCount: validation.preferenceWarnings.length,
    },
  }
}
