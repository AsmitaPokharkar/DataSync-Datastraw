import { useState, type FormEvent } from 'react'
import { Button } from '../../components/ui/Button'
import { Dialog } from '../../components/ui/Dialog'
import {
  FormField,
  SelectInput,
  TextInput,
} from '../../components/ui/FormFields'
import {
  createEmployee,
  updateEmployee,
  type EmployeeRecord,
  type PodOption,
} from '../../services/employeeService'
import {
  employeeFormSchema,
  toEmployeeMutationInput,
  type EmployeeFormValues,
} from './employeeSchema'

interface EmployeeFormDialogProps {
  open: boolean
  mode: 'create' | 'edit'
  initialEmployee?: EmployeeRecord | null
  pods: readonly PodOption[]
  onClose: () => void
  onSaved: (employee: EmployeeRecord, mode: 'create' | 'edit') => void
}

type FieldErrors = Partial<Record<keyof EmployeeFormValues, string>>

function buildInitialValues(
  employee?: EmployeeRecord | null,
): EmployeeFormValues {
  if (!employee) {
    return {
      employeeCode: '',
      fullName: '',
      email: '',
      phone: '',
      roleTitle: '',
      podId: '',
      status: 'active',
    }
  }

  return {
    employeeCode: employee.employeeCode,
    fullName: employee.fullName,
    email: employee.email,
    phone: employee.phone ?? '',
    roleTitle: employee.roleTitle,
    podId: employee.podId ?? '',
    status: employee.status,
  }
}

function EmployeeFormBody({
  mode,
  initialEmployee,
  pods,
  onClose,
  onSaved,
}: Omit<EmployeeFormDialogProps, 'open'>) {
  const [values, setValues] = useState<EmployeeFormValues>(() =>
    buildInitialValues(initialEmployee),
  )
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({})
  const [serverError, setServerError] = useState<string | null>(null)
  const [submitting, setSubmitting] = useState(false)

  function updateField<K extends keyof EmployeeFormValues>(
    field: K,
    value: EmployeeFormValues[K],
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

    const parsed = employeeFormSchema.safeParse(values)
    if (!parsed.success) {
      const errors: FieldErrors = {}
      for (const issue of parsed.error.issues) {
        const key = issue.path[0] as keyof EmployeeFormValues | undefined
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
      const payload = toEmployeeMutationInput(parsed.data)
      const result =
        mode === 'create'
          ? await createEmployee(payload)
          : await updateEmployee(initialEmployee?.id ?? '', payload)

      if (result.error || !result.data) {
        setServerError(result.error ?? 'Failed to save employee record.')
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
      title={mode === 'create' ? 'Add Employee' : 'Edit Employee'}
      description={
        mode === 'create'
          ? 'Create a new employee profile and save it to Supabase.'
          : 'Update employee details, pod assignment, or active status.'
      }
      footer={
        <>
          <Button variant="outline" onClick={onClose} disabled={submitting}>
            Cancel
          </Button>
          <Button
            type="submit"
            form="employee-form"
            variant="primary"
            isLoading={submitting}
          >
            {mode === 'create' ? 'Save Employee' : 'Save Changes'}
          </Button>
        </>
      }
    >
      <form
        id="employee-form"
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

        <div className="grid gap-4 sm:grid-cols-2">
          <FormField
            label="Employee Code"
            htmlFor="employee-code"
            error={fieldErrors.employeeCode}
            required
          >
            <TextInput
              id="employee-code"
              value={values.employeeCode}
              onChange={(e) => updateField('employeeCode', e.target.value)}
              placeholder="DS-107"
            />
          </FormField>

          <FormField
            label="Status"
            htmlFor="employee-status"
            error={fieldErrors.status}
            required
          >
            <SelectInput
              id="employee-status"
              value={values.status}
              onChange={(e) =>
                updateField(
                  'status',
                  e.target.value as EmployeeFormValues['status'],
                )
              }
            >
              <option value="active">Active</option>
              <option value="inactive">Inactive</option>
            </SelectInput>
          </FormField>
        </div>

        <FormField
          label="Full Name"
          htmlFor="employee-full-name"
          error={fieldErrors.fullName}
          required
        >
          <TextInput
            id="employee-full-name"
            value={values.fullName}
            onChange={(e) => updateField('fullName', e.target.value)}
            placeholder="e.g., Kabir Sharma"
          />
        </FormField>

        <div className="grid gap-4 sm:grid-cols-2">
          <FormField
            label="Work Email"
            htmlFor="employee-email"
            error={fieldErrors.email}
            required
          >
            <TextInput
              id="employee-email"
              type="email"
              value={values.email}
              onChange={(e) => updateField('email', e.target.value)}
              placeholder="name@company.com"
            />
          </FormField>

          <FormField
            label="Phone Number"
            htmlFor="employee-phone"
            error={fieldErrors.phone}
            hint="Optional"
          >
            <TextInput
              id="employee-phone"
              type="tel"
              value={values.phone}
              onChange={(e) => updateField('phone', e.target.value)}
              placeholder="+1-555-0199"
            />
          </FormField>
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <FormField
            label="Role Title"
            htmlFor="employee-role"
            error={fieldErrors.roleTitle}
            required
          >
            <TextInput
              id="employee-role"
              value={values.roleTitle}
              onChange={(e) => updateField('roleTitle', e.target.value)}
              placeholder="e.g., Senior CX Specialist"
            />
          </FormField>

          <FormField
            label="Pod Assignment"
            htmlFor="employee-pod"
            error={fieldErrors.podId}
          >
            <SelectInput
              id="employee-pod"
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
      </form>
    </Dialog>
  )
}

export function EmployeeFormDialog({
  open,
  mode,
  initialEmployee,
  pods,
  onClose,
  onSaved,
}: EmployeeFormDialogProps) {
  if (!open) return null

  return (
    <EmployeeFormBody
      key={`${mode}-${initialEmployee?.id ?? 'new'}`}
      mode={mode}
      initialEmployee={initialEmployee}
      pods={pods}
      onClose={onClose}
      onSaved={onSaved}
    />
  )
}
