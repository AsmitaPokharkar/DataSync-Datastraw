import { useState } from 'react'
import { Button } from '../../components/ui/Button'
import { Dialog } from '../../components/ui/Dialog'
import {
  setEmployeeStatus,
  type EmployeeRecord,
} from '../../services/employeeService'

interface DeactivateEmployeeDialogProps {
  employee: EmployeeRecord | null
  onClose: () => void
  onUpdated: (employee: EmployeeRecord) => void
}

export function DeactivateEmployeeDialog({
  employee,
  onClose,
  onUpdated,
}: DeactivateEmployeeDialogProps) {
  const [submitting, setSubmitting] = useState(false)
  const [errorMessage, setErrorMessage] = useState<string | null>(null)

  if (!employee) return null

  const isDeactivating = employee.status === 'active'
  const nextStatus = isDeactivating ? 'inactive' : 'active'

  async function handleConfirm() {
    if (!employee) return
    setErrorMessage(null)
    setSubmitting(true)
    try {
      const result = await setEmployeeStatus(employee.id, nextStatus)
      if (result.error || !result.data) {
        setErrorMessage(result.error ?? 'Failed to update employee status.')
        return
      }
      onUpdated(result.data)
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <Dialog
      open={Boolean(employee)}
      onClose={onClose}
      title={isDeactivating ? 'Deactivate Employee' : 'Reactivate Employee'}
      description={
        isDeactivating
          ? `Deactivating ${employee.fullName} marks their profile inactive in Supabase while preserving historical roster records.`
          : `Reactivating ${employee.fullName} restores eligibility for roster assignments.`
      }
      footer={
        <>
          <Button variant="outline" onClick={onClose} disabled={submitting}>
            Cancel
          </Button>
          <Button
            variant={isDeactivating ? 'danger' : 'primary'}
            isLoading={submitting}
            onClick={() => void handleConfirm()}
          >
            {isDeactivating ? 'Deactivate Employee' : 'Reactivate Employee'}
          </Button>
        </>
      }
    >
      <div className="space-y-3 text-sm text-slate-600">
        {errorMessage && (
          <div
            role="alert"
            className="rounded-lg border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs text-rose-800"
          >
            {errorMessage}
          </div>
        )}
        <p>
          Employee: <strong className="text-slate-900">{employee.fullName}</strong>{' '}
          ({employee.employeeCode})
        </p>
      </div>
    </Dialog>
  )
}
