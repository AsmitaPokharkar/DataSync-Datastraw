import { z } from 'zod'
import type { LeaveRequestMutationInput } from '../../services/leaveService'

export const leaveFormSchema = z
  .object({
    employeeId: z.string().trim().min(1, 'Please select an employee.'),
    leaveType: z.enum(['ANNUAL', 'SICK', 'CASUAL', 'COMP_OFF', 'UNPAID']),
    startDate: z.string().trim().min(1, 'Start date is required.'),
    endDate: z.string().trim().min(1, 'End date is required.'),
    reason: z.string().trim().max(300, 'Reason cannot exceed 300 characters.'),
  })
  .refine((data) => data.endDate >= data.startDate, {
    message: 'End date cannot be earlier than start date.',
    path: ['endDate'],
  })

export type LeaveFormValues = z.infer<typeof leaveFormSchema>

export function toLeaveMutationInput(
  values: LeaveFormValues,
): LeaveRequestMutationInput {
  return {
    employeeId: values.employeeId.trim(),
    leaveType: values.leaveType,
    startDate: values.startDate.trim(),
    endDate: values.endDate.trim(),
    reason: values.reason.trim() === '' ? null : values.reason.trim(),
  }
}
