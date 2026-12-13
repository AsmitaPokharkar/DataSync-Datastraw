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
  createPublicHoliday,
  updatePublicHoliday,
  type PublicHolidayRecord,
} from '../../services/holidayService'
import {
  holidayFormSchema,
  toHolidayMutationInput,
  type HolidayFormValues,
} from './holidaySchema'

interface HolidayFormDialogProps {
  open: boolean
  mode: 'create' | 'edit'
  initialHoliday?: PublicHolidayRecord | null
  brands: readonly BrandSummary[]
  onClose: () => void
  onSaved: (holiday: PublicHolidayRecord, mode: 'create' | 'edit') => void
}

type FieldErrors = Partial<Record<keyof HolidayFormValues, string>>

function buildInitialValues(
  holiday?: PublicHolidayRecord | null,
): HolidayFormValues {
  if (!holiday) {
    return {
      name: '',
      holidayDate: new Date().toISOString().slice(0, 10),
      calendarName: 'GLOBAL',
      brandId: '',
      isMandatoryOff: true,
      notes: '',
    }
  }

  return {
    name: holiday.name,
    holidayDate: holiday.holidayDate,
    calendarName: holiday.calendarName,
    brandId: holiday.brandId ?? '',
    isMandatoryOff: holiday.isMandatoryOff,
    notes: holiday.notes ?? '',
  }
}

function HolidayFormBody({
  mode,
  initialHoliday,
  brands,
  onClose,
  onSaved,
}: Omit<HolidayFormDialogProps, 'open'>) {
  const [values, setValues] = useState<HolidayFormValues>(() =>
    buildInitialValues(initialHoliday),
  )
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({})
  const [serverError, setServerError] = useState<string | null>(null)
  const [submitting, setSubmitting] = useState(false)

  function updateField<K extends keyof HolidayFormValues>(
    field: K,
    value: HolidayFormValues[K],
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

    const parsed = holidayFormSchema.safeParse(values)
    if (!parsed.success) {
      const errors: FieldErrors = {}
      for (const issue of parsed.error.issues) {
        const key = issue.path[0] as keyof HolidayFormValues | undefined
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
      const payload = toHolidayMutationInput(parsed.data)
      const res =
        mode === 'create'
          ? await createPublicHoliday(payload)
          : await updatePublicHoliday(initialHoliday?.id ?? '', payload)

      if (res.error || !res.data) {
        setServerError(res.error ?? 'Failed to save holiday.')
        return
      }
      onSaved(res.data, mode)
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <Dialog
      open
      onClose={onClose}
      title={mode === 'create' ? 'Add Public Holiday' : 'Edit Public Holiday'}
      description="Configure holiday dates, applicable calendar (GLOBAL, INDIA, US, UK, or custom), and brand scope."
      footer={
        <>
          <Button variant="outline" onClick={onClose} disabled={submitting}>
            Cancel
          </Button>
          <Button
            type="submit"
            form="holiday-form"
            variant="primary"
            isLoading={submitting}
          >
            {mode === 'create' ? 'Add Holiday' : 'Save Changes'}
          </Button>
        </>
      }
    >
      <form
        id="holiday-form"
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
          label="Holiday Name"
          htmlFor="holiday-name"
          error={fieldErrors.name}
          required
        >
          <TextInput
            id="holiday-name"
            value={values.name}
            onChange={(e) => updateField('name', e.target.value)}
            placeholder="e.g., Republic Day"
          />
        </FormField>

        <div className="grid gap-4 sm:grid-cols-2">
          <FormField
            label="Holiday Date"
            htmlFor="holiday-date"
            error={fieldErrors.holidayDate}
            required
          >
            <TextInput
              id="holiday-date"
              type="date"
              value={values.holidayDate}
              onChange={(e) => updateField('holidayDate', e.target.value)}
            />
          </FormField>

          <FormField
            label="Applicable Calendar"
            htmlFor="holiday-calendar"
            error={fieldErrors.calendarName}
            hint="e.g., GLOBAL, INDIA, US, UK"
            required
          >
            <TextInput
              id="holiday-calendar"
              value={values.calendarName}
              onChange={(e) => updateField('calendarName', e.target.value)}
              placeholder="GLOBAL"
            />
          </FormField>
        </div>

        <FormField
          label="Brand Scope (Optional)"
          htmlFor="holiday-brand"
          error={fieldErrors.brandId}
          hint="Leave on Calendar-Wide unless overriding for a single brand"
        >
          <SelectInput
            id="holiday-brand"
            value={values.brandId}
            onChange={(e) => updateField('brandId', e.target.value)}
          >
            <option value="">Calendar-Wide (All Brands Using Calendar)</option>
            {brands.map((brand) => (
              <option key={brand.id} value={brand.id}>
                {brand.name} Only
              </option>
            ))}
          </SelectInput>
        </FormField>

        <label className="flex cursor-pointer items-center gap-2 rounded-lg border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-xs text-slate-700">
          <input
            type="checkbox"
            checked={values.isMandatoryOff}
            onChange={(e) => updateField('isMandatoryOff', e.target.checked)}
            className="rounded border-slate-300 text-indigo-600 focus:ring-indigo-500"
          />
          <span>
            Mandatory holiday off for non-365 processes (uncheck for optional
            observance)
          </span>
        </label>

        <FormField label="Notes" htmlFor="holiday-notes" error={fieldErrors.notes}>
          <TextareaInput
            id="holiday-notes"
            rows={2}
            value={values.notes}
            onChange={(e) => updateField('notes', e.target.value)}
            placeholder="Calendar applicability notes..."
          />
        </FormField>
      </form>
    </Dialog>
  )
}

export function HolidayFormDialog({
  open,
  mode,
  initialHoliday,
  brands,
  onClose,
  onSaved,
}: HolidayFormDialogProps) {
  if (!open) return null

  return (
    <HolidayFormBody
      key={`${mode}-${initialHoliday?.id ?? 'new'}`}
      mode={mode}
      initialHoliday={initialHoliday}
      brands={brands}
      onClose={onClose}
      onSaved={onSaved}
    />
  )
}
