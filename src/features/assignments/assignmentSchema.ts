import { z } from 'zod'
import type { AssignmentMutationInput } from '../../services/assignmentService'

export const assignmentFormSchema = z
  .object({
    employeeId: z.string().trim().min(1, 'Please select an employee.'),
    brandId: z.string().trim().min(1, 'Please select a brand.'),
    processId: z.string().trim().min(1, 'Please select a process.'),
    isPrimary: z.boolean(),
    allocationWeight: z
      .number({ error: 'Allocation weight must be a number.' })
      .gt(0, 'Allocation weight must be greater than 0.')
      .lte(1, 'Allocation weight cannot exceed 1.00.'),
    effectiveFrom: z.string().trim().min(1, 'Start date is required.'),
    effectiveTo: z.string().trim(),
    status: z.enum(['active', 'inactive']),
  })
  .refine(
    (data) =>
      data.effectiveTo === '' || data.effectiveTo >= data.effectiveFrom,
    {
      message: 'End date cannot be earlier than start date.',
      path: ['effectiveTo'],
    },
  )

export type AssignmentFormValues = z.infer<typeof assignmentFormSchema>

export function toAssignmentMutationInput(
  values: AssignmentFormValues,
): AssignmentMutationInput {
  return {
    employeeId: values.employeeId.trim(),
    brandId: values.brandId.trim(),
    processId: values.processId.trim(),
    isPrimary: values.isPrimary,
    allocationWeight: Number(values.allocationWeight.toFixed(2)),
    effectiveFrom: values.effectiveFrom.trim(),
    effectiveTo:
      values.effectiveTo.trim() === '' ? null : values.effectiveTo.trim(),
    status: values.status,
  }
}
