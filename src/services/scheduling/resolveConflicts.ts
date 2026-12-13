import type { ISODateString, TimeWindow } from '../../types'
import { doTimeWindowsOverlap } from './constraints'
import { evaluateEmployeeDateAvailability } from './rules'
import type {
  EngineAssignment,
  EngineBrand,
  EngineEmployee,
  EngineProcess,
  EngineRosterEntry,
  SchedulingConflict,
} from './schedulingTypes'
import { isAssignmentActiveOnDate } from './validateRoster'

export interface DemandSlot {
  date: ISODateString
  brand: EngineBrand
  process: EngineProcess
  requiredCount: number
  shiftWindow: TimeWindow
  operatingReason: string
}

export interface ConflictResolutionContext {
  slot: DemandSlot
  currentAssignedCount: number
  workingEntries: EngineRosterEntry[]
  employees: readonly EngineEmployee[]
  assignments: readonly EngineAssignment[]
  availabilityByEmpDate: Map<
    string,
    ReturnType<typeof evaluateEmployeeDateAvailability>
  >
  slotByProcessDate: Map<string, DemandSlot>
  assignedCountByProcessDate: Map<string, number>
}

function canEmployeeWorkSlot(
  employee: EngineEmployee,
  slot: DemandSlot,
  workingEntries: readonly EngineRosterEntry[],
  assignments: readonly EngineAssignment[],
  availabilityByEmpDate: ConflictResolutionContext['availabilityByEmpDate'],
  ignoreEntryId?: string,
): boolean {
  if (employee.status !== 'active') return false

  const hasAsg = assignments.some(
    (a) =>
      a.employeeId === employee.id &&
      a.brandId === slot.brand.id &&
      a.processId === slot.process.id &&
      isAssignmentActiveOnDate(a, slot.date),
  )
  if (!hasAsg) return false

  const avail = availabilityByEmpDate.get(`${employee.id}::${slot.date}`)
  if (avail?.isMandatoryBlock) return false

  const hasOverlap = workingEntries.some(
    (entry) =>
      entry.id !== ignoreEntryId &&
      entry.rosterStatus === 'WORKING' &&
      entry.employeeId === employee.id &&
      entry.date === slot.date &&
      entry.shiftWindow !== null &&
      doTimeWindowsOverlap(entry.shiftWindow, slot.shiftWindow),
  )

  return !hasOverlap
}

/**
 * Attempt deterministic 1-hop swaps to fill an understaffed process slot without
 * violating any mandatory constraint or creating a new gap elsewhere.
 */
export function attemptSwapRepairForSlot(
  ctx: ConflictResolutionContext,
): number {
  let filled = 0
  const { slot } = ctx
  let needed = slot.requiredCount - ctx.currentAssignedCount
  if (needed <= 0) return 0

  const employeeMap = new Map(ctx.employees.map((e) => [e.id, e]))

  // Candidates who ARE assigned to `slot.process` on `slot.date`, not blocked by leave/off,
  // and only blocked because they are already holding an overlapping shift on ANOTHER process.
  const overlappingEntries = ctx.workingEntries.filter((entry) => {
    if (
      entry.rosterStatus !== 'WORKING' ||
      entry.date !== slot.date ||
      entry.processId === slot.process.id ||
      !entry.shiftWindow ||
      !doTimeWindowsOverlap(entry.shiftWindow, slot.shiftWindow)
    ) {
      return false
    }

    const emp = employeeMap.get(entry.employeeId)
    if (!emp) return false

    return canEmployeeWorkSlot(
      emp,
      slot,
      ctx.workingEntries,
      ctx.assignments,
      ctx.availabilityByEmpDate,
      entry.id,
    )
  })

  for (const donorEntry of overlappingEntries) {
    if (needed <= 0) break
    if (!donorEntry.processId) continue

    const donorSlot = ctx.slotByProcessDate.get(
      `${donorEntry.processId}::${slot.date}`,
    )
    if (!donorSlot) continue

    const donorCurrentCount =
      ctx.assignedCountByProcessDate.get(
        `${donorEntry.processId}::${slot.date}`,
      ) ?? 0

    // Case A: donor process has surplus staff (> requiredCount), so we can safely move donorEntry
    if (donorCurrentCount > donorSlot.requiredCount) {
      donorEntry.brandId = slot.brand.id
      donorEntry.processId = slot.process.id
      donorEntry.shiftWindow = slot.shiftWindow
      donorEntry.explanation = `Reallocated from ${donorSlot.process.name} surplus to satisfy ${slot.process.name} minimum staffing.`

      ctx.assignedCountByProcessDate.set(
        `${donorSlot.process.id}::${slot.date}`,
        donorCurrentCount - 1,
      )
      const targetCount =
        ctx.assignedCountByProcessDate.get(`${slot.process.id}::${slot.date}`) ??
        0
      ctx.assignedCountByProcessDate.set(
        `${slot.process.id}::${slot.date}`,
        targetCount + 1,
      )

      filled += 1
      needed -= 1
      continue
    }

    // Case B: find a free replacement employee for donorSlot so donorEntry's employee can move to `slot`
    const replacement = ctx.employees.find(
      (emp) =>
        emp.id !== donorEntry.employeeId &&
        canEmployeeWorkSlot(
          emp,
          donorSlot,
          ctx.workingEntries,
          ctx.assignments,
          ctx.availabilityByEmpDate,
        ),
    )

    if (replacement) {
      const movedEmployeeId = donorEntry.employeeId
      donorEntry.employeeId = replacement.id
      donorEntry.explanation = `Swap repair: ${replacement.fullName} covers ${donorSlot.process.name} so ${employeeMap.get(movedEmployeeId)?.fullName ?? movedEmployeeId} can staff ${slot.process.name}.`

      ctx.workingEntries.push({
        id: `gen-${slot.date}-${slot.process.id}-${movedEmployeeId}`,
        rosterId: donorEntry.rosterId,
        date: slot.date,
        employeeId: movedEmployeeId,
        brandId: slot.brand.id,
        processId: slot.process.id,
        rosterStatus: 'WORKING',
        shiftWindow: slot.shiftWindow,
        source: 'generated',
        explanation: `Assigned via swap repair to meet ${slot.process.name} minimum staffing.`,
      })

      const targetCount =
        ctx.assignedCountByProcessDate.get(`${slot.process.id}::${slot.date}`) ??
        0
      ctx.assignedCountByProcessDate.set(
        `${slot.process.id}::${slot.date}`,
        targetCount + 1,
      )

      filled += 1
      needed -= 1
    }
  }

  return filled
}

