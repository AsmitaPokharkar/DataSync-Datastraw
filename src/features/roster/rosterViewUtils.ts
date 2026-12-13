import { format, parseISO } from 'date-fns'
import type {
  EngineBrand,
  EngineEmployee,
  EngineInput,
  EngineProcess,
  EngineRosterEntry,
  EngineRosterStatus,
  GenerationResult,
  SchedulingConflict,
} from '../../services/scheduling'
import { evaluateEmployeeDateAvailability } from '../../services/scheduling'

export type RosterViewMode =
  | 'company'
  | 'pod'
  | 'brand'
  | 'process'
  | 'employee'

export const ROSTER_STATUS_CODES: Record<EngineRosterStatus, string> = {
  WORKING: 'W',
  WEEKLY_OFF: 'WO',
  LEAVE: 'L',
  COMP_OFF: 'CO',
  PUBLIC_HOLIDAY: 'PH',
  NOT_REQUIRED: 'NA',
}

export const ROSTER_STATUS_LABELS: Record<EngineRosterStatus, string> = {
  WORKING: 'Working',
  WEEKLY_OFF: 'Weekly Off',
  LEAVE: 'Leave',
  COMP_OFF: 'Comp-Off',
  PUBLIC_HOLIDAY: 'Public Holiday',
  NOT_REQUIRED: 'Not Required',
}

export interface RosterFilterState {
  viewMode: RosterViewMode
  podId: string
  brandId: string
  processId: string
  employeeId: string
}

export interface DailyCellSummary {
  code: string
  primaryStatus: EngineRosterStatus
  entries: EngineRosterEntry[]
  isUnavailable: boolean
  hasBlockingConflict: boolean
  hasWarning: boolean
  conflicts: SchedulingConflict[]
}

export function getShortWeekdayHeader(dateIso: string): {
  dayNum: string
  weekdayShort: string
} {
  const parsed = parseISO(dateIso)
  return {
    dayNum: format(parsed, 'dd'),
    weekdayShort: format(parsed, 'EEE'),
  }
}

export function filterEmployeesForRosterView(
  engineInput: EngineInput,
  entries: readonly EngineRosterEntry[],
  filters: RosterFilterState,
): EngineEmployee[] {
  return engineInput.employees.filter((emp) => {
    if (filters.employeeId !== 'all' && emp.id !== filters.employeeId) {
      return false
    }

    if (filters.podId !== 'all' && emp.podId !== filters.podId) {
      return false
    }

    if (filters.brandId !== 'all') {
      const assignedToBrand = engineInput.assignments.some(
        (a) =>
          a.employeeId === emp.id &&
          a.brandId === filters.brandId &&
          a.status === 'active',
      )
      const scheduledOnBrand = entries.some(
        (e) => e.employeeId === emp.id && e.brandId === filters.brandId,
      )
      if (!assignedToBrand && !scheduledOnBrand) return false
    }

    if (filters.processId !== 'all') {
      const assignedToProc = engineInput.assignments.some(
        (a) =>
          a.employeeId === emp.id &&
          a.processId === filters.processId &&
          a.status === 'active',
      )
      const scheduledOnProc = entries.some(
        (e) => e.employeeId === emp.id && e.processId === filters.processId,
      )
      if (!assignedToProc && !scheduledOnProc) return false
    }

    return true
  })
}

export function buildCellSummary(
  employeeId: string,
  date: string,
  cellEntries: readonly EngineRosterEntry[],
  engineInput: EngineInput,
  conflictsByEmpDate: ReadonlyMap<string, SchedulingConflict[]>,
): DailyCellSummary {
  const avail = evaluateEmployeeDateAvailability(
    employeeId,
    date,
    engineInput.availabilityRules,
    engineInput.leaves,
  )
  const isUnavailable = avail.isMandatoryBlock

  const cellConflicts = conflictsByEmpDate.get(`${employeeId}::${date}`) ?? []
  const hasBlockingConflict = cellConflicts.some((c) => c.severity === 'error')
  const hasWarning = cellConflicts.some((c) => c.severity === 'warning')

  const workingEntries = cellEntries.filter((e) => e.rosterStatus === 'WORKING')
  if (workingEntries.length > 0) {
    return {
      code:
        workingEntries.length > 1
          ? `W×${workingEntries.length}`
          : ROSTER_STATUS_CODES.WORKING,
      primaryStatus: 'WORKING',
      entries: [...workingEntries],
      isUnavailable,
      hasBlockingConflict,
      hasWarning,
      conflicts: cellConflicts,
    }
  }

  const first = cellEntries[0]
  if (first) {
    return {
      code: ROSTER_STATUS_CODES[first.rosterStatus],
      primaryStatus: first.rosterStatus,
      entries: [...cellEntries],
      isUnavailable:
        isUnavailable ||
        first.rosterStatus === 'WEEKLY_OFF' ||
        first.rosterStatus === 'LEAVE' ||
        first.rosterStatus === 'COMP_OFF',
      hasBlockingConflict,
      hasWarning,
      conflicts: cellConflicts,
    }
  }

  const fallbackStatus: EngineRosterStatus =
    avail.status === 'COMP_OFF'
      ? 'COMP_OFF'
      : avail.status === 'LEAVE'
        ? 'LEAVE'
        : avail.status === 'WEEKLY_OFF' || avail.status === 'UNAVAILABLE'
          ? 'WEEKLY_OFF'
          : 'NOT_REQUIRED'

  return {
    code: ROSTER_STATUS_CODES[fallbackStatus],
    primaryStatus: fallbackStatus,
    entries: [],
    isUnavailable,
    hasBlockingConflict,
    hasWarning,
    conflicts: cellConflicts,
  }
}

export interface DailyCoverageAggregate {
  date: string
  required: number
  assigned: number
  gap: number
  hasUnresolvedConflict: boolean
}

export function computeDailyCoverageAggregates(
  result: GenerationResult,
  filters: RosterFilterState,
  brands: readonly EngineBrand[],
  processes: readonly EngineProcess[],
): DailyCoverageAggregate[] {
  const matchingProcessIds = new Set(
    processes
      .filter((proc) => {
        if (filters.processId !== 'all' && proc.id !== filters.processId) {
          return false
        }
        if (filters.brandId !== 'all' && proc.brandId !== filters.brandId) {
          return false
        }
        if (filters.podId !== 'all') {
          const brand = brands.find((b) => b.id === proc.brandId)
          if (!brand || brand.podId !== filters.podId) return false
        }
        return true
      })
      .map((p) => p.id),
  )

  return result.dates.map((date) => {
    const rowsForDate = result.coverage.daily.filter(
      (d) => d.date === date && matchingProcessIds.has(d.processId),
    )
    const required = rowsForDate.reduce((sum, r) => sum + r.requiredCount, 0)
    const assigned = rowsForDate.reduce((sum, r) => sum + r.assignedCount, 0)
    const gap = rowsForDate.reduce((sum, r) => sum + r.gapCount, 0)

    const hasUnresolvedConflict =
      gap > 0 ||
      result.validation.blockingConflicts.some(
        (c) =>
          c.date === date &&
          (!c.processId || matchingProcessIds.has(c.processId)),
      )

    return {
      date,
      required,
      assigned,
      gap,
      hasUnresolvedConflict,
    }
  })
}
