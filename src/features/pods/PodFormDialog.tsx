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
  createPod,
  updatePod,
  type PodSummary,
} from '../../services/podService'
import { podFormSchema, toPodMutationInput, type PodFormValues } from './podSchema'

interface PodFormDialogProps {
  open: boolean
  mode: 'create' | 'edit'
  initialPod?: PodSummary | null
  employees: readonly EmployeeRecord[]
  onClose: () => void
  onSaved: (pod: PodSummary, mode: 'create' | 'edit') => void
}

type FieldErrors = Partial<Record<keyof PodFormValues, string>>

function buildInitialValues(pod?: PodSummary | null): PodFormValues {
  if (!pod) {
    return {
      name: '',
      description: '',
      leadEmployeeId: '',
      status: 'active',
    }
  }

  return {
    name: pod.name,
    description: pod.description ?? '',
    leadEmployeeId: pod.leadEmployeeId ?? '',
    status: pod.status,
  }
}

function PodFormBody({
  mode,
  initialPod,
  employees,
  onClose,
  onSaved,
}: Omit<PodFormDialogProps, 'open'>) {
  const [values, setValues] = useState<PodFormValues>(() =>
    buildInitialValues(initialPod),
  )
  const [selectedMemberIds, setSelectedMemberIds] = useState<string[]>([])
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({})
  const [serverError, setServerError] = useState<string | null>(null)
  const [submitting, setSubmitting] = useState(false)

  const activeEmployees = employees.filter((emp) => emp.status === 'active')

  function updateField<K extends keyof PodFormValues>(
    field: K,
    value: PodFormValues[K],
  ) {
    setValues((prev) => ({ ...prev, [field]: value }))
    setFieldErrors((prev) => {
      if (!prev[field]) return prev
      const next = { ...prev }
      delete next[field]
      return next
    })
  }

  function toggleMember(employeeId: string) {
    setSelectedMemberIds((prev) =>
      prev.includes(employeeId)
        ? prev.filter((id) => id !== employeeId)
        : [...prev, employeeId],
    )
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setServerError(null)

    const parsed = podFormSchema.safeParse(values)
    if (!parsed.success) {
      const errors: FieldErrors = {}
      for (const issue of parsed.error.issues) {
        const key = issue.path[0] as keyof PodFormValues | undefined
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
      const payload = toPodMutationInput(parsed.data)
      const result =
        mode === 'create'
          ? await createPod(payload, selectedMemberIds)
          : await updatePod(initialPod?.id ?? '', payload)

      if (result.error || !result.data) {
        setServerError(result.error ?? 'Failed to save pod.')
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
      title={mode === 'create' ? 'Create Pod' : 'Edit Pod'}
      description={
        mode === 'create'
          ? 'Create an operational pod, assign a pod lead, and add initial employees.'
          : 'Update pod name, description, pod lead, or active status.'
      }
      footer={
        <>
          <Button variant="outline" onClick={onClose} disabled={submitting}>
            Cancel
          </Button>
          <Button
            type="submit"
            form="pod-form"
            variant="primary"
            isLoading={submitting}
          >
            {mode === 'create' ? 'Create Pod' : 'Save Changes'}
          </Button>
        </>
      }
    >
      <form
        id="pod-form"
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
          label="Pod Name"
          htmlFor="pod-name"
          error={fieldErrors.name}
          required
        >
          <TextInput
            id="pod-name"
            value={values.name}
            onChange={(e) => updateField('name', e.target.value)}
            placeholder="e.g., Beauty & Personal Care Pod"
          />
        </FormField>

        <div className="grid gap-4 sm:grid-cols-2">
          <FormField
            label="Pod Lead"
            htmlFor="pod-lead"
            error={fieldErrors.leadEmployeeId}
          >
            <SelectInput
              id="pod-lead"
              value={values.leadEmployeeId}
              onChange={(e) => updateField('leadEmployeeId', e.target.value)}
            >
              <option value="">No lead assigned</option>
              {activeEmployees.map((emp) => (
                <option key={emp.id} value={emp.id}>
                  {emp.fullName} ({emp.employeeCode})
                </option>
              ))}
            </SelectInput>
          </FormField>

          <FormField
            label="Status"
            htmlFor="pod-status"
            error={fieldErrors.status}
            required
          >
            <SelectInput
              id="pod-status"
              value={values.status}
              onChange={(e) =>
                updateField('status', e.target.value as PodFormValues['status'])
              }
            >
              <option value="active">Active</option>
              <option value="inactive">Inactive</option>
            </SelectInput>
          </FormField>
        </div>

        <FormField
          label="Description"
          htmlFor="pod-description"
          error={fieldErrors.description}
        >
          <TextareaInput
            id="pod-description"
            rows={2}
            value={values.description}
            onChange={(e) => updateField('description', e.target.value)}
            placeholder="Operational scope and brand coverage notes..."
          />
        </FormField>

        {mode === 'create' && activeEmployees.length > 0 && (
          <div className="space-y-2">
            <p className="text-xs font-medium text-slate-700">
              Add Employees to Pod (Optional)
            </p>
            <div className="max-h-36 space-y-1.5 overflow-y-auto rounded-lg border border-slate-200 p-2.5">
              {activeEmployees.map((emp) => (
                <label
                  key={emp.id}
                  className="flex cursor-pointer items-center justify-between gap-2 rounded px-2 py-1 text-xs hover:bg-slate-50"
                >
                  <span className="flex items-center gap-2">
                    <input
                      type="checkbox"
                      checked={selectedMemberIds.includes(emp.id)}
                      onChange={() => toggleMember(emp.id)}
                      className="rounded border-slate-300 text-indigo-600 focus:ring-indigo-500"
                    />
                    <span className="font-medium text-slate-800">
                      {emp.fullName}
                    </span>
                    <span className="text-slate-400">({emp.employeeCode})</span>
                  </span>
                  <span className="text-slate-400">
                    {emp.podName ?? 'Unassigned'}
                  </span>
                </label>
              ))}
            </div>
          </div>
        )}
      </form>
    </Dialog>
  )
}

export function PodFormDialog({
  open,
  mode,
  initialPod,
  employees,
  onClose,
  onSaved,
}: PodFormDialogProps) {
  if (!open) return null

  return (
    <PodFormBody
      key={`${mode}-${initialPod?.id ?? 'new'}`}
      mode={mode}
      initialPod={initialPod}
      employees={employees}
      onClose={onClose}
      onSaved={onSaved}
    />
  )
}
