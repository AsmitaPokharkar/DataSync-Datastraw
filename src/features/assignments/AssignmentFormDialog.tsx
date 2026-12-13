import { useState, type FormEvent } from 'react'
import { Button } from '../../components/ui/Button'
import { Dialog } from '../../components/ui/Dialog'
import {
  FormField,
  SelectInput,
  TextInput,
} from '../../components/ui/FormFields'
import {
  createAssignment,
  updateAssignment,
  type AssignmentRecord,
} from '../../services/assignmentService'
import type { BrandSummary } from '../../services/brandService'
import type { EmployeeRecord } from '../../services/employeeService'
import type { ProcessSummary } from '../../services/processService'
import {
  assignmentFormSchema,
  toAssignmentMutationInput,
  type AssignmentFormValues,
} from './assignmentSchema'

interface AssignmentFormDialogProps {
  open: boolean
  mode: 'create' | 'edit'
  initialAssignment?: AssignmentRecord | null
  employees: readonly EmployeeRecord[]
  brands: readonly BrandSummary[]
  processes: readonly ProcessSummary[]
  onClose: () => void
  onSaved: (assignment: AssignmentRecord, mode: 'create' | 'edit') => void
}

type FieldErrors = Partial<Record<keyof AssignmentFormValues, string>>

function buildInitialValues(
  assignment: AssignmentRecord | null | undefined,
  employees: readonly EmployeeRecord[],
  brands: readonly BrandSummary[],
  processes: readonly ProcessSummary[],
): AssignmentFormValues {
  if (!assignment) {
    const defaultBrandId = brands[0]?.id ?? ''
    const firstProcessForBrand =
      processes.find((p) => p.brandId === defaultBrandId)?.id ?? ''

    return {
      employeeId: employees[0]?.id ?? '',
      brandId: defaultBrandId,
      processId: firstProcessForBrand,
      isPrimary: true,
      allocationWeight: 1,
      effectiveFrom: new Date().toISOString().slice(0, 10),
      effectiveTo: '',
      status: 'active',
    }
  }

  return {
    employeeId: assignment.employeeId,
    brandId: assignment.brandId,
    processId: assignment.processId,
    isPrimary: assignment.isPrimary,
    allocationWeight: assignment.allocationWeight,
    effectiveFrom: assignment.effectiveFrom,
    effectiveTo: assignment.effectiveTo ?? '',
    status: assignment.status,
  }
}

