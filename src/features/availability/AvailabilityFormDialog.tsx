import { useState, type FormEvent } from 'react'
import { Button } from '../../components/ui/Button'
import { Dialog } from '../../components/ui/Dialog'
import {
  FormField,
  SelectInput,
  TextareaInput,
  TextInput,
} from '../../components/ui/FormFields'
import {
  applyWeeklyOffPattern,
  createAvailabilityRule,
  updateAvailabilityRule,
  type AvailabilityRecord,
} from '../../services/availabilityService'
import type { EmployeeRecord } from '../../services/employeeService'
import {
  availabilityFormSchema,
  toAvailabilityMutationInput,
  WEEKDAY_LABELS,
  WEEKLY_OFF_PATTERNS,
  type AvailabilityFormValues,
} from './availabilitySchema'

interface AvailabilityFormDialogProps {
  open: boolean
  mode: 'create' | 'edit' | 'pattern'
  initialRule?: AvailabilityRecord | null
  employees: readonly EmployeeRecord[]
  onClose: () => void
  onSaved: (message: string) => void
}

type FieldErrors = Partial<Record<keyof AvailabilityFormValues, string>>

function buildInitialValues(
  rule: AvailabilityRecord | null | undefined,
  employees: readonly EmployeeRecord[],
): AvailabilityFormValues {
  if (!rule) {
    return {
      employeeId: employees[0]?.id ?? '',
      scope: 'weekday',
      dayOfWeek: 0,
      specificDate: new Date().toISOString().slice(0, 10),
      availabilityType: 'WEEKLY_OFF',
      isMandatory: true,
      preferredStart: '',
      preferredEnd: '',
      effectiveFrom: new Date().toISOString().slice(0, 10),
      effectiveTo: '',
      notes: '',
    }
  }

  return {
    employeeId: rule.employeeId,
    scope: rule.specificDate ? 'date' : 'weekday',
    dayOfWeek: rule.dayOfWeek ?? 0,
    specificDate: rule.specificDate ?? '',
    availabilityType: rule.availabilityType,
    isMandatory: rule.isMandatory,
    preferredStart: rule.preferredStart ? rule.preferredStart.slice(0, 5) : '',
    preferredEnd: rule.preferredEnd ? rule.preferredEnd.slice(0, 5) : '',
    effectiveFrom: rule.effectiveFrom,
    effectiveTo: rule.effectiveTo ?? '',
    notes: rule.notes ?? '',
  }
}

