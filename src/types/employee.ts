import type {
  AuditTimestamps,
  EntityStatus,
  ISODateString,
  TimeWindow,
  UUID,
  Weekday,
} from './common'

export interface Employee extends AuditTimestamps {
  id: UUID
  employeeCode: string
  fullName: string
  email: string
  phone: string | null
  podId: UUID | null
  roleTitle: string
  status: EntityStatus
}

export interface EmployeeAssignment extends AuditTimestamps {
  id: UUID
  employeeId: UUID
  brandId: UUID
  processId: UUID
  isPrimary: boolean
  effectiveFrom: ISODateString
  effectiveTo: ISODateString | null
}

export interface EmployeeAvailability {
  id: UUID
  employeeId: UUID
  weekday: Weekday
  isAvailable: boolean
  preferredWindow?: TimeWindow
}

export interface WeeklyOffPattern {
  id: UUID
  employeeId: UUID
  weekdays: Weekday[]
  effectiveFrom: ISODateString
  effectiveTo: ISODateString | null
}
