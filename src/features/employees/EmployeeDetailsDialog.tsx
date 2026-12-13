import { Link } from 'react-router-dom'
import { ExternalLink, Mail, Pencil, Phone, Layers, User } from 'lucide-react'
import { Button } from '../../components/ui/Button'
import { Dialog } from '../../components/ui/Dialog'
import { StatusBadge } from '../../components/ui/StatusBadge'
import type { EmployeeRecord } from '../../services/employeeService'

interface EmployeeDetailsDialogProps {
  employee: EmployeeRecord | null
  onClose: () => void
  onEdit: (employee: EmployeeRecord) => void
}

export function EmployeeDetailsDialog({
  employee,
  onClose,
  onEdit,
}: EmployeeDetailsDialogProps) {
  if (!employee) return null

  return (
    <Dialog
      open={Boolean(employee)}
      onClose={onClose}
      title={employee.fullName}
      description={`${employee.employeeCode} · ${employee.roleTitle}`}
      footer={
        <>
          <Button variant="outline" onClick={onClose}>
            Close
          </Button>
          <Button
            variant="outline"
            leftIcon={Pencil}
            onClick={() => {
              onClose()
              onEdit(employee)
            }}
          >
            Edit
          </Button>
          <Link to={`/employees/${employee.id}`} onClick={onClose}>
            <Button variant="primary" rightIcon={ExternalLink}>
              Open Full Profile
            </Button>
          </Link>
        </>
      }
    >
      <div className="space-y-4">
        <div className="flex items-center justify-between rounded-lg border border-slate-100 bg-slate-50 px-3.5 py-2.5">
          <span className="text-xs font-medium text-slate-600">
            Employment Status
          </span>
          <StatusBadge
            label={employee.status === 'active' ? 'Active' : 'Inactive'}
            tone={employee.status === 'active' ? 'success' : 'neutral'}
            dot
          />
        </div>

        <dl className="grid gap-3 text-sm sm:grid-cols-2">
          <div className="rounded-lg border border-slate-100 p-3">
            <dt className="flex items-center gap-1.5 text-xs font-medium text-slate-500">
              <Mail className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Email</span>
            </dt>
            <dd className="mt-1 truncate font-medium text-slate-900">
              {employee.email}
            </dd>
          </div>

          <div className="rounded-lg border border-slate-100 p-3">
            <dt className="flex items-center gap-1.5 text-xs font-medium text-slate-500">
              <Phone className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Phone</span>
            </dt>
            <dd className="mt-1 font-medium text-slate-900">
              {employee.phone ?? 'Not provided'}
            </dd>
          </div>

          <div className="rounded-lg border border-slate-100 p-3">
            <dt className="flex items-center gap-1.5 text-xs font-medium text-slate-500">
              <Layers className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Assigned Pod</span>
            </dt>
            <dd className="mt-1 font-medium text-slate-900">
              {employee.podName ?? 'Unassigned'}
            </dd>
          </div>

          <div className="rounded-lg border border-slate-100 p-3">
            <dt className="flex items-center gap-1.5 text-xs font-medium text-slate-500">
              <User className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Role Title</span>
            </dt>
            <dd className="mt-1 font-medium text-slate-900">
              {employee.roleTitle}
            </dd>
          </div>
        </dl>
      </div>
    </Dialog>
  )
}
