import { useCallback, useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import {
  CheckCircle2,
  Eye,
  Layers,
  Pencil,
  Plus,
  RefreshCw,
  Search,
  UserCheck,
  UserMinus,
  UserPlus,
  Users,
} from 'lucide-react'
import { PageHeader } from '../../components/common/PageHeader'
import { Button } from '../../components/ui/Button'
import { StatCard } from '../../components/ui/Card'
import { DataTable, type TableColumn } from '../../components/ui/DataTable'
import { SelectInput, TextInput } from '../../components/ui/FormFields'
import { StatusBadge } from '../../components/ui/StatusBadge'
import { useDocumentTitle } from '../../hooks/useDocumentTitle'
import {
  listEmployees,
  listPods,
  type EmployeeRecord,
  type PodOption,
} from '../../services/employeeService'
import type { DbEntityStatus } from '../../types'
import { DeactivateEmployeeDialog } from './DeactivateEmployeeDialog'
import { EmployeeDetailsDialog } from './EmployeeDetailsDialog'
import { EmployeeFormDialog } from './EmployeeFormDialog'

export function EmployeesPage() {
  useDocumentTitle('Employees')

  const [employees, setEmployees] = useState<EmployeeRecord[]>([])
  const [pods, setPods] = useState<PodOption[]>([])
  const [loading, setLoading] = useState(true)
  const [errorMessage, setErrorMessage] = useState<string | null>(null)
  const [successMessage, setSuccessMessage] = useState<string | null>(null)

  const [search, setSearch] = useState('')
  const [statusFilter, setStatusFilter] = useState<'all' | DbEntityStatus>('all')
  const [podFilter, setPodFilter] = useState<string>('all')

  const [formState, setFormState] = useState<{
    open: boolean
    mode: 'create' | 'edit'
    employee: EmployeeRecord | null
  }>({ open: false, mode: 'create', employee: null })
  const [detailsEmployee, setDetailsEmployee] = useState<EmployeeRecord | null>(
    null,
  )
  const [statusTargetEmployee, setStatusTargetEmployee] =
    useState<EmployeeRecord | null>(null)

  const loadDirectory = useCallback(async (showSpinner = true) => {
    if (showSpinner) {
      setLoading(true)
    }
    setErrorMessage(null)

    const [employeesRes, podsRes] = await Promise.all([
      listEmployees(),
      listPods(),
    ])

    if (employeesRes.error) {
      setErrorMessage(employeesRes.error)
      setEmployees([])
    } else {
      setEmployees(employeesRes.data ?? [])
    }

    if (!podsRes.error && podsRes.data) {
      setPods(podsRes.data)
    }

    setLoading(false)
  }, [])

  useEffect(() => {
    let active = true

    async function fetchInitialDirectory() {
      const [employeesRes, podsRes] = await Promise.all([
        listEmployees(),
        listPods(),
      ])

      if (!active) return

      if (employeesRes.error) {
        setErrorMessage(employeesRes.error)
        setEmployees([])
      } else {
        setErrorMessage(null)
        setEmployees(employeesRes.data ?? [])
      }

      if (!podsRes.error && podsRes.data) {
        setPods(podsRes.data)
      }

      setLoading(false)
    }

    void fetchInitialDirectory()

    return () => {
      active = false
    }
  }, [])

  const filteredEmployees = useMemo(() => {
    const q = search.trim().toLowerCase()
    return employees.filter((employee) => {
      const matchesStatus =
        statusFilter === 'all' || employee.status === statusFilter
      const matchesPod =
        podFilter === 'all' ||
        (podFilter === 'unassigned'
          ? employee.podId === null
          : employee.podId === podFilter)
      const matchesQuery =
        !q ||
        employee.fullName.toLowerCase().includes(q) ||
        employee.employeeCode.toLowerCase().includes(q) ||
        employee.email.toLowerCase().includes(q) ||
        (employee.phone ?? '').toLowerCase().includes(q) ||
        employee.roleTitle.toLowerCase().includes(q) ||
        (employee.podName ?? '').toLowerCase().includes(q)
      return matchesStatus && matchesPod && matchesQuery
    })
  }, [employees, search, statusFilter, podFilter])

  const activeCount = useMemo(
    () => employees.filter((e) => e.status === 'active').length,
    [employees],
  )
  const inactiveCount = employees.length - activeCount
  const hasActiveFilters =
    search.trim() !== '' || statusFilter !== 'all' || podFilter !== 'all'

  const columns: readonly TableColumn<EmployeeRecord>[] = useMemo(
    () => [
      {
        key: 'employee',
        header: 'Employee',
        render: (row) => (
          <div>
            <Link
              to={`/employees/${row.id}`}
              className="font-medium text-slate-900 hover:text-indigo-600"
            >
              {row.fullName}
            </Link>
            <p className="text-xs text-slate-500">
              {row.employeeCode} · {row.roleTitle}
            </p>
          </div>
        ),
      },
      {
        key: 'contact',
        header: 'Contact',
        render: (row) => (
          <div>
            <p className="text-slate-800">{row.email}</p>
            <p className="text-xs text-slate-500">
              {row.phone ?? 'No phone listed'}
            </p>
          </div>
        ),
      },
      {
        key: 'pod',
        header: 'Pod Assignment',
        render: (row) =>
          row.podName ? (
            <span className="text-slate-700">{row.podName}</span>
          ) : (
            <span className="text-xs text-slate-400">Unassigned</span>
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
              onClick={() => setDetailsEmployee(row)}
              aria-label={`View details for ${row.fullName}`}
            >
              View
            </Button>
            <Link to={`/employees/${row.id}`}>
              <Button variant="ghost" size="sm">
                Profile
              </Button>
            </Link>
            <Button
              variant="ghost"
              size="sm"
              leftIcon={Pencil}
              onClick={() =>
                setFormState({ open: true, mode: 'edit', employee: row })
              }
              aria-label={`Edit ${row.fullName}`}
            >
              Edit
            </Button>
            <Button
              variant="ghost"
              size="sm"
              leftIcon={row.status === 'active' ? UserMinus : UserPlus}
              onClick={() => setStatusTargetEmployee(row)}
              aria-label={
                row.status === 'active'
                  ? `Deactivate ${row.fullName}`
                  : `Reactivate ${row.fullName}`
              }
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
        title="Employees"
        description="Manage employee profiles, pod assignments, contact details, and roster eligibility in Supabase."
        badgeLabel="Supabase Live"
        actions={
          <>
            <Button
              variant="outline"
              leftIcon={RefreshCw}
              isLoading={loading}
              onClick={() => void loadDirectory()}
            >
              Refresh
            </Button>
            <Button
              variant="primary"
              leftIcon={Plus}
              onClick={() =>
                setFormState({ open: true, mode: 'create', employee: null })
              }
            >
              Add Employee
            </Button>
          </>
        }
      />

      {successMessage && (
        <div
          role="status"
          className="flex items-center justify-between gap-3 rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-3 text-xs text-emerald-900"
        >
          <span className="flex items-center gap-2">
            <CheckCircle2
              className="h-4 w-4 shrink-0 text-emerald-600"
              aria-hidden="true"
            />
            <span>{successMessage}</span>
          </span>
          <button
            type="button"
            onClick={() => setSuccessMessage(null)}
            className="cursor-pointer font-medium text-emerald-700 hover:text-emerald-900"
          >
            Dismiss
          </button>
        </div>
      )}

      {errorMessage && (
        <div
          role="alert"
          className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-rose-200 bg-rose-50 px-4 py-3 text-xs text-rose-800"
        >
          <span>{errorMessage}</span>
          <Button
            variant="outline"
            size="sm"
            onClick={() => void loadDirectory()}
          >
            Retry
          </Button>
        </div>
      )}

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          label="Total Employees"
          value={employees.length}
          helper="Stored in Supabase"
          icon={Users}
          tone="indigo"
        />
        <StatCard
          label="Active Staff"
          value={activeCount}
          helper="Eligible for monthly rostering"
          icon={UserCheck}
          tone="emerald"
        />
        <StatCard
          label="Inactive Staff"
          value={inactiveCount}
          helper="Deactivated profiles"
          icon={UserMinus}
          tone="slate"
        />
        <StatCard
          label="Available Pods"
          value={pods.length}
          helper="Operational pods loaded"
          icon={Layers}
          tone="amber"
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
            onChange={(event) => setSearch(event.target.value)}
            placeholder="Search name, code, email, phone, role..."
            aria-label="Search employees"
            className="pl-9"
          />
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <SelectInput
            value={podFilter}
            onChange={(event) => setPodFilter(event.target.value)}
            aria-label="Filter by pod"
            className="w-52"
          >
            <option value="all">All Pods</option>
            <option value="unassigned">Unassigned Only</option>
            {pods.map((pod) => (
              <option key={pod.id} value={pod.id}>
                {pod.name}
              </option>
            ))}
          </SelectInput>

          <SelectInput
            value={statusFilter}
            onChange={(event) =>
              setStatusFilter(event.target.value as 'all' | DbEntityStatus)
            }
            aria-label="Filter by employee status"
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
        data={filteredEmployees}
        rowKey={(row) => row.id}
        isLoading={loading}
        emptyTitle={
          hasActiveFilters
            ? 'No employees match your filters'
            : 'No employee records found'
        }
        emptyDescription={
          hasActiveFilters
            ? 'Try clearing your search query or adjusting the pod and status filters.'
            : 'Add your first employee record or run supabase/seed.sql in development.'
        }
        emptyAction={
          hasActiveFilters ? (
            <Button
              variant="outline"
              size="sm"
              onClick={() => {
                setSearch('')
                setPodFilter('all')
                setStatusFilter('all')
              }}
            >
              Reset Filters
            </Button>
          ) : (
            <Button
              variant="primary"
              size="sm"
              leftIcon={Plus}
              onClick={() =>
                setFormState({ open: true, mode: 'create', employee: null })
              }
            >
              Add First Employee
            </Button>
          )
        }
      />

      <EmployeeFormDialog
        open={formState.open}
        mode={formState.mode}
        initialEmployee={formState.employee}
        pods={pods}
        onClose={() =>
          setFormState({ open: false, mode: 'create', employee: null })
        }
        onSaved={(savedEmployee, mode) => {
          setFormState({ open: false, mode: 'create', employee: null })
          setSuccessMessage(
            mode === 'create'
              ? `Employee ${savedEmployee.fullName} (${savedEmployee.employeeCode}) added to Supabase.`
              : `Employee ${savedEmployee.fullName} (${savedEmployee.employeeCode}) updated.`,
          )
          void loadDirectory()
        }}
      />

      <EmployeeDetailsDialog
        employee={detailsEmployee}
        onClose={() => setDetailsEmployee(null)}
        onEdit={(employee) =>
          setFormState({ open: true, mode: 'edit', employee })
        }
      />

      <DeactivateEmployeeDialog
        employee={statusTargetEmployee}
        onClose={() => setStatusTargetEmployee(null)}
        onUpdated={(updatedEmployee) => {
          setStatusTargetEmployee(null)
          setSuccessMessage(
            updatedEmployee.status === 'inactive'
              ? `${updatedEmployee.fullName} has been deactivated.`
              : `${updatedEmployee.fullName} has been reactivated.`,
          )
          void loadDirectory()
        }}
      />
    </div>
  )
}
