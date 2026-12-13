/** ISO calendar date string in YYYY-MM-DD format. */
export type ISODateString = string

/** ISO 8601 timestamp string. */
export type ISOTimestampString = string

/** Unique entity identifier (UUID v4). */
export type UUID = string

export type EntityStatus = 'active' | 'inactive'

export type Weekday =
  | 'monday'
  | 'tuesday'
  | 'wednesday'
  | 'thursday'
  | 'friday'
  | 'saturday'
  | 'sunday'

/** 24-hour time window within a single operating day (HH:mm). */
export interface TimeWindow {
  startTime: string
  endTime: string
}

export interface AuditTimestamps {
  createdAt: ISOTimestampString
  updatedAt: ISOTimestampString
}

export interface ServiceResult<T> {
  data: T | null
  error: string | null
}
