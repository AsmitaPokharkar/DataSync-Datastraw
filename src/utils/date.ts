import { eachDayOfInterval, endOfMonth, format, parseISO, startOfMonth } from 'date-fns'
import type { ISODateString, Weekday } from '../types'

const WEEKDAYS_BY_JS_DAY: readonly Weekday[] = [
  'sunday',
  'monday',
  'tuesday',
  'wednesday',
  'thursday',
  'friday',
  'saturday',
]

/** Format a Date into YYYY-MM-DD. */
export function toISODate(date: Date): ISODateString {
  return format(date, 'yyyy-MM-dd')
}

/** Return all ISO dates for a 1-indexed calendar month (1 = January). */
export function getMonthISODates(year: number, month: number): ISODateString[] {
  const start = startOfMonth(new Date(year, month - 1, 1))
  const end = endOfMonth(start)
  return eachDayOfInterval({ start, end }).map(toISODate)
}

/** Resolve the weekday name for a YYYY-MM-DD date string. */
export function getWeekdayFromISODate(date: ISODateString): Weekday {
  const dayIndex = parseISO(date).getDay()
  return WEEKDAYS_BY_JS_DAY[dayIndex]
}
