import { z } from 'zod'
import type { ProcessRuleMutationInput } from '../../services/processRulesService'
import type { ProcessMutationInput } from '../../services/processService'
import type { DbOperatingCalendarMode, DbProcessType } from '../../types'

export const PROCESS_TYPE_OPTIONS: ReadonlyArray<{
  value: DbProcessType
  label: string
  defaultName: string
}> = [
  { value: 'CS', label: 'CS — Customer Support', defaultName: 'Customer Support (CS)' },
  { value: 'ACC', label: 'ACC — Account & Claims', defaultName: 'Accounts & Claims (ACC)' },
  { value: 'NDR', label: 'NDR — Non-Delivery Recovery', defaultName: 'NDR Follow-up (NDR)' },
  { value: 'RETENTION', label: 'Retention — Winback & Subscriptions', defaultName: 'Retention Desk' },
  { value: 'CUSTOM', label: 'Custom Process', defaultName: '' },
]

export const OPERATING_CALENDAR_OPTIONS: ReadonlyArray<{
  value: DbOperatingCalendarMode
  label: string
  shortLabel: string
}> = [
  {
    value: 'OPERATE_365',
    label: '365-Day Operations (Includes Sundays & Public Holidays)',
    shortLabel: '365 Days',
  },
  {
    value: 'EXCEPT_HOLIDAYS',
    label: 'Every Day Except Public Holidays',
    shortLabel: 'Except Holidays',
  },
  {
    value: 'SUNDAYS_AND_HOLIDAYS_OFF',
    label: 'Sundays & Public Holidays Off',
    shortLabel: 'Sun & Holidays Off',
  },
]

export const processFormSchema = z.object({
  brandId: z.string().trim().min(1, 'Please select a brand.'),
  processType: z.enum(['CS', 'ACC', 'NDR', 'RETENTION', 'CUSTOM']),
  operatingCalendarMode: z.enum([
    'OPERATE_365',
    'EXCEPT_HOLIDAYS',
    'SUNDAYS_AND_HOLIDAYS_OFF',
  ]),
  holidayCalendar: z
    .string()
    .trim()
    .min(2, 'Holiday calendar code is required.')
    .max(40, 'Holiday calendar code cannot exceed 40 characters.'),
  name: z
    .string()
    .trim()
    .min(2, 'Process name must be at least 2 characters.')
    .max(80, 'Process name cannot exceed 80 characters.'),
  description: z
    .string()
    .trim()
    .max(300, 'Description cannot exceed 300 characters.'),
  status: z.enum(['active', 'inactive']),
})

export type ProcessFormValues = z.infer<typeof processFormSchema>

export function toProcessMutationInput(
  values: ProcessFormValues,
): ProcessMutationInput {
  return {
    brandId: values.brandId.trim(),
    processType: values.processType,
    operatingCalendarMode: values.operatingCalendarMode,
    holidayCalendar: values.holidayCalendar.trim().toUpperCase(),
    name: values.name.trim(),
    description: values.description.trim() === '' ? null : values.description.trim(),
    status: values.status,
  }
}

export const processRuleFormSchema = z
  .object({
    scope: z.enum(['weekday', 'date']),
    dayOfWeek: z.number().int().min(0).max(6).nullable(),
    specificDate: z.string().trim(),
    isOperating: z.boolean(),
    minimumStaffing: z.number().int().min(0, 'Minimum staffing cannot be negative.'),
    shiftStart: z.string().trim(),
    shiftEnd: z.string().trim(),
    effectiveFrom: z.string().trim().min(1, 'Effective start date is required.'),
    effectiveTo: z.string().trim(),
  })
  .refine((data) => data.scope !== 'date' || data.specificDate !== '', {
    message: 'Select a specific date.',
    path: ['specificDate'],
  })
  .refine((data) => data.scope !== 'weekday' || data.dayOfWeek !== null, {
    message: 'Select a weekday.',
    path: ['dayOfWeek'],
  })
  .refine(
    (data) =>
      !data.isOperating ||
      (data.shiftStart !== '' &&
        data.shiftEnd !== '' &&
        data.shiftStart !== data.shiftEnd),
    {
      message: 'Operating rules require distinct shift start and end times.',
      path: ['shiftEnd'],
    },
  )
  .refine(
    (data) =>
      data.effectiveTo === '' || data.effectiveTo >= data.effectiveFrom,
    {
      message: 'End date cannot be earlier than start date.',
      path: ['effectiveTo'],
    },
  )

export type ProcessRuleFormValues = z.infer<typeof processRuleFormSchema>

export function toProcessRuleMutationInput(
  processId: string,
  values: ProcessRuleFormValues,
): ProcessRuleMutationInput {
  const isDate = values.scope === 'date'
  return {
    processId,
    dayOfWeek: isDate ? null : values.dayOfWeek,
    specificDate: isDate ? values.specificDate.trim() : null,
    isOperating: values.isOperating,
    minimumStaffing: values.isOperating ? values.minimumStaffing : 0,
    shiftStart: values.isOperating ? values.shiftStart.trim() : null,
    shiftEnd: values.isOperating ? values.shiftEnd.trim() : null,
    effectiveFrom: isDate
      ? values.specificDate.trim()
      : values.effectiveFrom.trim(),
    effectiveTo:
      isDate || values.effectiveTo.trim() === ''
        ? null
        : values.effectiveTo.trim(),
  }
}
