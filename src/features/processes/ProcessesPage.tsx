import { useCallback, useEffect, useMemo, useState } from 'react'
import {
  CalendarCog,
  Eye,
  Pencil,
  Plus,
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
import {
  listProcesses,
  type ProcessSummary,
} from '../../services/processService'
import type { DbProcessType } from '../../types'
import { ProcessDetailDialog } from './ProcessDetailDialog'
import { ProcessFormDialog } from './ProcessFormDialog'
import { ProcessRulesDialog } from './ProcessRulesDialog'
import {
  OPERATING_CALENDAR_OPTIONS,
  PROCESS_TYPE_OPTIONS,
} from './processSchema'

export function ProcessesPage() {
  useDocumentTitle('Processes')

  const [processes, setProcesses] = useState<ProcessSummary[]>([])
  const [brands, setBrands] = useState<BrandSummary[]>([])
  const [loading, setLoading] = useState(true)
  const [errorMessage, setErrorMessage] = useState<string | null>(null)
  const [successMessage, setSuccessMessage] = useState<string | null>(null)

  const [search, setSearch] = useState('')
  const [brandFilter, setBrandFilter] = useState('all')
  const [typeFilter, setTypeFilter] = useState<'all' | DbProcessType>('all')

  const [formState, setFormState] = useState<{
    open: boolean
    mode: 'create' | 'edit'
    process: ProcessSummary | null
  }>({ open: false, mode: 'create', process: null })
  const [detailProcessId, setDetailProcessId] = useState<string | null>(null)
  const [rulesTargetProcess, setRulesTargetProcess] =
    useState<ProcessSummary | null>(null)

  const refreshData = useCallback(async () => {
    setLoading(true)
    setErrorMessage(null)

    const [processesRes, brandsRes] = await Promise.all([
      listProcesses(),
      listBrands(),
    ])

    if (processesRes.error) {
      setErrorMessage(processesRes.error)
      setProcesses([])
    } else {
      setProcesses(processesRes.data ?? [])
    }

    if (!brandsRes.error && brandsRes.data) {
      setBrands(brandsRes.data)
    }

    setLoading(false)
  }, [])

  useEffect(() => {
    let active = true

    async function fetchInitial() {
      const [processesRes, brandsRes] = await Promise.all([
        listProcesses(),
        listBrands(),
      ])
      if (!active) return

      if (processesRes.error) {
        setErrorMessage(processesRes.error)
        setProcesses([])
      } else {
        setErrorMessage(null)
        setProcesses(processesRes.data ?? [])
      }

      if (!brandsRes.error && brandsRes.data) {
        setBrands(brandsRes.data)
      }

      setLoading(false)
    }

    void fetchInitial()
    return () => {
      active = false
    }
  }, [])

  const filteredProcesses = useMemo(() => {
    const q = search.trim().toLowerCase()
    return processes.filter((proc) => {
      const matchesBrand =
        brandFilter === 'all' || proc.brandId === brandFilter
      const matchesType =
        typeFilter === 'all' || proc.processType === typeFilter
      const matchesQuery =
        !q ||
        proc.name.toLowerCase().includes(q) ||
        proc.brandName.toLowerCase().includes(q) ||
        proc.processType.toLowerCase().includes(q)
      return matchesBrand && matchesType && matchesQuery
    })
  }, [processes, search, brandFilter, typeFilter])

  const columns: readonly TableColumn<ProcessSummary>[] = useMemo(
    () => [
      {
        key: 'process',
        header: 'Process',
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
        key: 'brand',
        header: 'Brand',
        render: (row) => row.brandName,
      },
      {
        key: 'type',
        header: 'Type & Calendar',
        render: (row) => {
          const modeLabel =
            OPERATING_CALENDAR_OPTIONS.find(
              (o) => o.value === row.operatingCalendarMode,
            )?.shortLabel ?? row.operatingCalendarMode
          return (
            <div className="flex flex-wrap items-center gap-1.5">
              <StatusBadge label={row.processType} tone="info" />
              <StatusBadge label={modeLabel} tone="neutral" />
              <span className="text-xs text-slate-400">
                ({row.holidayCalendar})
              </span>
            </div>
          )
        },
      },
      {
        key: 'staff',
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
              leftIcon={CalendarCog}
              onClick={() => setRulesTargetProcess(row)}
            >
              Rules
            </Button>
            <Button
              variant="ghost"
              size="sm"
              leftIcon={Eye}
              onClick={() => setDetailProcessId(row.id)}
            >
              Details
            </Button>
            <Button
              variant="ghost"
              size="sm"
              leftIcon={Pencil}
              onClick={() =>
                setFormState({ open: true, mode: 'edit', process: row })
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
        title="Processes"
        description="Manage CS, ACC, NDR, Retention, and Custom operational processes per D2C brand."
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
                setFormState({ open: true, mode: 'create', process: null })
              }
            >
              New Process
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
          label="Total Processes"
          value={processes.length}
          helper={`${processes.filter((p) => p.status === 'active').length} active`}
          icon={Workflow}
          tone="indigo"
        />
        <StatCard
          label="Process Types Used"
          value={new Set(processes.map((p) => p.processType)).size}
          helper="CS, ACC, NDR, Retention, Custom"
          icon={Workflow}
          tone="emerald"
        />
        <StatCard
          label="Total Process Allocations"
          value={processes.reduce((sum, p) => sum + p.assignedEmployeeCount, 0)}
          helper="Shared & primary staff across processes"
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
            placeholder="Search process name or brand..."
            aria-label="Search processes"
            className="pl-9"
          />
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <SelectInput
            value={brandFilter}
            onChange={(e) => setBrandFilter(e.target.value)}
            aria-label="Filter by brand"
            className="w-48"
          >
            <option value="all">All Brands</option>
            {brands.map((brand) => (
              <option key={brand.id} value={brand.id}>
                {brand.name}
              </option>
            ))}
          </SelectInput>

          <SelectInput
            value={typeFilter}
            onChange={(e) =>
              setTypeFilter(e.target.value as 'all' | DbProcessType)
            }
            aria-label="Filter by process type"
            className="w-44"
          >
            <option value="all">All Types</option>
            {PROCESS_TYPE_OPTIONS.map((opt) => (
              <option key={opt.value} value={opt.value}>
                {opt.value}
              </option>
            ))}
          </SelectInput>
        </div>
      </div>

      <DataTable
        columns={columns}
        data={filteredProcesses}
        rowKey={(row) => row.id}
        isLoading={loading}
        emptyTitle="No processes found"
        emptyDescription="Create a CS, ACC, NDR, Retention, or Custom process for a brand."
        emptyAction={
          <Button
            variant="primary"
            size="sm"
            leftIcon={Plus}
            onClick={() =>
              setFormState({ open: true, mode: 'create', process: null })
            }
          >
            New Process
          </Button>
        }
      />

      <ProcessFormDialog
        open={formState.open}
        mode={formState.mode}
        initialProcess={formState.process}
        brands={brands}
        onClose={() =>
          setFormState({ open: false, mode: 'create', process: null })
        }
        onSaved={(saved, mode) => {
          setFormState({ open: false, mode: 'create', process: null })
          setSuccessMessage(
            mode === 'create'
              ? `Process "${saved.name}" (${saved.processType}) created in Supabase.`
              : `Process "${saved.name}" updated.`,
          )
          void refreshData()
        }}
      />

      <ProcessDetailDialog
        processId={detailProcessId}
        onClose={() => setDetailProcessId(null)}
        onEdit={(process) =>
          setFormState({ open: true, mode: 'edit', process })
        }
      />

      <ProcessRulesDialog
        process={rulesTargetProcess}
        onClose={() => setRulesTargetProcess(null)}
      />
    </div>
  )
}
