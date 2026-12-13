import { useState, type FormEvent } from 'react'
import { Button } from '../../components/ui/Button'
import { Dialog } from '../../components/ui/Dialog'
import {
  FormField,
  SelectInput,
  TextInput,
} from '../../components/ui/FormFields'
import {
  createBrand,
  updateBrand,
  type BrandSummary,
} from '../../services/brandService'
import type { PodOption } from '../../services/employeeService'
import {
  brandFormSchema,
  toBrandMutationInput,
  type BrandFormValues,
} from './brandSchema'

interface BrandFormDialogProps {
  open: boolean
  mode: 'create' | 'edit'
  initialBrand?: BrandSummary | null
  pods: readonly PodOption[]
  onClose: () => void
  onSaved: (brand: BrandSummary, mode: 'create' | 'edit') => void
}

type FieldErrors = Partial<Record<keyof BrandFormValues, string>>

function buildInitialValues(brand?: BrandSummary | null): BrandFormValues {
  if (!brand) {
    return {
      name: '',
      category: '',
      podId: '',
      resourceMode: 'multi_resource',
      status: 'active',
    }
  }

  return {
    name: brand.name,
    category: brand.category ?? '',
    podId: brand.podId ?? '',
    resourceMode: brand.resourceMode,
    status: brand.status,
  }
}

function BrandFormBody({
  mode,
  initialBrand,
  pods,
  onClose,
  onSaved,
}: Omit<BrandFormDialogProps, 'open'>) {
  const [values, setValues] = useState<BrandFormValues>(() =>
    buildInitialValues(initialBrand),
  )
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({})
  const [serverError, setServerError] = useState<string | null>(null)
  const [submitting, setSubmitting] = useState(false)

  function updateField<K extends keyof BrandFormValues>(
    field: K,
    value: BrandFormValues[K],
  ) {
    setValues((prev) => ({ ...prev, [field]: value }))
    setFieldErrors((prev) => {
      if (!prev[field]) return prev
      const next = { ...prev }
      delete next[field]
      return next
    })
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setServerError(null)

    const parsed = brandFormSchema.safeParse(values)
    if (!parsed.success) {
      const errors: FieldErrors = {}
      for (const issue of parsed.error.issues) {
        const key = issue.path[0] as keyof BrandFormValues | undefined
        if (key && !errors[key]) {
          errors[key] = issue.message
        }
      }
      setFieldErrors(errors)
      return
    }

    setFieldErrors({})
    setSubmitting(true)
    try {
      const payload = toBrandMutationInput(parsed.data)
      const result =
        mode === 'create'
          ? await createBrand(payload)
          : await updateBrand(initialBrand?.id ?? '', payload)

      if (result.error || !result.data) {
        setServerError(result.error ?? 'Failed to save brand.')
        return
      }

      onSaved(result.data, mode)
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <Dialog
      open
      onClose={onClose}
      title={mode === 'create' ? 'Create D2C Brand' : 'Edit D2C Brand'}
      description="Configure brand details, pod assignment, and resource allocation mode."
      footer={
        <>
          <Button variant="outline" onClick={onClose} disabled={submitting}>
            Cancel
          </Button>
          <Button
            type="submit"
            form="brand-form"
            variant="primary"
            isLoading={submitting}
          >
            {mode === 'create' ? 'Create Brand' : 'Save Changes'}
          </Button>
        </>
      }
    >
      <form
        id="brand-form"
        className="space-y-4"
        onSubmit={(e) => void handleSubmit(e)}
        noValidate
      >
        {serverError && (
          <div
            role="alert"
            className="rounded-lg border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs text-rose-800"
          >
            {serverError}
          </div>
        )}

        <FormField
          label="Brand Name"
          htmlFor="brand-name"
          error={fieldErrors.name}
          required
        >
          <TextInput
            id="brand-name"
            value={values.name}
            onChange={(e) => updateField('name', e.target.value)}
            placeholder="e.g., Velora Skincare"
          />
        </FormField>

        <div className="grid gap-4 sm:grid-cols-2">
          <FormField
            label="Category"
            htmlFor="brand-category"
            error={fieldErrors.category}
          >
            <TextInput
              id="brand-category"
              value={values.category}
              onChange={(e) => updateField('category', e.target.value)}
              placeholder="e.g., D2C Beauty"
            />
          </FormField>

          <FormField
            label="Operational Pod"
            htmlFor="brand-pod"
            error={fieldErrors.podId}
          >
            <SelectInput
              id="brand-pod"
              value={values.podId}
              onChange={(e) => updateField('podId', e.target.value)}
            >
              <option value="">Unassigned</option>
              {pods.map((pod) => (
                <option key={pod.id} value={pod.id}>
                  {pod.name}
                </option>
              ))}
            </SelectInput>
          </FormField>
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <FormField
            label="Resource Mode"
            htmlFor="brand-mode"
            error={fieldErrors.resourceMode}
            required
          >
            <SelectInput
              id="brand-mode"
              value={values.resourceMode}
              onChange={(e) =>
                updateField(
                  'resourceMode',
                  e.target.value as BrandFormValues['resourceMode'],
                )
              }
            >
              <option value="multi_resource">Multi-Resource</option>
              <option value="single_resource">Single-Resource</option>
            </SelectInput>
          </FormField>

          <FormField
            label="Status"
            htmlFor="brand-status"
            error={fieldErrors.status}
            required
          >
            <SelectInput
              id="brand-status"
              value={values.status}
              onChange={(e) =>
                updateField(
                  'status',
                  e.target.value as BrandFormValues['status'],
                )
              }
            >
              <option value="active">Active</option>
              <option value="inactive">Inactive</option>
            </SelectInput>
          </FormField>
        </div>
      </form>
    </Dialog>
  )
}

export function BrandFormDialog({
  open,
  mode,
  initialBrand,
  pods,
  onClose,
  onSaved,
}: BrandFormDialogProps) {
  if (!open) return null

  return (
    <BrandFormBody
      key={`${mode}-${initialBrand?.id ?? 'new'}`}
      mode={mode}
      initialBrand={initialBrand}
      pods={pods}
      onClose={onClose}
      onSaved={onSaved}
    />
  )
}
