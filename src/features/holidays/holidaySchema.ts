import { z } from 'zod'
import type { PublicHolidayMutationInput } from '../../services/holidayService'

export const CALENDAR_OPTIONS = ['GLOBAL', 'INDIA', 'US', 'UK'] as const

export const holidayFormSchema = z.object({
  name: z
    .string()
    .trim()
    .min(2, 'Holiday name must be at least 2 characters.')
    .max(100, 'Holiday name cannot exceed 100 characters.'),
  holidayDate: z.string().trim().min(1, 'Holiday date is required.'),
  calendarName: z
    .string()
    .trim()
    .min(2, 'Calendar code is required.')
    .max(40, 'Calendar code cannot exceed 40 characters.'),
  brandId: z.string().trim(),
  isMandatoryOff: z.boolean(),
  notes: z.string().trim().max(300, 'Notes cannot exceed 300 characters.'),
})

export type HolidayFormValues = z.infer<typeof holidayFormSchema>

export function toHolidayMutationInput(
  values: HolidayFormValues,
): PublicHolidayMutationInput {
  return {
    name: values.name.trim(),
    holidayDate: values.holidayDate.trim(),
    calendarName: values.calendarName.trim().toUpperCase(),
    brandId: values.brandId.trim() === '' ? null : values.brandId.trim(),
    isMandatoryOff: values.isMandatoryOff,
    notes: values.notes.trim() === '' ? null : values.notes.trim(),
  }
}
