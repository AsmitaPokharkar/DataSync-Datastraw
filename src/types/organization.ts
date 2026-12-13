import type {
  AuditTimestamps,
  EntityStatus,
  TimeWindow,
  UUID,
  Weekday,
} from './common'

export type BrandResourceMode = 'single-resource' | 'multi-resource'

export interface Pod extends AuditTimestamps {
  id: UUID
  name: string
  description?: string
  status: EntityStatus
}

export interface Brand extends AuditTimestamps {
  id: UUID
  podId: UUID | null
  name: string
  resourceMode: BrandResourceMode
  status: EntityStatus
}

export interface OperatingDaySchedule {
  weekday: Weekday
  isOperating: boolean
  window?: TimeWindow
}

export interface Process extends AuditTimestamps {
  id: UUID
  brandId: UUID
  name: string
  minimumStaffing: number
  operatingCalendar: OperatingDaySchedule[]
  status: EntityStatus
}