function AssignmentFormBody({
  mode,
  initialAssignment,
  employees,
  brands,
  processes,
  onClose,
  onSaved,
}: Omit<AssignmentFormDialogProps, 'open'>) {
  const [values, setValues] = useState<AssignmentFormValues>(() =>
    buildInitialValues(initialAssignment, employees, brands, processes),
  )
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({})
  const [serverError, setServerError] = useState<string | null>(null)
  const [submitting, setSubmitting] = useState(false)

  const processesForSelectedBrand = processes.filter(
    (proc) => proc.brandId === values.brandId,
  )

  function updateField<K extends keyof AssignmentFormValues>(
    field: K,
    value: AssignmentFormValues[K],
  ) {
    setValues((prev) => ({ ...prev, [field]: value }))
    setFieldErrors((prev) => {
      if (!prev[field]) return prev
      const next = { ...prev }
      delete next[field]
      return next
    })
  }

  function handleBrandChange(nextBrandId: string) {
    const firstValidProcess =
      processes.find((proc) => proc.brandId === nextBrandId)?.id ?? ''
    setValues((prev) => ({
      ...prev,
      brandId: nextBrandId,
      processId: firstValidProcess,
    }))
    setFieldErrors((prev) => {
      const next = { ...prev }
      delete next.brandId
      delete next.processId
      return next
    })
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setServerError(null)

    const parsed = assignmentFormSchema.safeParse(values)
    if (!parsed.success) {
      const errors: FieldErrors = {}
      for (const issue of parsed.error.issues) {
        const key = issue.path[0] as keyof AssignmentFormValues | undefined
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
      const payload = toAssignmentMutationInput(parsed.data)
      const result =
        mode === 'create'
          ? await createAssignment(payload)
          : await updateAssignment(initialAssignment?.id ?? '', payload)

      if (result.error || !result.data) {
        setServerError(result.error ?? 'Failed to save assignment.')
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
      title={mode === 'create' ? 'Assign Employee' : 'Edit Assignment'}
      description="Assign employees across multiple brands and processes with effective start and end dates."
      footer={
        <>
          <Button variant="outline" onClick={onClose} disabled={submitting}>
            Cancel
          </Button>
          <Button
            type="submit"
            form="assignment-form"
            variant="primary"
            isLoading={submitting}
          >
            {mode === 'create' ? 'Save Assignment' : 'Save Changes'}
          </Button>
        </>
      }
    >
      <form
        id="assignment-form"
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
          htmlFor="asg-employee"
          error={fieldErrors.employeeId}
          required
        >
          <SelectInput
            id="asg-employee"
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

        <div className="grid gap-4 sm:grid-cols-2">
          <FormField
            label="Brand"
            htmlFor="asg-brand"
            error={fieldErrors.brandId}
            required
          >
            <SelectInput
              id="asg-brand"
              value={values.brandId}
              onChange={(e) => handleBrandChange(e.target.value)}
            >
              <option value="">Select brand...</option>
              {brands.map((brand) => (
                <option key={brand.id} value={brand.id}>
                  {brand.name}
                </option>
              ))}
            </SelectInput>
          </FormField>

          <FormField
            label="Process"
            htmlFor="asg-process"
            error={fieldErrors.processId}
            required
          >
            <SelectInput
              id="asg-process"
              value={values.processId}
              onChange={(e) => updateField('processId', e.target.value)}
            >
              <option value="">
                {processesForSelectedBrand.length === 0
                  ? 'No processes for this brand'
                  : 'Select process...'}
              </option>
              {processesForSelectedBrand.map((proc) => (
                <option key={proc.id} value={proc.id}>
                  {proc.name} ({proc.processType})
                </option>
              ))}
            </SelectInput>
          </FormField>
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <FormField
            label="Start Date"
            htmlFor="asg-start-date"
            error={fieldErrors.effectiveFrom}
            required
          >
            <TextInput
              id="asg-start-date"
              type="date"
              value={values.effectiveFrom}
              onChange={(e) => updateField('effectiveFrom', e.target.value)}
            />
          </FormField>

          <FormField
            label="End Date"
            htmlFor="asg-end-date"
            error={fieldErrors.effectiveTo}
            hint="Leave blank for ongoing assignment"
          >
            <TextInput
              id="asg-end-date"
              type="date"
              value={values.effectiveTo}
              onChange={(e) => updateField('effectiveTo', e.target.value)}
            />
          </FormField>
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <FormField
            label="Allocation Weight (0.10 – 1.00)"
            htmlFor="asg-weight"
            error={fieldErrors.allocationWeight}
            required
          >
            <TextInput
              id="asg-weight"
              type="number"
              step="0.1"
              min="0.1"
              max="1"
              value={values.allocationWeight}
              onChange={(e) =>
                updateField(
                  'allocationWeight',
                  e.target.value === '' ? 0 : Number(e.target.value),
                )
              }
            />
          </FormField>

          <FormField
            label="Status"
            htmlFor="asg-status"
            error={fieldErrors.status}
            required
          >
            <SelectInput
              id="asg-status"
              value={values.status}
              onChange={(e) =>
                updateField(
                  'status',
                  e.target.value as AssignmentFormValues['status'],
                )
              }
            >
              <option value="active">Active</option>
              <option value="inactive">Inactive</option>
            </SelectInput>
          </FormField>
        </div>

        <label className="flex cursor-pointer items-center gap-2 rounded-lg border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-xs text-slate-700">
          <input
            type="checkbox"
            checked={values.isPrimary}
            onChange={(e) => updateField('isPrimary', e.target.checked)}
            className="rounded border-slate-300 text-indigo-600 focus:ring-indigo-500"
          />
          <span>Mark as primary assignment for this employee</span>
        </label>
      </form>
    </Dialog>
  )
}

export function AssignmentFormDialog({
  open,
  mode,
  initialAssignment,
  employees,
  brands,
  processes,
  onClose,
  onSaved,
}: AssignmentFormDialogProps) {
  if (!open) return null

  return (
    <AssignmentFormBody
      key={`${mode}-${initialAssignment?.id ?? 'new'}`}
      mode={mode}
      initialAssignment={initialAssignment}
      employees={employees}
      brands={brands}
      processes={processes}
      onClose={onClose}
      onSaved={onSaved}
    />
  )
}
