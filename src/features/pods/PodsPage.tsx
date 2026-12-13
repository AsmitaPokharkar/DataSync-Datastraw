import { useCallback, useEffect, useMemo, useState } from 'react'
import { Eye, Layers, Pencil, Plus, RefreshCw, Search, Users } from 'lucide-react'
import { PageHeader } from '../../components/common/PageHeader'
import { AlertBanner } from '../../components/ui/AlertBanner'
import { Button } from '../../components/ui/Button'
import { Card, CardContent, StatCard } from '../../components/ui/Card'
import { DataTable, type TableColumn } from '../../components/ui/DataTable'
import { TextInput } from '../../components/ui/FormFields'
import { StatusBadge } from '../../components/ui/StatusBadge'
import { useDocumentTitle } from '../../hooks/useDocumentTitle'
import {
  listEmployees,
  type EmployeeRecord,
} from '../../services/employeeService'
import { listPodsWithStats, type PodSummary } from '../../services/podService'
import { PodDetailDialog } from './PodDetailDialog'
import { PodFormDialog } from './PodFormDialog'

export function PodsPage() {
  useDocumentTitle('Pods')

  const [pods, setPods] = useState<PodSummary[]>([])
  const [employees, setEmployees] = useState<EmployeeRecord[]>([])
  const [loading, setLoading] = useState(true)
  const [errorMessage, setErrorMessage] = useState<string | null>(null)
  const [successMessage, setSuccessMessage] = useState<string | null>(null)
  const [search, setSearch] = useState('')

  const [formState, setFormState] = useState<{
    open: boolean
    mode: 'create' | 'edit'
    pod: PodSummary | null
  }>({ open: false, mode: 'create', pod: null })
  const [detailPodId, setDetailPodId] = useState<string | null>(null)

  const refreshData = useCallback(async () => {
    setLoading(true)
    setErrorMessage(null)

    const [podsRes, employeesRes] = await Promise.all([
      listPodsWithStats(),
      listEmployees(),
    ])

    if (podsRes.error) {
      setErrorMessage(podsRes.error)
      setPods([])
    } else {
      setPods(podsRes.data ?? [])
    }

    if (!employeesRes.error && employeesRes.data) {
      setEmployees(employeesRes.data)
    }

    setLoading(false)
  }, [])

  useEffect(() => {
    let active = true

    async function fetchInitial() {
      const [podsRes, employeesRes] = await Promise.all([
        listPodsWithStats(),
        listEmployees(),
      ])

      if (!active) return

      if (podsRes.error) {
        setErrorMessage(podsRes.error)
        setPods([])
      } else {
        setErrorMessage(null)
        setPods(podsRes.data ?? [])
      }

      if (!employeesRes.error && employeesRes.data) {
        setEmployees(employeesRes.data)
      }

      setLoading(false)
    }

    void fetchInitial()
    return () => {
      active = false
    }
  }, [])

  const filteredPods = useMemo(() => {
    const q = search.trim().toLowerCase()
    if (!q) return pods
    return pods.filter(
      (pod) =>
        pod.name.toLowerCase().includes(q) ||
        (pod.leadName ?? '').toLowerCase().includes(q) ||
        (pod.description ?? '').toLowerCase().includes(q),
    )
  }, [pods, search])

  const columns: readonly TableColumn<PodSummary>[] = useMemo(
    () => [
      {
        key: 'name',
        header: 'Pod',
        render: (row) => (
          <div>
            <p className="font-medium text-slate-900">{row.name}</p>
            {row.description && (
              <p className="max-w-xs truncate text-xs text-slate-500">
                {row.description}
              </p>
            )}
          </div>
        ),
      },
      {
        key: 'lead',
        header: 'Pod Lead',
        render: (row) =>
          row.leadName ? (
            <span className="text-slate-800">{row.leadName}</span>
          ) : (
            <span className="text-xs text-slate-400">Unassigned</span>
          ),
      },
      {
        key: 'members',
        header: 'Employees',
        align: 'center',
        render: (row) => row.memberCount,
      },
      {
        key: 'brands',
        header: 'Brands',
        align: 'center',
        render: (row) => row.brandCount,
      },
      {
        key: 'status',
        header: 'Status',
        render: (row) => (
          <StatusBadge
            label={row.status === 'active' ? 'Active' : 'Inactive'}
            tone={row.status === 'active' ? 'success' : 'neutral'}
            dot
          />
        ),
      },
      {
        key: 'actions',
        header: 'Actions',
        align: 'right',
        render: (row) => (
          <div className="inline-flex items-center justify-end gap-1">
            <Button
              variant="ghost"
              size="sm"
              leftIcon={Eye}
              onClick={() => setDetailPodId(row.id)}
            >
              Manage
            </Button>
            <Button
              variant="ghost"
              size="sm"
              leftIcon={Pencil}
              onClick={() =>
                setFormState({ open: true, mode: 'edit', pod: row })
              }
            >
              Edit
            </Button>
          </div>
        ),
      },
    ],
    [],
  )

  return (
    <div className="space-y-6">
      <PageHeader
        title="Pods"
        description="Create operational pods, assign pod leads, and organize employees and brands in Supabase."
        badgeLabel="Supabase Live"
        actions={
          <>
            <Button
              variant="outline"
              leftIcon={RefreshCw}
              isLoading={loading}
              onClick={() => void refreshData()}
            >
              Refresh
            </Button>
            <Button
              variant="primary"
              leftIcon={Plus}
              onClick={() =>
                setFormState({ open: true, mode: 'create', pod: null })
              }
            >
              Create Pod
            </Button>
          </>
        }
      />

      {successMessage && (
        <AlertBanner
          tone="success"
          message={successMessage}
          onDismiss={() => setSuccessMessage(null)}
        />
      )}

      {errorMessage && (
        <AlertBanner
          tone="error"
          message={errorMessage}
          onRetry={() => void refreshData()}
        />
      )}

      <div className="grid gap-4 sm:grid-cols-3">
        <StatCard
          label="Total Pods"
          value={pods.length}
          helper="Operational groupings"
          icon={Layers}
          tone="indigo"
        />
        <StatCard
          label="Assigned Staff"
          value={pods.reduce((sum, pod) => sum + pod.memberCount, 0)}
          helper="Employees allocated to pods"
          icon={Users}
          tone="emerald"
        />
        <StatCard
          label="Active Pods"
          value={pods.filter((p) => p.status === 'active').length}
          helper="Ready for brand linking"
          icon={Layers}
          tone="slate"
        />
      </div>

      {filteredPods.length > 0 && (
        <div className="grid gap-4 md:grid-cols-3">
          {filteredPods.slice(0, 6).map((pod) => (
            <Card key={pod.id}>
              <CardContent className="space-y-3">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <h2 className="truncate text-sm font-semibold text-slate-900">
                      {pod.name}
                    </h2>
                    <p className="text-xs text-slate-500">
                      Lead: {pod.leadName ?? 'Unassigned'}
                    </p>
                  </div>
                  <StatusBadge
                    label={pod.status === 'active' ? 'Active' : 'Inactive'}
                    tone={pod.status === 'active' ? 'success' : 'neutral'}
                    dot
                  />
                </div>
                <div className="flex items-center justify-between border-t border-slate-100 pt-3 text-xs text-slate-600">
                  <span>
                    <strong className="text-slate-900">{pod.memberCount}</strong>{' '}
                    staff ·{' '}
                    <strong className="text-slate-900">{pod.brandCount}</strong>{' '}
                    brands
                  </span>
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => setDetailPodId(pod.id)}
                  >
                    Members
                  </Button>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      <div className="flex items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white p-4">
        <div className="relative w-full max-w-sm">
          <Search
            className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-400"
            aria-hidden="true"
          />
          <TextInput
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search pods or pod leads..."
            aria-label="Search pods"
            className="pl-9"
          />
        </div>
      </div>

      <DataTable
        columns={columns}
        data={filteredPods}
        rowKey={(row) => row.id}
        isLoading={loading}
        emptyTitle="No pods found"
        emptyDescription="Create an operational pod or adjust your search query."
        emptyAction={
          <Button
            variant="primary"
            size="sm"
            leftIcon={Plus}
            onClick={() =>
              setFormState({ open: true, mode: 'create', pod: null })
            }
          >
            Create Pod
          </Button>
        }
      />

      <PodFormDialog
        open={formState.open}
        mode={formState.mode}
        initialPod={formState.pod}
        employees={employees}
        onClose={() =>
          setFormState({ open: false, mode: 'create', pod: null })
        }
        onSaved={(savedPod, mode) => {
          setFormState({ open: false, mode: 'create', pod: null })
          setSuccessMessage(
            mode === 'create'
              ? `Pod "${savedPod.name}" created in Supabase.`
              : `Pod "${savedPod.name}" updated.`,
          )
          void refreshData()
        }}
      />

      <PodDetailDialog
        podId={detailPodId}
        allEmployees={employees}
        onClose={() => setDetailPodId(null)}
        onEdit={(pod) => setFormState({ open: true, mode: 'edit', pod })}
        onMembersChanged={() => void refreshData()}
      />
    </div>
  )
}
