import { z } from 'zod'
import type { EmployeeMutationInput } from '../../services/employeeService'

const PHONE_REGEX = /^[+]?[0-9\s()-]{7,20}$/
const CODE_REGEX = /^[A-Za-z0-9_-]+$/

export const employeeFormSchema = z.object({
  employeeCode: z
    .string()
    .trim()
    .min(2, 'Employee code must be at least 2 characters.')
    .max(24, 'Employee code cannot exceed 24 characters.')
    .regex(
      CODE_REGEX,
      'Employee code may only contain letters, numbers, hyphens, and underscores.',
    ),
  fullName: z
    .string()
    .trim()
    .min(2, 'Full name must be at least 2 characters.')
    .max(120, 'Full name cannot exceed 120 characters.'),
  email: z.email('Please enter a valid work email address.'),
  phone: z
    .string()
    .trim()
    .refine(
      (value) => value === '' || PHONE_REGEX.test(value),
      'Enter a valid phone number (7–20 digits, spaces, +, -, or parentheses).',
    ),
  roleTitle: z
    .string()
    .trim()
    .min(2, 'Role title must be at least 2 characters.')
    .max(80, 'Role title cannot exceed 80 characters.'),
  podId: z.string().trim(),
  status: z.enum(['active', 'inactive']),
})

export type EmployeeFormValues = z.infer<typeof employeeFormSchema>

export function toEmployeeMutationInput(
  values: EmployeeFormValues,
): EmployeeMutationInput {
  return {
    employeeCode: values.employeeCode.trim().toUpperCase(),
    fullName: values.fullName.trim(),
    email: values.email.trim().toLowerCase(),
    phone: values.phone.trim() === '' ? null : values.phone.trim(),
    podId: values.podId.trim() === '' ? null : values.podId.trim(),
    roleTitle: values.roleTitle.trim(),
    status: values.status,
  }
}
