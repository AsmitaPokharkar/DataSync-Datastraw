import type { AuditTimestamps, ISODateString, UUID } from './common'

export type LeaveType =
  | 'annual'
  | 'sick'
  | 'casual'
  | 'comp_off'
  | 'unpaid'

export type LeaveStatus =
  | 'pending'
  | 'approved'
  | 'rejected'
  | 'cancelled'

export interface LeaveRequest extends AuditTimestamps {
  id: UUID
  employeeId: UUID
  leaveType: LeaveType
  startDate: ISODateString
  endDate: ISODateString
  status: LeaveStatus
  reason?: string
}

export interface PublicHoliday extends AuditTimestamps {
  id: UUID
  name: string
  date: ISODateString
  isMandatoryOff: boolean
  brandIds?: UUID[]
}
