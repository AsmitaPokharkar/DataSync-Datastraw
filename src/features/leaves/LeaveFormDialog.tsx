import { useState, type FormEvent } from 'react'
import { Button } from '../../components/ui/Button'
import { Dialog } from '../../components/ui/Dialog'
import {
  FormField,
  SelectInput,
  TextareaInput,
  TextInput,
} from '../../components/ui/FormFields'
import type { EmployeeRecord } from '../../services/employeeService'
import {
  createLeaveRequest,
  type LeaveRequestRecord,
} from '../../services/leaveService'
import type { DbLeaveType } from '../../types'
import {
  leaveFormSchema,
  toLeaveMutationInput,
  type LeaveFormValues,
} from './leaveSchema'

interface LeaveFormDialogProps {
  open: boolean
  defaultLeaveType?: DbLeaveType
  employees: readonly EmployeeRecord[]
  onClose: () => void
  onCreated: (leave: LeaveRequestRecord) => void
}

type FieldErrors = Partial<Record<keyof LeaveFormValues, string>>

function LeaveFormBody({
  defaultLeaveType = 'ANNUAL',
  employees,
  onClose,
  onCreated,
}: Omit<LeaveFormDialogProps, 'open'>) {
  const [values, setValues] = useState<LeaveFormValues>(() => {
    const today = new Date().toISOString().slice(0, 10)
    return {
      employeeId: employees[0]?.id ?? '',
      leaveType: defaultLeaveType,
      startDate: today,
      endDate: today,
      reason: '',
    }
  })
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({})
  const [serverError, setServerError] = useState<string | null>(null)
  const [submitting, setSubmitting] = useState(false)

  function updateField<K extends keyof LeaveFormValues>(
    field: K,
    value: LeaveFormValues[K],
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

    const parsed = leaveFormSchema.safeParse(values)
    if (!parsed.success) {
      const errors: FieldErrors = {}
      for (const issue of parsed.error.issues) {
        const key = issue.path[0] as keyof LeaveFormValues | undefined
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
      const res = await createLeaveRequest(toLeaveMutationInput(parsed.data))
      if (res.error || !res.data) {
        setServerError(res.error ?? 'Failed to submit leave request.')
        return
      }
      onCreated(res.data)
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <Dialog
      open
      onClose={onClose}
      title={
        values.leaveType === 'COMP_OFF'
          ? 'Submit Comp-Off Request'
          : 'Submit Leave Request'
      }
      description="Create a planned leave or comp-off request in Supabase for manager approval."
      footer={
        <>
          <Button variant="outline" onClick={onClose} disabled={submitting}>
            Cancel
          </Button>
          <Button
            type="submit"
            form="leave-form"
            variant="primary"
            isLoading={submitting}
          >
            Submit Request
          </Button>
        </>
      }
    >
      <form
        id="leave-form"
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
            label="Employee"
            htmlFor="leave-employee"
            error={fieldErrors.employeeId}
            required
          >
            <SelectInput
              id="leave-employee"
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

          <FormField
            label="Leave Type"
            htmlFor="leave-type"
            error={fieldErrors.leaveType}
            required
          >
            <SelectInput
              id="leave-type"
              value={values.leaveType}
              onChange={(e) =>
                updateField(
                  'leaveType',
                  e.target.value as LeaveFormValues['leaveType'],
                )
              }
            >
              <option value="ANNUAL">Planned / Annual Leave</option>
              <option value="CASUAL">Casual Leave</option>
              <option value="SICK">Sick Leave</option>
              <option value="COMP_OFF">Comp-Off Request</option>
              <option value="UNPAID">Unpaid Leave</option>
            </SelectInput>
          </FormField>
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <FormField
            label="Start Date"
            htmlFor="leave-start"
            error={fieldErrors.startDate}
            required
          >
            <TextInput
              id="leave-start"
              type="date"
              value={values.startDate}
              onChange={(e) => updateField('startDate', e.target.value)}
            />
          </FormField>

          <FormField
            label="End Date"
            htmlFor="leave-end"
            error={fieldErrors.endDate}
            required
          >
            <TextInput
              id="leave-end"
              type="date"
              value={values.endDate}
              onChange={(e) => updateField('endDate', e.target.value)}
            />
          </FormField>
        </div>

        <FormField label="Reason" htmlFor="leave-reason" error={fieldErrors.reason}>
          <TextareaInput
            id="leave-reason"
            rows={2}
            value={values.reason}
            onChange={(e) => updateField('reason', e.target.value)}
            placeholder="Planned time off or comp-off against Sunday/holiday work..."
          />
        </FormField>
      </form>
    </Dialog>
  )
}

export function LeaveFormDialog({
  open,
  defaultLeaveType,
  employees,
  onClose,
  onCreated,
}: LeaveFormDialogProps) {
  if (!open) return null

  return (
    <LeaveFormBody
      key={defaultLeaveType ?? 'ANNUAL'}
      defaultLeaveType={defaultLeaveType}
      employees={employees}
      onClose={onClose}
      onCreated={onCreated}
    />
  )
}
