import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { Pencil, Users } from 'lucide-react'
import { AlertBanner } from '../../components/ui/AlertBanner'
import { Button } from '../../components/ui/Button'
import { Dialog } from '../../components/ui/Dialog'
import { LoadingState } from '../../components/ui/LoadingState'
import { StatusBadge } from '../../components/ui/StatusBadge'
import {
  getProcessDetail,
  type ProcessDetailData,
  type ProcessSummary,
} from '../../services/processService'

interface ProcessDetailDialogProps {
  processId: string | null
  onClose: () => void
  onEdit: (process: ProcessSummary) => void
}

function ProcessDetailBody({
  processId,
  onClose,
  onEdit,
}: {
  processId: string
  onClose: () => void
  onEdit: (process: ProcessSummary) => void
}) {
  const [detail, setDetail] = useState<ProcessDetailData | null>(null)
  const [loading, setLoading] = useState(true)
  const [errorMessage, setErrorMessage] = useState<string | null>(null)

  useEffect(() => {
    let active = true

    async function fetchDetail() {
      const res = await getProcessDetail(processId)
      if (!active) return
      if (res.error || !res.data) {
        setErrorMessage(res.error ?? 'Failed to load process details.')
        setDetail(null)
      } else {
        setErrorMessage(null)
        setDetail(res.data)
      }
      setLoading(false)
    }

    void fetchDetail()
    return () => {
      active = false
    }
  }, [processId])

  return (
    <Dialog
      open
      onClose={onClose}
      maxWidthClass="max-w-2xl"
      title={detail ? detail.process.name : 'Process Details'}
      description={
        detail
          ? `${detail.process.brandName} · Type: ${detail.process.processType}`
          : 'Loading process staffing details'
      }
      footer={
        <>
          <Button variant="outline" onClick={onClose}>
            Close
          </Button>
          {detail && (
            <Button
              variant="primary"
              leftIcon={Pencil}
              onClick={() => {
                onClose()
                onEdit(detail.process)
              }}
            >
              Edit Process
            </Button>
          )}
        </>
      }
    >
      {loading ? (
        <LoadingState label="Loading process details..." />
      ) : errorMessage ? (
        <AlertBanner tone="error" message={errorMessage} />
      ) : detail ? (
        <div className="space-y-4">
          {detail.process.description && (
            <p className="rounded-lg border border-slate-100 bg-slate-50 px-3.5 py-2.5 text-xs text-slate-600">
              {detail.process.description}
            </p>
          )}

          <div className="space-y-2">
            <h3 className="flex items-center gap-1.5 text-xs font-semibold tracking-wider text-slate-600 uppercase">
              <Users className="h-3.5 w-3.5" aria-hidden="true" />
              <span>
                Assigned Employees ({detail.assignedEmployees.length})
              </span>
            </h3>
            {detail.assignedEmployees.length === 0 ? (
              <p className="rounded-lg border border-dashed border-slate-200 px-4 py-4 text-center text-xs text-slate-500">
                No employees are assigned to this process yet.
              </p>
            ) : (
              <div className="divide-y divide-slate-100 rounded-lg border border-slate-200">
                {detail.assignedEmployees.map((emp) => (
                  <div
                    key={emp.assignmentId}
                    className="flex flex-wrap items-center justify-between gap-3 px-4 py-2.5"
                  >
                    <div>
                      <Link
                        to={`/employees/${emp.employeeId}`}
                        onClick={onClose}
                        className="text-sm font-medium text-slate-900 hover:text-indigo-600"
                      >
                        {emp.fullName}
                      </Link>
                      <p className="text-xs text-slate-500">
                        {emp.employeeCode} · {emp.roleTitle} ·{' '}
                        {emp.effectiveFrom} → {emp.effectiveTo ?? 'Ongoing'}
                      </p>
                    </div>
                    <div className="flex items-center gap-2">
                      <StatusBadge
                        label={emp.isPrimary ? 'Primary' : 'Shared'}
                        tone={emp.isPrimary ? 'info' : 'neutral'}
                      />
                      <StatusBadge
                        label={`${Math.round(emp.allocationWeight * 100)}%`}
                        tone="neutral"
                      />
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      ) : null}
    </Dialog>
  )
}

export function ProcessDetailDialog({
  processId,
  onClose,
  onEdit,
}: ProcessDetailDialogProps) {
  if (!processId) return null

  return (
    <ProcessDetailBody
      key={processId}
      processId={processId}
      onClose={onClose}
      onEdit={onEdit}
    />
  )
}
