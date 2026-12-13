import { useState } from 'react'
import { Button } from '../../components/ui/Button'
import { Dialog } from '../../components/ui/Dialog'
import { setBrandStatus, type BrandSummary } from '../../services/brandService'

interface BrandStatusDialogProps {
  brand: BrandSummary | null
  onClose: () => void
  onUpdated: (brand: BrandSummary) => void
}

export function BrandStatusDialog({
  brand,
  onClose,
  onUpdated,
}: BrandStatusDialogProps) {
  const [submitting, setSubmitting] = useState(false)
  const [errorMessage, setErrorMessage] = useState<string | null>(null)

  if (!brand) return null

  const isDeactivating = brand.status === 'active'
  const nextStatus = isDeactivating ? 'inactive' : 'active'

  async function handleConfirm() {
    if (!brand) return
    setErrorMessage(null)
    setSubmitting(true)
    try {
      const res = await setBrandStatus(brand.id, nextStatus)
      if (res.error || !res.data) {
        setErrorMessage(res.error ?? 'Failed to update brand status.')
        return
      }
      onUpdated(res.data)
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <Dialog
      open={Boolean(brand)}
      onClose={onClose}
      title={isDeactivating ? 'Deactivate Brand' : 'Activate Brand'}
      description={
        isDeactivating
          ? `Deactivating ${brand.name} marks it inactive while preserving historical processes and rosters.`
          : `Activating ${brand.name} makes it eligible for process staffing and rostering.`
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
            {isDeactivating ? 'Deactivate Brand' : 'Activate Brand'}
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
          Brand: <strong className="text-slate-900">{brand.name}</strong>
        </p>
      </div>
    </Dialog>
  )
}
