import { useCallback, useEffect, useMemo, useState } from 'react'
import {
  Building2,
  Eye,
  Pencil,
  Plus,
  Power,
  RefreshCw,
  Search,
  Users,
  Workflow,
} from 'lucide-react'
import { PageHeader } from '../../components/common/PageHeader'
import { AlertBanner } from '../../components/ui/AlertBanner'
import { Button } from '../../components/ui/Button'
import { StatCard } from '../../components/ui/Card'
import { DataTable, type TableColumn } from '../../components/ui/DataTable'
import { SelectInput, TextInput } from '../../components/ui/FormFields'
import { StatusBadge } from '../../components/ui/StatusBadge'
import { useDocumentTitle } from '../../hooks/useDocumentTitle'
import { listBrands, type BrandSummary } from '../../services/brandService'
import { listPods, type PodOption } from '../../services/employeeService'
import type { DbBrandResourceMode, DbEntityStatus } from '../../types'
import { BrandDetailDialog } from './BrandDetailDialog'
import { BrandFormDialog } from './BrandFormDialog'
import { BrandStatusDialog } from './BrandStatusDialog'

export function BrandsPage() {
  useDocumentTitle('Brands')

  const [brands, setBrands] = useState<BrandSummary[]>([])
  const [pods, setPods] = useState<PodOption[]>([])
  const [loading, setLoading] = useState(true)
  const [errorMessage, setErrorMessage] = useState<string | null>(null)
  const [successMessage, setSuccessMessage] = useState<string | null>(null)

  const [search, setSearch] = useState('')
  const [modeFilter, setModeFilter] = useState<'all' | DbBrandResourceMode>('all')
  const [statusFilter, setStatusFilter] = useState<'all' | DbEntityStatus>('all')

  const [formState, setFormState] = useState<{
    open: boolean
    mode: 'create' | 'edit'
    brand: BrandSummary | null
  }>({ open: false, mode: 'create', brand: null })
  const [detailBrandId, setDetailBrandId] = useState<string | null>(null)
  const [statusTargetBrand, setStatusTargetBrand] =
    useState<BrandSummary | null>(null)

  const refreshData = useCallback(async () => {
    setLoading(true)
    setErrorMessage(null)

    const [brandsRes, podsRes] = await Promise.all([listBrands(), listPods()])

    if (brandsRes.error) {
      setErrorMessage(brandsRes.error)
      setBrands([])
    } else {
      setBrands(brandsRes.data ?? [])
    }

    if (!podsRes.error && podsRes.data) {
      setPods(podsRes.data)
    }

    setLoading(false)
  }, [])

  useEffect(() => {
    let active = true

    async function fetchInitial() {
      const [brandsRes, podsRes] = await Promise.all([listBrands(), listPods()])
      if (!active) return

      if (brandsRes.error) {
        setErrorMessage(brandsRes.error)
        setBrands([])
      } else {
        setErrorMessage(null)
        setBrands(brandsRes.data ?? [])
      }

      if (!podsRes.error && podsRes.data) {
        setPods(podsRes.data)
      }

      setLoading(false)
    }

    void fetchInitial()
    return () => {
      active = false
    }
  }, [])

  const filteredBrands = useMemo(() => {
    const q = search.trim().toLowerCase()
    return brands.filter((brand) => {
      const matchesMode =
        modeFilter === 'all' || brand.resourceMode === modeFilter
      const matchesStatus =
        statusFilter === 'all' || brand.status === statusFilter
      const matchesQuery =
        !q ||
        brand.name.toLowerCase().includes(q) ||
        (brand.category ?? '').toLowerCase().includes(q) ||
        (brand.podName ?? '').toLowerCase().includes(q)
      return matchesMode && matchesStatus && matchesQuery
    })
  }, [brands, search, modeFilter, statusFilter])

  const columns: readonly TableColumn<BrandSummary>[] = useMemo(
    () => [
      {
        key: 'brand',
        header: 'Brand Account',
        render: (row) => (
          <div>
            <p className="font-medium text-slate-900">{row.name}</p>
            <p className="text-xs text-slate-500">
              {row.category ?? 'Uncategorized'}
            </p>
          </div>
        ),
      },
      {
        key: 'pod',
        header: 'Pod',
        render: (row) =>
          row.podName ?? <span className="text-xs text-slate-400">Unassigned</span>,
      },
      {
        key: 'mode',
        header: 'Resource Mode',
        render: (row) => (
          <StatusBadge
            label={
              row.resourceMode === 'multi_resource'
                ? 'Multi-Resource'
                : 'Single-Resource'
            }
            tone={row.resourceMode === 'multi_resource' ? 'info' : 'neutral'}
          />
        ),
      },
      {
        key: 'processes',
        header: 'Processes',
        align: 'center',
        render: (row) => row.processCount,
      },
      {
        key: 'employees',
        header: 'Assigned Staff',
        align: 'center',
        render: (row) => row.assignedEmployeeCount,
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
              onClick={() => setDetailBrandId(row.id)}
            >
              Details
            </Button>
            <Button
              variant="ghost"
              size="sm"
              leftIcon={Pencil}
              onClick={() =>
                setFormState({ open: true, mode: 'edit', brand: row })
              }
            >
              Edit
            </Button>
            <Button
              variant="ghost"
              size="sm"
              leftIcon={Power}
              onClick={() => setStatusTargetBrand(row)}
            >
              {row.status === 'active' ? 'Deactivate' : 'Activate'}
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
        title="D2C Brands"
        description="Manage D2C brand accounts, activation status, handled processes, and assigned employees in Supabase."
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
                setFormState({ open: true, mode: 'create', brand: null })
              }
            >
              Add Brand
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
          label="Total Brands"
          value={brands.length}
          helper={`${brands.filter((b) => b.status === 'active').length} active`}
          icon={Building2}
          tone="indigo"
        />
        <StatCard
          label="Handled Processes"
          value={brands.reduce((sum, b) => sum + b.processCount, 0)}
          helper="Across all brands"
          icon={Workflow}
          tone="emerald"
        />
        <StatCard
          label="Active Brand Assignments"
          value={brands.reduce((sum, b) => sum + b.assignedEmployeeCount, 0)}
          helper="Employee-brand allocations"
          icon={Users}
          tone="slate"
        />
      </div>

      <div className="flex flex-col gap-3 rounded-xl border border-slate-200 bg-white p-4 md:flex-row md:items-center md:justify-between">
        <div className="relative flex-1 md:max-w-sm">
          <Search
            className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-400"
            aria-hidden="true"
          />
          <TextInput
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search brand, category, or pod..."
            aria-label="Search brands"
            className="pl-9"
          />
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <SelectInput
            value={modeFilter}
            onChange={(e) =>
              setModeFilter(e.target.value as 'all' | DbBrandResourceMode)
            }
            aria-label="Filter by resource mode"
            className="w-48"
          >
            <option value="all">All Resource Modes</option>
            <option value="multi_resource">Multi-Resource</option>
            <option value="single_resource">Single-Resource</option>
          </SelectInput>

          <SelectInput
            value={statusFilter}
            onChange={(e) =>
              setStatusFilter(e.target.value as 'all' | DbEntityStatus)
            }
            aria-label="Filter by brand status"
            className="w-40"
          >
            <option value="all">All Statuses</option>
            <option value="active">Active Only</option>
            <option value="inactive">Inactive Only</option>
          </SelectInput>
        </div>
      </div>

      <DataTable
        columns={columns}
        data={filteredBrands}
        rowKey={(row) => row.id}
        isLoading={loading}
        emptyTitle="No brands found"
        emptyDescription="Add a D2C brand or adjust your search and filter criteria."
        emptyAction={
          <Button
            variant="primary"
            size="sm"
            leftIcon={Plus}
            onClick={() =>
              setFormState({ open: true, mode: 'create', brand: null })
            }
          >
            Add Brand
          </Button>
        }
      />

      <BrandFormDialog
        open={formState.open}
        mode={formState.mode}
        initialBrand={formState.brand}
        pods={pods}
        onClose={() =>
          setFormState({ open: false, mode: 'create', brand: null })
        }
        onSaved={(saved, mode) => {
          setFormState({ open: false, mode: 'create', brand: null })
          setSuccessMessage(
            mode === 'create'
              ? `Brand "${saved.name}" created in Supabase.`
              : `Brand "${saved.name}" updated.`,
          )
          void refreshData()
        }}
      />

      <BrandDetailDialog
        brandId={detailBrandId}
        onClose={() => setDetailBrandId(null)}
        onEdit={(brand) =>
          setFormState({ open: true, mode: 'edit', brand })
        }
      />

      <BrandStatusDialog
        brand={statusTargetBrand}
        onClose={() => setStatusTargetBrand(null)}
        onUpdated={(updated) => {
          setStatusTargetBrand(null)
          setSuccessMessage(
            updated.status === 'active'
              ? `Brand "${updated.name}" activated.`
              : `Brand "${updated.name}" deactivated.`,
          )
          void refreshData()
        }}
      />
    </div>
  )
}