function AvailabilityFormBody({
  mode,
  initialRule,
  employees,
  onClose,
  onSaved,
}: Omit<AvailabilityFormDialogProps, 'open'>) {
  const [values, setValues] = useState<AvailabilityFormValues>(() =>
    buildInitialValues(initialRule, employees),
  )
  const [selectedPatternId, setSelectedPatternId] = useState<string>('sat_sun')
  const [customWeekdays, setCustomWeekdays] = useState<number[]>([0, 6])
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({})
  const [serverError, setServerError] = useState<string | null>(null)
  const [submitting, setSubmitting] = useState(false)

  function updateField<K extends keyof AvailabilityFormValues>(
    field: K,
    value: AvailabilityFormValues[K],
  ) {
    setValues((prev) => ({ ...prev, [field]: value }))
    setFieldErrors((prev) => {
      if (!prev[field]) return prev
      const next = { ...prev }
      delete next[field]
      return next
    })
  }

  function handlePatternChange(patternId: string) {
    setSelectedPatternId(patternId)
    const preset = WEEKLY_OFF_PATTERNS.find((p) => p.id === patternId)
    if (preset) {
      setCustomWeekdays([...preset.weekdays])
    }
  }

  function toggleWeekday(day: number) {
    setSelectedPatternId('custom')
    setCustomWeekdays((prev) =>
      prev.includes(day) ? prev.filter((d) => d !== day) : [...prev, day],
    )
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setServerError(null)

    if (mode === 'pattern') {
      if (!values.employeeId) {
        setFieldErrors({ employeeId: 'Please select an employee.' })
        return
      }
      setSubmitting(true)
      try {
        const res = await applyWeeklyOffPattern(
          values.employeeId,
          customWeekdays,
          values.effectiveFrom,
          values.effectiveTo.trim() === '' ? null : values.effectiveTo.trim(),
          values.notes.trim() === '' ? null : values.notes.trim(),
        )
        if (res.error) {
          setServerError(res.error)
          return
        }
        onSaved('Weekly-off pattern saved to Supabase.')
      } finally {
        setSubmitting(false)
      }
      return
    }

    const parsed = availabilityFormSchema.safeParse(values)
    if (!parsed.success) {
      const errors: FieldErrors = {}
      for (const issue of parsed.error.issues) {
        const key = issue.path[0] as keyof AvailabilityFormValues | undefined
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
      const payload = toAvailabilityMutationInput(parsed.data)
      const res =
        mode === 'create'
          ? await createAvailabilityRule(payload)
          : await updateAvailabilityRule(initialRule?.id ?? '', payload)

      if (res.error || !res.data) {
        setServerError(res.error ?? 'Failed to save availability rule.')
        return
      }

      onSaved(
        mode === 'create'
          ? `Availability rule saved for ${res.data.employeeName}.`
          : `Availability rule updated for ${res.data.employeeName}.`,
      )
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <Dialog
      open
      onClose={onClose}
      title={
        mode === 'pattern'
          ? 'Configure Weekly-Off Pattern'
          : mode === 'create'
            ? 'Add Availability / Unavailability Rule'
            : 'Edit Availability Rule'
      }
      description="Configure weekly offs, date-specific availability, temporary unavailability, or shift preferences."
      footer={
        <>
          <Button variant="outline" onClick={onClose} disabled={submitting}>
            Cancel
          </Button>
          <Button
            type="submit"
            form="availability-form"
            variant="primary"
            isLoading={submitting}
          >
            {mode === 'pattern' ? 'Apply Pattern' : 'Save Rule'}
          </Button>
        </>
      }
    >
      <form
        id="availability-form"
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
          label="Employee"
          htmlFor="av-employee"
          error={fieldErrors.employeeId}
          required
        >
          <SelectInput
            id="av-employee"
            value={values.employeeId}
            onChange={(e) => updateField('employeeId', e.target.value)}
          >
            <option value="">Select employee...</option>
            {employees.map((emp) => (
              <option key={emp.id} value={emp.id}>
                {emp.fullName} ({emp.employeeCode})
              </option>
            ))}
          </SelectInput>
        </FormField>

        {mode === 'pattern' ? (
          <div className="space-y-3">
            <FormField label="Weekly-Off Pattern Preset" htmlFor="av-preset">
              <SelectInput
                id="av-preset"
                value={selectedPatternId}
                onChange={(e) => handlePatternChange(e.target.value)}
              >
                {WEEKLY_OFF_PATTERNS.map((pattern) => (
                  <option key={pattern.id} value={pattern.id}>
                    {pattern.label}
                  </option>
                ))}
                <option value="custom">Custom Days</option>
              </SelectInput>
            </FormField>

            <div className="space-y-1.5">
              <p className="text-xs font-medium text-slate-700">
                Selected Weekly-Off Days
              </p>
              <div className="flex flex-wrap gap-2">
                {WEEKDAY_LABELS.map((day) => {
                  const active = customWeekdays.includes(day.value)
                  return (
                    <button
                      key={day.value}
                      type="button"
                      onClick={() => toggleWeekday(day.value)}
                      className={`cursor-pointer rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors ${
                        active
                          ? 'border-indigo-600 bg-indigo-50 text-indigo-700'
                          : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
                      }`}
                    >
                      {day.short}
                    </button>
                  )
                })}
              </div>
            </div>
          </div>
        ) : (
          <>
            <div className="grid gap-4 sm:grid-cols-2">
              <FormField label="Rule Scope" htmlFor="av-scope" required>
                <SelectInput
                  id="av-scope"
                  value={values.scope}
                  onChange={(e) =>
                    updateField(
                      'scope',
                      e.target.value as AvailabilityFormValues['scope'],
                    )
                  }
                >
                  <option value="weekday">Recurring Day of Week</option>
                  <option value="date">Specific Date Override</option>
                </SelectInput>
              </FormField>

              <FormField
                label="Availability Type"
                htmlFor="av-type"
                error={fieldErrors.availabilityType}
                required
              >
                <SelectInput
                  id="av-type"
                  value={values.availabilityType}
                  onChange={(e) => {
                    const nextType = e.target
                      .value as AvailabilityFormValues['availabilityType']
                    updateField('availabilityType', nextType)
                    if (nextType === 'PREFERRED') {
                      updateField('isMandatory', false)
                    } else if (
                      nextType === 'WEEKLY_OFF' ||
                      nextType === 'UNAVAILABLE'
                    ) {
                      updateField('isMandatory', true)
                    }
                  }}
                >
                  <option value="WEEKLY_OFF">Weekly Off</option>
                  <option value="UNAVAILABLE">Temporary Unavailable</option>
                  <option value="PREFERRED">Preferred Shift</option>
                  <option value="AVAILABLE">Available</option>
                </SelectInput>
              </FormField>
            </div>

            {values.scope === 'weekday' ? (
              <FormField
                label="Day of Week"
                htmlFor="av-weekday"
                error={fieldErrors.dayOfWeek}
                required
              >
                <SelectInput
                  id="av-weekday"
                  value={values.dayOfWeek ?? 0}
                  onChange={(e) =>
                    updateField('dayOfWeek', Number(e.target.value))
                  }
                >
                  {WEEKDAY_LABELS.map((day) => (
                    <option key={day.value} value={day.value}>
                      {day.label}
                    </option>
                  ))}
                </SelectInput>
              </FormField>
            ) : (
              <FormField
                label="Specific Date"
                htmlFor="av-specific-date"
                error={fieldErrors.specificDate}
                required
              >
                <TextInput
                  id="av-specific-date"
                  type="date"
                  value={values.specificDate}
                  onChange={(e) => updateField('specificDate', e.target.value)}
                />
              </FormField>
            )}

            <div className="grid gap-4 sm:grid-cols-2">
              <FormField
                label="Preferred / Available Start"
                htmlFor="av-start-time"
              >
                <TextInput
                  id="av-start-time"
                  type="time"
                  value={values.preferredStart}
                  onChange={(e) =>
                    updateField('preferredStart', e.target.value)
                  }
                />
              </FormField>

              <FormField
                label="Preferred / Available End"
                htmlFor="av-end-time"
                error={fieldErrors.preferredEnd}
              >
                <TextInput
                  id="av-end-time"
                  type="time"
                  value={values.preferredEnd}
                  onChange={(e) => updateField('preferredEnd', e.target.value)}
                />
              </FormField>
            </div>

            <label className="flex cursor-pointer items-center gap-2 rounded-lg border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-xs text-slate-700">
              <input
                type="checkbox"
                checked={values.isMandatory}
                onChange={(e) => updateField('isMandatory', e.target.checked)}
                className="rounded border-slate-300 text-indigo-600 focus:ring-indigo-500"
              />
              <span>
                Mandatory constraint (uncheck for soft employee preference)
              </span>
            </label>
          </>
        )}

        {(mode === 'pattern' || values.scope === 'weekday') && (
          <div className="grid gap-4 sm:grid-cols-2">
            <FormField
              label="Effective From"
              htmlFor="av-effective-from"
              error={fieldErrors.effectiveFrom}
              required
            >
              <TextInput
                id="av-effective-from"
                type="date"
                value={values.effectiveFrom}
                onChange={(e) => updateField('effectiveFrom', e.target.value)}
              />
            </FormField>

            <FormField
              label="Effective To"
              htmlFor="av-effective-to"
              error={fieldErrors.effectiveTo}
              hint="Optional for temporary period"
            >
              <TextInput
                id="av-effective-to"
                type="date"
                value={values.effectiveTo}
                onChange={(e) => updateField('effectiveTo', e.target.value)}
              />
            </FormField>
          </div>
        )}

        <FormField label="Notes" htmlFor="av-notes" error={fieldErrors.notes}>
          <TextareaInput
            id="av-notes"
            rows={2}
            value={values.notes}
            onChange={(e) => updateField('notes', e.target.value)}
            placeholder="e.g., Rotational Tue/Wed off or doctor appointment"
          />
        </FormField>
      </form>
    </Dialog>
  )
}

export function AvailabilityFormDialog({
  open,
  mode,
  initialRule,
  employees,
  onClose,
  onSaved,
}: AvailabilityFormDialogProps) {
  if (!open) return null

  return (
    <AvailabilityFormBody
      key={`${mode}-${initialRule?.id ?? 'new'}`}
      mode={mode}
      initialRule={initialRule}
      employees={employees}
      onClose={onClose}
      onSaved={onSaved}
    />
  )
}
