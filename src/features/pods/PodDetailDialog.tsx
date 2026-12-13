import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { Building2, Pencil, UserMinus, UserPlus, Users } from 'lucide-react'
import { AlertBanner } from '../../components/ui/AlertBanner'
import { Button } from '../../components/ui/Button'
import { Dialog } from '../../components/ui/Dialog'
import { SelectInput } from '../../components/ui/FormFields'
import { LoadingState } from '../../components/ui/LoadingState'
import { StatusBadge } from '../../components/ui/StatusBadge'
import type { EmployeeRecord } from '../../services/employeeService'
import {
  addEmployeesToPod,
  getPodDetail,
  removeEmployeeFromPod,
  type PodDetailData,
  type PodSummary,
} from '../../services/podService'

interface PodDetailDialogProps {
  podId: string | null
  allEmployees: readonly EmployeeRecord[]
  onClose: () => void
  onEdit: (pod: PodSummary) => void
  onMembersChanged: () => void
}

function PodDetailBody({
  podId,
  allEmployees,
  onClose,
  onEdit,
  onMembersChanged,
}: {
  podId: string
  allEmployees: readonly EmployeeRecord[]
  onClose: () => void
  onEdit: (pod: PodSummary) => void
  onMembersChanged: () => void
}) {
  const [detail, setDetail] = useState<PodDetailData | null>(null)
  const [loading, setLoading] = useState(true)
  const [errorMessage, setErrorMessage] = useState<string | null>(null)
  const [selectedEmployeeId, setSelectedEmployeeId] = useState('')
  const [mutating, setMutating] = useState(false)

  async function reloadDetail() {
    setLoading(true)
    setErrorMessage(null)
    const res = await getPodDetail(podId)
    if (res.error || !res.data) {
      setErrorMessage(res.error ?? 'Failed to load pod details.')
      setDetail(null)
    } else {
      setDetail(res.data)
    }
    setLoading(false)
  }

  useEffect(() => {
    let active = true

    async function fetchDetail() {
      const res = await getPodDetail(podId)
      if (!active) return
      if (res.error || !res.data) {
        setErrorMessage(res.error ?? 'Failed to load pod details.')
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
  }, [podId])

  const memberIds = new Set(detail?.members.map((m) => m.id) ?? [])
  const addableEmployees = allEmployees.filter(
    (emp) => emp.status === 'active' && !memberIds.has(emp.id),
  )

  async function handleAddMember() {
    if (!selectedEmployeeId) return
    setMutating(true)
    setErrorMessage(null)
    const res = await addEmployeesToPod(podId, [selectedEmployeeId])
    if (res.error) {
      setErrorMessage(res.error)
      setMutating(false)
      return
    }
    setSelectedEmployeeId('')
    await reloadDetail()
    onMembersChanged()
    setMutating(false)
  }

  async function handleRemoveMember(employeeId: string) {
    setMutating(true)
    setErrorMessage(null)
    const res = await removeEmployeeFromPod(employeeId)
    if (res.error) {
      setErrorMessage(res.error)
      setMutating(false)
      return
    }
    await reloadDetail()
    onMembersChanged()
    setMutating(false)
  }

  return (
    <Dialog
      open
      onClose={onClose}
      maxWidthClass="max-w-2xl"
      title={detail ? detail.pod.name : 'Pod Details'}
      description={
        detail
          ? `Lead: ${detail.pod.leadName ?? 'Unassigned'} · ${detail.members.length} employees · ${detail.brands.length} brands`
          : 'Loading pod relationships from Supabase'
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
                onEdit(detail.pod)
              }}
            >
              Edit Pod
            </Button>
          )}
        </>
      }
    >
      {loading ? (
        <LoadingState label="Loading pod members and brands..." />
      ) : errorMessage && !detail ? (
        <AlertBanner tone="error" message={errorMessage} />
      ) : detail ? (
        <div className="space-y-5">
          {errorMessage && <AlertBanner tone="error" message={errorMessage} />}

          {detail.pod.description && (
            <p className="rounded-lg border border-slate-100 bg-slate-50 px-3.5 py-2.5 text-xs text-slate-600">
              {detail.pod.description}
            </p>
          )}

          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="flex items-center gap-1.5 text-xs font-semibold tracking-wider text-slate-600 uppercase">
                <Users className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Pod Members ({detail.members.length})</span>
              </h3>
            </div>

            <div className="flex flex-col gap-2 sm:flex-row">
              <SelectInput
                value={selectedEmployeeId}
                onChange={(e) => setSelectedEmployeeId(e.target.value)}
                aria-label="Select employee to add to pod"
                className="flex-1"
              >
                <option value="">Select employee to add to this pod...</option>
                {addableEmployees.map((emp) => (
                  <option key={emp.id} value={emp.id}>
                    {emp.fullName} ({emp.employeeCode})
                    {emp.podName ? ` — currently in ${emp.podName}` : ''}
                  </option>
                ))}
              </SelectInput>
              <Button
                variant="outline"
                leftIcon={UserPlus}
                disabled={!selectedEmployeeId}
                isLoading={mutating}
                onClick={() => void handleAddMember()}
              >
                Add to Pod
              </Button>
            </div>

            {detail.members.length === 0 ? (
              <p className="rounded-lg border border-dashed border-slate-200 px-4 py-4 text-center text-xs text-slate-500">
                No employees are assigned to this pod yet.
              </p>
            ) : (
              <div className="divide-y divide-slate-100 rounded-lg border border-slate-200">
                {detail.members.map((member) => (
                  <div
                    key={member.id}
                    className="flex items-center justify-between gap-3 px-3.5 py-2.5"
                  >
                    <div>
                      <Link
                        to={`/employees/${member.id}`}
                        onClick={onClose}
                        className="text-sm font-medium text-slate-900 hover:text-indigo-600"
                      >
                        {member.fullName}
                      </Link>
                      <p className="text-xs text-slate-500">
                        {member.employeeCode} · {member.roleTitle}
                      </p>
                    </div>
                    <div className="flex items-center gap-2">
                      {detail.pod.leadEmployeeId === member.id && (
                        <StatusBadge label="Pod Lead" tone="info" />
                      )}
                      <Button
                        variant="ghost"
                        size="sm"
                        leftIcon={UserMinus}
                        disabled={mutating}
                        onClick={() => void handleRemoveMember(member.id)}
                        aria-label={`Remove ${member.fullName} from pod`}
                      >
                        Remove
                      </Button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="space-y-2">
            <h3 className="flex items-center gap-1.5 text-xs font-semibold tracking-wider text-slate-600 uppercase">
              <Building2 className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Linked Brands ({detail.brands.length})</span>
            </h3>
            {detail.brands.length === 0 ? (
              <p className="rounded-lg border border-dashed border-slate-200 px-4 py-4 text-center text-xs text-slate-500">
                No brands linked to this pod yet.
              </p>
            ) : (
              <div className="flex flex-wrap gap-2">
                {detail.brands.map((brand) => (
                  <div
                    key={brand.id}
                    className="flex items-center gap-2 rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs"
                  >
                    <span className="font-medium text-slate-900">
                      {brand.name}
                    </span>
                    <StatusBadge
                      label={brand.status}
                      tone={brand.status === 'active' ? 'success' : 'neutral'}
                    />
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

export function PodDetailDialog({
  podId,
  allEmployees,
  onClose,
  onEdit,
  onMembersChanged,
}: PodDetailDialogProps) {
  if (!podId) return null

  return (
    <PodDetailBody
      key={podId}
      podId={podId}
      allEmployees={allEmployees}
      onClose={onClose}
      onEdit={onEdit}
      onMembersChanged={onMembersChanged}
    />
  )
}
