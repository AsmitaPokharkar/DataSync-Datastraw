import type {
  AuditTimestamps,
  ISODateString,
  TimeWindow,
  UUID,
} from './common'

export type RosterStatus = 'draft' | 'validated' | 'published' | 'archived'

export type RosterEntrySource = 'generated' | 'manual'

/** Mandatory constraints block publication; preferences produce advisory warnings. */
export type ConstraintSeverity = 'error' | 'warning'

export type ConflictType =
  | 'overlap'
  | 'on_leave'
  | 'weekly_off'
  | 'public_holiday'
  | 'unavailable'
  | 'process_closed'
  | 'coverage_gap'
  | 'preference_violation'

export interface RosterMonth extends AuditTimestamps {
  id: UUID
  year: number
  month: number
  status: RosterStatus
}

export interface RosterEntry {
  id: UUID
  rosterId: UUID
  date: ISODateString
  employeeId: UUID
  brandId: UUID
  processId: UUID
  shiftWindow: TimeWindow
  source: RosterEntrySource
}

export interface RosterConflict {
  id: string
  type: ConflictType
  severity: ConstraintSeverity
  date: ISODateString
  message: string
  employeeId?: UUID
  brandId?: UUID
  processId?: UUID
  entryIds?: UUID[]
}

export interface CoverageGap {
  date: ISODateString
  brandId: UUID
  processId: UUID
  requiredCount: number
  assignedCount: number
}

export interface RosterValidationResult {
  isValid: boolean
  hasBlockingErrors: boolean
  conflicts: RosterConflict[]
  coverageGaps: CoverageGap[]
}
