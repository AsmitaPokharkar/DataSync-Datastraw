import { useCallback, useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import {
  Briefcase,
  Building2,
  Eye,
  Pencil,
  Plus,
  Power,
  RefreshCw,
  Search,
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
import {
  listAssignments,
  setAssignmentStatus,
  type AssignmentRecord,
} from '../../services/assignmentService'
import { listBrands, type BrandSummary } from '../../services/brandService'
import {
  listEmployees,
  type EmployeeRecord,
} from '../../services/employeeService'
import {
  listProcesses,
  type ProcessSummary,
} from '../../services/processService'
import type { DbEntityStatus } from '../../types'
import { AssignmentDetailDialog } from './AssignmentDetailDialog'
import { AssignmentFormDialog } from './AssignmentFormDialog'

export function AssignmentsPage() {
  useDocumentTitle('Assignments')

  const [assignments, setAssignments] = useState<AssignmentRecord[]>([])
  const [employees, setEmployees] = useState<EmployeeRecord[]>([])
  const [brands, setBrands] = useState<BrandSummary[]>([])
  const [processes, setProcesses] = useState<ProcessSummary[]>([])
  const [loading, setLoading] = useState(true)
  const [errorMessage, setErrorMessage] = useState<string | null>(null)
  const [successMessage, setSuccessMessage] = useState<string | null>(null)

  const [search, setSearch] = useState('')
  const [brandFilter, setBrandFilter] = useState('all')
  const [statusFilter, setStatusFilter] = useState<'all' | DbEntityStatus>('all')

  const [formState, setFormState] = useState<{
    open: boolean
    mode: 'create' | 'edit'
    assignment: AssignmentRecord | null
  }>({ open: false, mode: 'create', assignment: null })
  const [detailAssignment, setDetailAssignment] =
    useState<AssignmentRecord | null>(null)

  const refreshData = useCallback(async () => {
    setLoading(true)
    setErrorMessage(null)

    const [asgRes, empRes, brandRes, procRes] = await Promise.all([
      listAssignments(),
      listEmployees(),
      listBrands(),
      listProcesses(),
    ])

    if (asgRes.error) {
      setErrorMessage(asgRes.error)
      setAssignments([])
    } else {
      setAssignments(asgRes.data ?? [])
    }

    if (!empRes.error && empRes.data) setEmployees(empRes.data)
    if (!brandRes.error && brandRes.data) setBrands(brandRes.data)
    if (!procRes.error && procRes.data) setProcesses(procRes.data)

    setLoading(false)
  }, [])

  useEffect(() => {
    let active = true

    async function fetchInitial() {
      const [asgRes, empRes, brandRes, procRes] = await Promise.all([
        listAssignments(),
        listEmployees(),
        listBrands(),
        listProcesses(),
      ])

      if (!active) return

      if (asgRes.error) {
        setErrorMessage(asgRes.error)
        setAssignments([])
      } else {
        setErrorMessage(null)
        setAssignments(asgRes.data ?? [])
      }

      if (!empRes.error && empRes.data) setEmployees(empRes.data)
      if (!brandRes.error && brandRes.data) setBrands(brandRes.data)
      if (!procRes.error && procRes.data) setProcesses(procRes.data)

      setLoading(false)
    }

    void fetchInitial()
    return () => {
      active = false
    }
  }, [])

  const filteredAssignments = useMemo(() => {
    const q = search.trim().toLowerCase()
    return assignments.filter((item) => {
      const matchesBrand =
        brandFilter === 'all' || item.brandId === brandFilter
      const matchesStatus =
        statusFilter === 'all' || item.status === statusFilter
      const matchesQuery =
        !q ||
        item.employeeName.toLowerCase().includes(q) ||
        item.employeeCode.toLowerCase().includes(q) ||
        item.brandName.toLowerCase().includes(q) ||
        item.processName.toLowerCase().includes(q)
      return matchesBrand && matchesStatus && matchesQuery
    })
  }, [assignments, search, brandFilter, statusFilter])

  const multiBrandEmployeeCount = useMemo(() => {
    const brandsByEmployee = new Map<string, Set<string>>()
    for (const item of assignments) {
      if (item.status !== 'active') continue
      const set = brandsByEmployee.get(item.employeeId) ?? new Set<string>()
      set.add(item.brandId)
      brandsByEmployee.set(item.employeeId, set)
    }
    return Array.from(brandsByEmployee.values()).filter((s) => s.size > 1)
      .length
  }, [assignments])

  const sharedProcessCount = useMemo(() => {
    const employeesByProcess = new Map<string, Set<string>>()
    for (const item of assignments) {
      if (item.status !== 'active') continue
      const set = employeesByProcess.get(item.processId) ?? new Set<string>()
      set.add(item.employeeId)
      employeesByProcess.set(item.processId, set)
    }
    return Array.from(employeesByProcess.values()).filter((s) => s.size > 1)
      .length
  }, [assignments])

  const handleToggleStatus = useCallback(
    async (record: AssignmentRecord) => {
      const nextStatus: DbEntityStatus =
        record.status === 'active' ? 'inactive' : 'active'
      const res = await setAssignmentStatus(record.id, nextStatus)
      if (res.error) {
        setErrorMessage(res.error)
        return
      }
      setSuccessMessage(
        `Assignment for ${record.employeeName} (${record.processName}) marked ${nextStatus}.`,
      )
      void refreshData()
    },
    [refreshData],
  )

  const columns: readonly TableColumn<AssignmentRecord>[] = useMemo(
    () => [
      {
        key: 'employee',
        header: 'Employee',
        render: (row) => (
          <div>
            <Link
              to={`/employees/${row.employeeId}`}
              className="font-medium text-slate-900 hover:text-indigo-600"
            >
              {row.employeeName}
            </Link>
            <p className="text-xs text-slate-500">{row.employeeCode}</p>
          </div>
        ),
      },
      {
        key: 'brandProcess',
        header: 'Brand & Process',
        render: (row) => (
          <div>
            <p className="font-medium text-slate-800">{row.brandName}</p>
            <p className="text-xs text-slate-500">
              {row.processName} ({row.processType})
            </p>
          </div>
        ),
      },
      {
        key: 'allocation',
        header: 'Allocation',
        render: (row) => (
          <div className="flex items-center gap-2">
            <StatusBadge
              label={row.isPrimary ? 'Primary' : 'Cross-Trained'}
              tone={row.isPrimary ? 'info' : 'neutral'}
            />
            <span className="text-xs text-slate-600">
              {Math.round(row.allocationWeight * 100)}%
            </span>
          </div>
        ),
      },
      {
        key: 'dates',
        header: 'Start / End Dates',
        render: (row) => (
          <span className="text-xs text-slate-600">
            {row.effectiveFrom} → {row.effectiveTo ?? 'Ongoing'}
          </span>
        ),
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
              onClick={() => setDetailAssignment(row)}
            >
              View
            </Button>
            <Button
              variant="ghost"
              size="sm"
              leftIcon={Pencil}
              onClick={() =>
                setFormState({ open: true, mode: 'edit', assignment: row })
              }
            >
              Edit
            </Button>
            <Button
              variant="ghost"
              size="sm"
              leftIcon={Power}
              onClick={() => void handleToggleStatus(row)}
            >
              {row.status === 'active' ? 'Pause' : 'Activate'}
            </Button>
          </div>
        ),
      },
    ],
    [handleToggleStatus],
  )

  return (
    <div className="space-y-6">
      <PageHeader
        title="Employee Assignments"
        description="Assign employees across multiple D2C brands and processes with configurable start and end dates."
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
                setFormState({ open: true, mode: 'create', assignment: null })
              }
            >
              Assign Employee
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
          label="Active Assignments"
          value={assignments.filter((a) => a.status === 'active').length}
          helper={`${assignments.length} total records`}
          icon={Briefcase}
          tone="indigo"
        />
        <StatCard
          label="Cross-Brand Staff"
          value={multiBrandEmployeeCount}
          helper="Employees working across 2+ brands"
          icon={Building2}
          tone="emerald"
        />
        <StatCard
          label="Shared Processes"
          value={sharedProcessCount}
          helper="Processes staffed by 2+ employees"
          icon={Workflow}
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
            placeholder="Search employee, brand, or process..."
            aria-label="Search assignments"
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
            value={statusFilter}
            onChange={(e) =>
              setStatusFilter(e.target.value as 'all' | DbEntityStatus)
            }
            aria-label="Filter by assignment status"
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
        data={filteredAssignments}
        rowKey={(row) => row.id}
        isLoading={loading}
        emptyTitle="No assignments found"
        emptyDescription="Create an employee-brand-process assignment or adjust your filters."
        emptyAction={
          <Button
            variant="primary"
            size="sm"
            leftIcon={Plus}
            onClick={() =>
              setFormState({ open: true, mode: 'create', assignment: null })
            }
          >
            Assign Employee
          </Button>
        }
      />

      <AssignmentFormDialog
        open={formState.open}
        mode={formState.mode}
        initialAssignment={formState.assignment}
        employees={employees}
        brands={brands}
        processes={processes}
        onClose={() =>
          setFormState({ open: false, mode: 'create', assignment: null })
        }
        onSaved={(saved, mode) => {
          setFormState({ open: false, mode: 'create', assignment: null })
          setSuccessMessage(
            mode === 'create'
              ? `Assigned ${saved.employeeName} to ${saved.brandName} · ${saved.processName}.`
              : `Updated assignment for ${saved.employeeName}.`,
          )
          void refreshData()
        }}
      />

      <AssignmentDetailDialog
        assignment={detailAssignment}
        onClose={() => setDetailAssignment(null)}
        onEdit={(assignment) =>
          setFormState({ open: true, mode: 'edit', assignment })
        }
      />
    </div>
  )
}
