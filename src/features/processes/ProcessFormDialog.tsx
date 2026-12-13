import { useState, type FormEvent } from 'react'
import { Button } from '../../components/ui/Button'
import { Dialog } from '../../components/ui/Dialog'
import {
  FormField,
  SelectInput,
  TextareaInput,
  TextInput,
} from '../../components/ui/FormFields'
import type { BrandSummary } from '../../services/brandService'
import {
  createProcess,
  updateProcess,
  type ProcessSummary,
} from '../../services/processService'
import type { DbProcessType } from '../../types'
import {
  OPERATING_CALENDAR_OPTIONS,
  PROCESS_TYPE_OPTIONS,
  processFormSchema,
  toProcessMutationInput,
  type ProcessFormValues,
} from './processSchema'

interface ProcessFormDialogProps {
  open: boolean
  mode: 'create' | 'edit'
  initialProcess?: ProcessSummary | null
  brands: readonly BrandSummary[]
  onClose: () => void
  onSaved: (process: ProcessSummary, mode: 'create' | 'edit') => void
}

type FieldErrors = Partial<Record<keyof ProcessFormValues, string>>

function buildInitialValues(
  process: ProcessSummary | null | undefined,
  brands: readonly BrandSummary[],
): ProcessFormValues {
  if (!process) {
    return {
      brandId: brands[0]?.id ?? '',
      processType: 'CS',
      operatingCalendarMode: 'EXCEPT_HOLIDAYS',
      holidayCalendar: 'GLOBAL',
      name: 'Customer Support (CS)',
      description: '',
      status: 'active',
    }
  }

  return {
    brandId: process.brandId,
    processType: process.processType,
    operatingCalendarMode: process.operatingCalendarMode,
    holidayCalendar: process.holidayCalendar,
    name: process.name,
    description: process.description ?? '',
    status: process.status,
  }
}

function ProcessFormBody({
  mode,
  initialProcess,
  brands,
  onClose,
  onSaved,
}: Omit<ProcessFormDialogProps, 'open'>) {
  const [values, setValues] = useState<ProcessFormValues>(() =>
    buildInitialValues(initialProcess, brands),
  )
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({})
  const [serverError, setServerError] = useState<string | null>(null)
  const [submitting, setSubmitting] = useState(false)

  function updateField<K extends keyof ProcessFormValues>(
    field: K,
    value: ProcessFormValues[K],
  ) {
    setValues((prev) => ({ ...prev, [field]: value }))
    setFieldErrors((prev) => {
      if (!prev[field]) return prev
      const next = { ...prev }
      delete next[field]
      return next
    })
  }

  function handleProcessTypeChange(nextType: DbProcessType) {
    const preset = PROCESS_TYPE_OPTIONS.find((item) => item.value === nextType)
    setValues((prev) => {
      const currentIsPreset = PROCESS_TYPE_OPTIONS.some(
        (item) => item.defaultName === prev.name,
      )
      const nextName =
        mode === 'create' && (currentIsPreset || prev.name.trim() === '')
          ? (preset?.defaultName ?? '')
          : prev.name
      return {
        ...prev,
        processType: nextType,
        name: nextName,
      }
    })
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setServerError(null)

    const parsed = processFormSchema.safeParse(values)
    if (!parsed.success) {
      const errors: FieldErrors = {}
      for (const issue of parsed.error.issues) {
        const key = issue.path[0] as keyof ProcessFormValues | undefined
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
      const payload = toProcessMutationInput(parsed.data)
      const result =
        mode === 'create'
          ? await createProcess(payload)
          : await updateProcess(initialProcess?.id ?? '', payload)

      if (result.error || !result.data) {
        setServerError(result.error ?? 'Failed to save process.')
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
      title={mode === 'create' ? 'Create Process' : 'Edit Process'}
      description="Configure process type and independent operating calendar rules per brand."
      footer={
        <>
          <Button variant="outline" onClick={onClose} disabled={submitting}>
            Cancel
          </Button>
          <Button
            type="submit"
            form="process-form"
            variant="primary"
            isLoading={submitting}
          >
            {mode === 'create' ? 'Create Process' : 'Save Changes'}
          </Button>
        </>
      }
    >
      <form
        id="process-form"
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
          label="Brand"
          htmlFor="process-brand"
          error={fieldErrors.brandId}
          required
        >
          <SelectInput
            id="process-brand"
            value={values.brandId}
            onChange={(e) => updateField('brandId', e.target.value)}
          >
            <option value="">Select brand...</option>
            {brands.map((brand) => (
              <option key={brand.id} value={brand.id}>
                {brand.name}
              </option>
            ))}
          </SelectInput>
        </FormField>

        <div className="grid gap-4 sm:grid-cols-2">
          <FormField
            label="Process Type"
            htmlFor="process-type"
            error={fieldErrors.processType}
            required
          >
            <SelectInput
              id="process-type"
              value={values.processType}
              onChange={(e) =>
                handleProcessTypeChange(e.target.value as DbProcessType)
              }
            >
              {PROCESS_TYPE_OPTIONS.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </SelectInput>
          </FormField>

          <FormField
            label="Status"
            htmlFor="process-status"
            error={fieldErrors.status}
            required
          >
            <SelectInput
              id="process-status"
              value={values.status}
              onChange={(e) =>
                updateField(
                  'status',
                  e.target.value as ProcessFormValues['status'],
                )
              }
            >
              <option value="active">Active</option>
              <option value="inactive">Inactive</option>
            </SelectInput>
          </FormField>
        </div>

        <FormField
          label="Process Name"
          htmlFor="process-name"
          error={fieldErrors.name}
          required
        >
          <TextInput
            id="process-name"
            value={values.name}
            onChange={(e) => updateField('name', e.target.value)}
            placeholder="e.g., VIP Order Escalations"
          />
        </FormField>

        <div className="grid gap-4 sm:grid-cols-2">
          <FormField
            label="Operating Calendar"
            htmlFor="process-cal-mode"
            error={fieldErrors.operatingCalendarMode}
            required
          >
            <SelectInput
              id="process-cal-mode"
              value={values.operatingCalendarMode}
              onChange={(e) =>
                updateField(
                  'operatingCalendarMode',
                  e.target.value as ProcessFormValues['operatingCalendarMode'],
                )
              }
            >
              {OPERATING_CALENDAR_OPTIONS.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </SelectInput>
          </FormField>

          <FormField
            label="Holiday Calendar"
            htmlFor="process-holiday-cal"
            error={fieldErrors.holidayCalendar}
            hint="e.g., GLOBAL, INDIA, US"
            required
          >
            <TextInput
              id="process-holiday-cal"
              value={values.holidayCalendar}
              onChange={(e) => updateField('holidayCalendar', e.target.value)}
              placeholder="GLOBAL"
            />
          </FormField>
        </div>

        <FormField
          label="Description"
          htmlFor="process-description"
          error={fieldErrors.description}
        >
          <TextareaInput
            id="process-description"
            rows={2}
            value={values.description}
            onChange={(e) => updateField('description', e.target.value)}
            placeholder="Scope, SLA, and operational notes..."
          />
        </FormField>
      </form>
    </Dialog>
  )
}

export function ProcessFormDialog({
  open,
  mode,
  initialProcess,
  brands,
  onClose,
  onSaved,
}: ProcessFormDialogProps) {
  if (!open) return null

  return (
    <ProcessFormBody
      key={`${mode}-${initialProcess?.id ?? 'new'}`}
      mode={mode}
      initialProcess={initialProcess}
      brands={brands}
      onClose={onClose}
      onSaved={onSaved}
    />
  )
}
