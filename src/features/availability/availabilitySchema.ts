import { z } from 'zod'
import type { AvailabilityMutationInput } from '../../services/availabilityService'

export const WEEKDAY_LABELS = [
  { value: 0, short: 'Sun', label: 'Sunday' },
  { value: 1, short: 'Mon', label: 'Monday' },
  { value: 2, short: 'Tue', label: 'Tuesday' },
  { value: 3, short: 'Wed', label: 'Wednesday' },
  { value: 4, short: 'Thu', label: 'Thursday' },
  { value: 5, short: 'Fri', label: 'Friday' },
  { value: 6, short: 'Sat', label: 'Saturday' },
] as const

export const WEEKLY_OFF_PATTERNS = [
  { id: 'sun', label: 'Sunday Only', weekdays: [0] },
  { id: 'sat_sun', label: 'Saturday & Sunday', weekdays: [0, 6] },
  { id: 'sun_mon', label: 'Sunday & Monday', weekdays: [0, 1] },
  { id: 'tue_wed', label: 'Tuesday & Wednesday', weekdays: [2, 3] },
  { id: 'thu_fri', label: 'Thursday & Friday', weekdays: [4, 5] },
] as const

export const availabilityFormSchema = z
  .object({
    employeeId: z.string().trim().min(1, 'Please select an employee.'),
    scope: z.enum(['weekday', 'date']),
    dayOfWeek: z.number().int().min(0).max(6).nullable(),
    specificDate: z.string().trim(),
    availabilityType: z.enum([
      'AVAILABLE',
      'WEEKLY_OFF',
      'UNAVAILABLE',
      'PREFERRED',
    ]),
    isMandatory: z.boolean(),
    preferredStart: z.string().trim(),
    preferredEnd: z.string().trim(),
    effectiveFrom: z.string().trim().min(1, 'Effective start date is required.'),
    effectiveTo: z.string().trim(),
    notes: z.string().trim().max(300, 'Notes cannot exceed 300 characters.'),
  })
  .refine(
    (data) => data.scope !== 'date' || data.specificDate !== '',
    {
      message: 'Please select a specific date.',
      path: ['specificDate'],
    },
  )
  .refine(
    (data) => data.scope !== 'weekday' || data.dayOfWeek !== null,
    {
      message: 'Please select a day of the week.',
      path: ['dayOfWeek'],
    },
  )
  .refine(
    (data) =>
      (data.preferredStart === '' && data.preferredEnd === '') ||
      (data.preferredStart !== '' &&
        data.preferredEnd !== '' &&
        data.preferredStart !== data.preferredEnd),
    {
      message: 'Provide both distinct start and end times, or leave both blank.',
      path: ['preferredEnd'],
    },
  )
  .refine(
    (data) =>
      data.effectiveTo === '' || data.effectiveTo >= data.effectiveFrom,
    {
      message: 'Effective end date cannot be earlier than start date.',
      path: ['effectiveTo'],
    },
  )

export type AvailabilityFormValues = z.infer<typeof availabilityFormSchema>

export function toAvailabilityMutationInput(
  values: AvailabilityFormValues,
): AvailabilityMutationInput {
  const isDateScope = values.scope === 'date'
  return {
    employeeId: values.employeeId.trim(),
    dayOfWeek: isDateScope ? null : values.dayOfWeek,
    specificDate: isDateScope ? values.specificDate.trim() : null,
    availabilityType: values.availabilityType,
    isMandatory: values.isMandatory,
    preferredStart:
      values.preferredStart.trim() === '' ? null : values.preferredStart.trim(),
    preferredEnd:
      values.preferredEnd.trim() === '' ? null : values.preferredEnd.trim(),
    effectiveFrom: isDateScope
      ? values.specificDate.trim()
      : values.effectiveFrom.trim(),
    effectiveTo:
      isDateScope || values.effectiveTo.trim() === ''
        ? null
        : values.effectiveTo.trim(),
    notes: values.notes.trim() === '' ? null : values.notes.trim(),
  }
}
