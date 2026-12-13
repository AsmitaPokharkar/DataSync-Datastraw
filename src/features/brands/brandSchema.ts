import { z } from 'zod'
import type { BrandMutationInput } from '../../services/brandService'

export const brandFormSchema = z.object({
  name: z
    .string()
    .trim()
    .min(2, 'Brand name must be at least 2 characters.')
    .max(80, 'Brand name cannot exceed 80 characters.'),
  category: z
    .string()
    .trim()
    .max(80, 'Category cannot exceed 80 characters.'),
  podId: z.string().trim(),
  resourceMode: z.enum(['single_resource', 'multi_resource']),
  status: z.enum(['active', 'inactive']),
})

export type BrandFormValues = z.infer<typeof brandFormSchema>

export function toBrandMutationInput(values: BrandFormValues): BrandMutationInput {
  return {
    name: values.name.trim(),
    category: values.category.trim() === '' ? null : values.category.trim(),
    podId: values.podId.trim() === '' ? null : values.podId.trim(),
    resourceMode: values.resourceMode,
    status: values.status,
  }
}
