import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { Pencil, Users, Workflow } from 'lucide-react'
import { AlertBanner } from '../../components/ui/AlertBanner'
import { Button } from '../../components/ui/Button'
import { Dialog } from '../../components/ui/Dialog'
import { LoadingState } from '../../components/ui/LoadingState'
import { StatusBadge } from '../../components/ui/StatusBadge'
import {
  getBrandDetail,
  type BrandDetailData,
  type BrandSummary,
} from '../../services/brandService'

interface BrandDetailDialogProps {
  brandId: string | null
  onClose: () => void
  onEdit: (brand: BrandSummary) => void
}

function BrandDetailBody({
  brandId,
  onClose,
  onEdit,
}: {
  brandId: string
  onClose: () => void
  onEdit: (brand: BrandSummary) => void
}) {
  const [detail, setDetail] = useState<BrandDetailData | null>(null)
  const [loading, setLoading] = useState(true)
  const [errorMessage, setErrorMessage] = useState<string | null>(null)

  useEffect(() => {
    let active = true

    async function fetchDetail() {
      const res = await getBrandDetail(brandId)
      if (!active) return
      if (res.error || !res.data) {
        setErrorMessage(res.error ?? 'Failed to load brand details.')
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
  }, [brandId])

  return (
    <Dialog
      open
      onClose={onClose}
      maxWidthClass="max-w-3xl"
      title={detail ? detail.brand.name : 'Brand Details'}
      description={
        detail
          ? `${detail.brand.category ?? 'D2C Brand'} · Pod: ${detail.brand.podName ?? 'Unassigned'} · ${
              detail.brand.resourceMode === 'single_resource'
                ? 'Single-Resource'
                : 'Multi-Resource'
            }`
          : 'Loading brand processes and assigned employees'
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
                onEdit(detail.brand)
              }}
            >
              Edit Brand
            </Button>
          )}
        </>
      }
    >
      {loading ? (
        <LoadingState label="Loading brand processes and assigned staff..." />
      ) : errorMessage ? (
        <AlertBanner tone="error" message={errorMessage} />
      ) : detail ? (
        <div className="space-y-6">
          <div className="space-y-2.5">
            <h3 className="flex items-center gap-1.5 text-xs font-semibold tracking-wider text-slate-600 uppercase">
              <Workflow className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Processes Handled ({detail.processes.length})</span>
            </h3>
            {detail.processes.length === 0 ? (
              <p className="rounded-lg border border-dashed border-slate-200 px-4 py-4 text-center text-xs text-slate-500">
                No processes configured for this brand yet.
              </p>
            ) : (
              <div className="divide-y divide-slate-100 rounded-lg border border-slate-200">
                {detail.processes.map((proc) => (
                  <div
                    key={proc.id}
                    className="flex items-center justify-between gap-3 px-4 py-2.5"
                  >
                    <div>
                      <p className="text-sm font-medium text-slate-900">
                        {proc.name}
                      </p>
                      {proc.description && (
                        <p className="text-xs text-slate-500">
                          {proc.description}
                        </p>
                      )}
                    </div>
                    <div className="flex items-center gap-2">
                      <StatusBadge label={proc.processType} tone="info" />
                      <StatusBadge
                        label={proc.status === 'active' ? 'Active' : 'Inactive'}
                        tone={proc.status === 'active' ? 'success' : 'neutral'}
                        dot
                      />
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="space-y-2.5">
            <h3 className="flex items-center gap-1.5 text-xs font-semibold tracking-wider text-slate-600 uppercase">
              <Users className="h-3.5 w-3.5" aria-hidden="true" />
              <span>
                Assigned Employees ({detail.assignedEmployees.length} assignments)
              </span>
            </h3>
            {detail.assignedEmployees.length === 0 ? (
              <p className="rounded-lg border border-dashed border-slate-200 px-4 py-4 text-center text-xs text-slate-500">
                No employees are currently assigned to this brand.
              </p>
            ) : (
              <div className="divide-y divide-slate-100 rounded-lg border border-slate-200">
                {detail.assignedEmployees.map((item) => (
                  <div
                    key={item.assignmentId}
                    className="flex flex-wrap items-center justify-between gap-3 px-4 py-2.5"
                  >
                    <div>
                      <Link
                        to={`/employees/${item.employeeId}`}
                        onClick={onClose}
                        className="text-sm font-medium text-slate-900 hover:text-indigo-600"
                      >
                        {item.fullName}
                      </Link>
                      <p className="text-xs text-slate-500">
                        {item.employeeCode} · {item.processName} ·{' '}
                        {item.effectiveFrom} → {item.effectiveTo ?? 'Ongoing'}
                      </p>
                    </div>
                    <div className="flex items-center gap-2">
                      <StatusBadge
                        label={item.isPrimary ? 'Primary' : 'Cross-Trained'}
                        tone={item.isPrimary ? 'info' : 'neutral'}
                      />
                      <StatusBadge
                        label={`${Math.round(item.allocationWeight * 100)}%`}
                        tone="neutral"
                      />
                      <StatusBadge
                        label={item.status === 'active' ? 'Active' : 'Inactive'}
                        tone={item.status === 'active' ? 'success' : 'neutral'}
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

export function BrandDetailDialog({
  brandId,
  onClose,
  onEdit,
}: BrandDetailDialogProps) {
  if (!brandId) return null

  return (
    <BrandDetailBody
      key={brandId}
      brandId={brandId}
      onClose={onClose}
      onEdit={onEdit}
    />
  )
}
