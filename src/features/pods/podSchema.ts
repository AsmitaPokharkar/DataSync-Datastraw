import { z } from 'zod'
import type { PodMutationInput } from '../../services/podService'

export const podFormSchema = z.object({
  name: z
    .string()
    .trim()
    .min(2, 'Pod name must be at least 2 characters.')
    .max(80, 'Pod name cannot exceed 80 characters.'),
  description: z
    .string()
    .trim()
    .max(300, 'Description cannot exceed 300 characters.'),
  leadEmployeeId: z.string().trim(),
  status: z.enum(['active', 'inactive']),
})

export type PodFormValues = z.infer<typeof podFormSchema>

export function toPodMutationInput(values: PodFormValues): PodMutationInput {
  return {
    name: values.name.trim(),
    description: values.description.trim() === '' ? null : values.description.trim(),
    leadEmployeeId:
      values.leadEmployeeId.trim() === '' ? null : values.leadEmployeeId.trim(),
    status: values.status,
  }
}
