import { Link } from 'react-router-dom'
import { Building2, Calendar, ExternalLink, Pencil, User, Workflow } from 'lucide-react'
import { Button } from '../../components/ui/Button'
import { Dialog } from '../../components/ui/Dialog'
import { StatusBadge } from '../../components/ui/StatusBadge'
import type { AssignmentRecord } from '../../services/assignmentService'

interface AssignmentDetailDialogProps {
  assignment: AssignmentRecord | null
  onClose: () => void
  onEdit: (assignment: AssignmentRecord) => void
}

export function AssignmentDetailDialog({
  assignment,
  onClose,
  onEdit,
}: AssignmentDetailDialogProps) {
  if (!assignment) return null

  return (
    <Dialog
      open={Boolean(assignment)}
      onClose={onClose}
      title={`${assignment.employeeName} · ${assignment.brandName}`}
      description={`${assignment.processName} (${assignment.processType})`}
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
              onEdit(assignment)
            }}
          >
            Edit Assignment
          </Button>
          <Link to={`/employees/${assignment.employeeId}`} onClick={onClose}>
            <Button variant="primary" rightIcon={ExternalLink}>
              Employee Profile
            </Button>
          </Link>
        </>
      }
    >
      <div className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-slate-100 bg-slate-50 px-3.5 py-2.5">
          <div className="flex items-center gap-2">
            <StatusBadge
              label={assignment.isPrimary ? 'Primary' : 'Cross-Trained'}
              tone={assignment.isPrimary ? 'info' : 'neutral'}
            />
            <StatusBadge
              label={`${Math.round(assignment.allocationWeight * 100)}% Weight`}
              tone="neutral"
            />
          </div>
          <StatusBadge
            label={assignment.status === 'active' ? 'Active' : 'Inactive'}
            tone={assignment.status === 'active' ? 'success' : 'neutral'}
            dot
          />
        </div>

        <dl className="grid gap-3 text-sm sm:grid-cols-2">
          <div className="rounded-lg border border-slate-100 p-3">
            <dt className="flex items-center gap-1.5 text-xs font-medium text-slate-500">
              <User className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Employee</span>
            </dt>
            <dd className="mt-1 font-medium text-slate-900">
              {assignment.employeeName} ({assignment.employeeCode})
            </dd>
          </div>

          <div className="rounded-lg border border-slate-100 p-3">
            <dt className="flex items-center gap-1.5 text-xs font-medium text-slate-500">
              <Building2 className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Brand</span>
            </dt>
            <dd className="mt-1 font-medium text-slate-900">
              {assignment.brandName}
            </dd>
          </div>

          <div className="rounded-lg border border-slate-100 p-3">
            <dt className="flex items-center gap-1.5 text-xs font-medium text-slate-500">
              <Workflow className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Process</span>
            </dt>
            <dd className="mt-1 font-medium text-slate-900">
              {assignment.processName} ({assignment.processType})
            </dd>
          </div>

          <div className="rounded-lg border border-slate-100 p-3">
            <dt className="flex items-center gap-1.5 text-xs font-medium text-slate-500">
              <Calendar className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Effective Dates</span>
            </dt>
            <dd className="mt-1 font-medium text-slate-900">
              {assignment.effectiveFrom} → {assignment.effectiveTo ?? 'Ongoing'}
            </dd>
          </div>
        </dl>
      </div>
    </Dialog>
  )
}
