import type {
  ConflictType,
  ConstraintSeverity,
  CoverageGap,
  DbBrandResourceMode,
  DbEntityStatus,
  DbOperatingCalendarMode,
  DbProcessType,
  ISODateString,
  RosterEntrySource,
  TimeWindow,
  UUID,
} from '../../types'
import type {
  AvailabilityRuleSpec,
  HolidayRuleSpec,
  LeaveRuleSpec,
  ProcessRuleSpec,
} from './rules'

export type EngineRosterStatus =
  | 'WORKING'
  | 'WEEKLY_OFF'
  | 'LEAVE'
  | 'COMP_OFF'
  | 'PUBLIC_HOLIDAY'
  | 'NOT_REQUIRED'

export type RosterGenerationStatus = 'VALID' | 'INVALID_UNSOLVABLE'

export type SchedulingConflictType =
  | ConflictType
  | 'invalid_assignment'
  | 'incompatible_shift'
  | 'no_available_employee'
  | 'cross_brand_impact'
  | 'public_holiday_coverage'
  | 'unsolvable'

export interface EngineEmployee {
  id: UUID
  employeeCode: string
  fullName: string
  podId: UUID | null
  status: DbEntityStatus
}

export interface EngineBrand {
  id: UUID
  name: string
  podId: UUID | null
  resourceMode: DbBrandResourceMode
  status: DbEntityStatus
}

export interface EngineProcess {
  id: UUID
  brandId: UUID
  name: string
  processType: DbProcessType
  operatingCalendarMode: DbOperatingCalendarMode
  holidayCalendar: string
  status: DbEntityStatus
  defaultShiftWindow?: TimeWindow
}

export interface EngineAssignment {
  id: UUID
  employeeId: UUID
  brandId: UUID
  processId: UUID
  isPrimary: boolean
  allocationWeight: number
  effectiveFrom: ISODateString
  effectiveTo: ISODateString | null
  status: DbEntityStatus
}

export interface EngineInput {
  rosterId: string
  year: number
  month: number
  employees: readonly EngineEmployee[]
  brands: readonly EngineBrand[]
  processes: readonly EngineProcess[]
  processRules: readonly ProcessRuleSpec[]
  assignments: readonly EngineAssignment[]
  availabilityRules: readonly AvailabilityRuleSpec[]
  leaves: readonly LeaveRuleSpec[]
  holidays: readonly HolidayRuleSpec[]
}

export interface EngineRosterEntry {
  id: string
  rosterId: string
  date: ISODateString
  employeeId: UUID
  brandId: UUID | null
  processId: UUID | null
  rosterStatus: EngineRosterStatus
  shiftWindow: TimeWindow | null
  source: RosterEntrySource
  explanation: string
}

export interface SchedulingConflict {
  id: string
  type: SchedulingConflictType
  severity: ConstraintSeverity
  date: ISODateString
  message: string
  explanation: string
  suggestedResolution?: string
  requiredStaffing?: number | null
  availableStaffing?: number | null
  employeeId?: UUID
  brandId?: UUID
  processId?: UUID
  entryIds?: string[]
}

export interface DailyProcessCoverage {
  date: ISODateString
  brandId: UUID
  processId: UUID
  processName: string
  isOperating: boolean
  requiredCount: number
  assignedCount: number
  gapCount: number
  operatingReason: string
}

export interface ProcessCoverageSummary {
  processId: UUID
  brandId: UUID
  processName: string
  operatingDays: number
  totalRequiredStaffShifts: number
  totalAssignedStaffShifts: number
  totalGapShifts: number
  coveragePercent: number
}

export interface BrandCoverageSummary {
  brandId: UUID
  brandName: string
  totalRequiredStaffShifts: number
  totalAssignedStaffShifts: number
  totalGapShifts: number
  coveragePercent: number
}

export interface CoverageReport {
  daily: DailyProcessCoverage[]
  byProcess: ProcessCoverageSummary[]
  byBrand: BrandCoverageSummary[]
  dailyGaps: CoverageGap[]
}

export interface ValidationSummary {
  isValid: boolean
  hasBlockingErrors: boolean
  blockingConflicts: SchedulingConflict[]
  preferenceWarnings: SchedulingConflict[]
  allConflicts: SchedulingConflict[]
}

export interface GenerationDiagnostics {
  totalWorkingShifts: number
  totalWeeklyOffEntries: number
  totalLeaveEntries: number
  totalCompOffEntries: number
  totalHolidayEntries: number
  totalNotRequiredEntries: number
  unsolvableReasons: string[]
  preferenceViolationsCount: number
}

export interface GenerationResult {
  rosterId: string
  year: number
  month: number
  status: RosterGenerationStatus
  isValid: boolean
  dates: ISODateString[]
  entries: EngineRosterEntry[]
  coverage: CoverageReport
  validation: ValidationSummary
  diagnostics: GenerationDiagnostics
}