/**
 * Produce a clear root-cause explanation when a process's minimum staffing cannot
 * be satisfied on a given date.
 */
export function explainUnsolvableSlot(
  slot: DemandSlot,
  assignedCount: number,
  employees: readonly EngineEmployee[],
  assignments: readonly EngineAssignment[],
  workingEntries: readonly EngineRosterEntry[],
  availabilityByEmpDate: ConflictResolutionContext['availabilityByEmpDate'],
): SchedulingConflict {
  const activeAssigned = assignments.filter(
    (a) =>
      a.brandId === slot.brand.id &&
      a.processId === slot.process.id &&
      isAssignmentActiveOnDate(a, slot.date),
  )

  const employeeMap = new Map(employees.map((e) => [e.id, e]))
  let inactiveCount = 0
  let onLeaveCount = 0
  let weeklyOffCount = 0
  let unavailableCount = 0
  let busyOverlapCount = 0

  for (const asg of activeAssigned) {
    const emp = employeeMap.get(asg.employeeId)
    if (!emp || emp.status !== 'active') {
      inactiveCount += 1
      continue
    }

    const avail = availabilityByEmpDate.get(`${emp.id}::${slot.date}`)
    if (avail?.isMandatoryBlock) {
      if (avail.status === 'LEAVE' || avail.status === 'COMP_OFF') {
        onLeaveCount += 1
      } else if (avail.status === 'WEEKLY_OFF') {
        weeklyOffCount += 1
      } else {
        unavailableCount += 1
      }
      continue
    }

    const alreadyOnThisSlot = workingEntries.some(
      (e) =>
        e.rosterStatus === 'WORKING' &&
        e.employeeId === emp.id &&
        e.date === slot.date &&
        e.processId === slot.process.id,
    )
    if (alreadyOnThisSlot) continue

    const overlapsOther = workingEntries.some(
      (e) =>
        e.rosterStatus === 'WORKING' &&
        e.employeeId === emp.id &&
        e.date === slot.date &&
        e.shiftWindow !== null &&
        doTimeWindowsOverlap(e.shiftWindow, slot.shiftWindow),
    )
    if (overlapsOther) {
      busyOverlapCount += 1
    }
  }

  const reasons: string[] = []
  if (activeAssigned.length < slot.requiredCount) {
    reasons.push(
      `only ${activeAssigned.length} employee(s) have active assignments for this process (requires ${slot.requiredCount})`,
    )
  }
  if (onLeaveCount > 0) reasons.push(`${onLeaveCount} on approved leave/comp-off`)
  if (weeklyOffCount > 0) reasons.push(`${weeklyOffCount} on mandatory weekly off`)
  if (unavailableCount > 0) reasons.push(`${unavailableCount} marked unavailable`)
  if (busyOverlapCount > 0) {
    reasons.push(`${busyOverlapCount} assigned to overlapping shifts on other processes`)
  }
  if (inactiveCount > 0) reasons.push(`${inactiveCount} inactive`)

  const explanation =
    reasons.length > 0
      ? `Cannot meet minimum staffing (${assignedCount}/${slot.requiredCount}) for ${slot.brand.name} · ${slot.process.name} on ${slot.date}: ${reasons.join('; ')}.`
      : `Cannot meet minimum staffing (${assignedCount}/${slot.requiredCount}) for ${slot.brand.name} · ${slot.process.name} on ${slot.date}.`

  return {
    id: `unsolvable-${slot.process.id}-${slot.date}`,
    type: 'unsolvable',
    severity: 'error',
    date: slot.date,
    brandId: slot.brand.id,
    processId: slot.process.id,
    message: `Unsolvable staffing gap for ${slot.brand.name} · ${slot.process.name} on ${slot.date} (${assignedCount}/${slot.requiredCount}).`,
    explanation,
  }
}
