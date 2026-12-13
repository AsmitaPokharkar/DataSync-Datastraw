import { useCallback, useEffect, useMemo, useState } from 'react'
import {
  CalendarCheck2,
  CalendarOff,
  Check,
  Clock,
  Plus,
  RefreshCw,
  Search,
  X,
} from 'lucide-react'
import { PageHeader } from '../../components/common/PageHeader'
import { AlertBanner } from '../../components/ui/AlertBanner'
import { Button } from '../../components/ui/Button'
import { StatCard } from '../../components/ui/Card'
import { DataTable, type TableColumn } from '../../components/ui/DataTable'
import { SelectInput, TextInput } from '../../components/ui/FormFields'
import { StatusBadge } from '../../components/ui/StatusBadge'
import { useAuth } from '../../hooks/useAuth'
import { useDocumentTitle } from '../../hooks/useDocumentTitle'
import {
  listEmployees,
  type EmployeeRecord,
} from '../../services/employeeService'
import {
  listLeaveRequests,
  reviewLeaveRequest,
  type LeaveRequestRecord,
} from '../../services/leaveService'
import type { DbLeaveStatus, DbLeaveType } from '../../types'
import { LeaveFormDialog } from './LeaveFormDialog'

type LeaveViewTab = 'all' | 'planned' | 'approved' | 'comp_off'

export function LeavesPage() {
  useDocumentTitle('Leaves & Comp-Offs')
  const { user } = useAuth()

  const [leaves, setLeaves] = useState<LeaveRequestRecord[]>([])
  const [employees, setEmployees] = useState<EmployeeRecord[]>([])
  const [loading, setLoading] = useState(true)
  const [errorMessage, setErrorMessage] = useState<string | null>(null)
  const [successMessage, setSuccessMessage] = useState<string | null>(null)

  const [activeTab, setActiveTab] = useState<LeaveViewTab>('all')
  const [search, setSearch] = useState('')
  const [statusFilter, setStatusFilter] = useState<'all' | DbLeaveStatus>('all')
  const [dialogState, setDialogState] = useState<{
    open: boolean
    defaultType: DbLeaveType
  }>({ open: false, defaultType: 'ANNUAL' })

  const refreshData = useCallback(async () => {
    setLoading(true)
    setErrorMessage(null)

    const [leavesRes, empRes] = await Promise.all([
      listLeaveRequests(),
      listEmployees(),
    ])

    if (leavesRes.error) {
      setErrorMessage(leavesRes.error)
      setLeaves([])
    } else {
      setLeaves(leavesRes.data ?? [])
    }

    if (!empRes.error && empRes.data) {
      setEmployees(empRes.data)
    }

    setLoading(false)
  }, [])

  useEffect(() => {
    let active = true

    async function fetchInitial() {
      const [leavesRes, empRes] = await Promise.all([
        listLeaveRequests(),
        listEmployees(),
      ])
      if (!active) return

      if (leavesRes.error) {
        setErrorMessage(leavesRes.error)
        setLeaves([])
      } else {
        setErrorMessage(null)
        setLeaves(leavesRes.data ?? [])
      }

      if (!empRes.error && empRes.data) {
        setEmployees(empRes.data)
      }

      setLoading(false)
    }

    void fetchInitial()
    return () => {
      active = false
    }
  }, [])

  const handleDecision = useCallback(
    async (record: LeaveRequestRecord, decision: 'approved' | 'rejected') => {
      setErrorMessage(null)
      const res = await reviewLeaveRequest(
        record.id,
        decision,
        user?.id ?? null,
      )
      if (res.error) {
        setErrorMessage(res.error)
        return
      }
      setSuccessMessage(
        `${record.leaveType === 'COMP_OFF' ? 'Comp-off' : 'Leave'} request for ${record.employeeName} marked ${decision}.`,
      )
      void refreshData()
    },
    [refreshData, user?.id],
  )

  const filteredLeaves = useMemo(() => {
    const q = search.trim().toLowerCase()
    return leaves.filter((leave) => {
      if (activeTab === 'planned') {
        if (
          leave.leaveType === 'COMP_OFF' ||
          leave.status === 'rejected' ||
          leave.status === 'cancelled'
        ) {
          return false
        }
      } else if (activeTab === 'approved') {
        if (leave.status !== 'approved') return false
      } else if (activeTab === 'comp_off') {
        if (leave.leaveType !== 'COMP_OFF') return false
      }

      if (statusFilter !== 'all' && leave.status !== statusFilter) {
        return false
      }

      if (!q) return true
      return (
        leave.employeeName.toLowerCase().includes(q) ||
        leave.employeeCode.toLowerCase().includes(q) ||
        (leave.reason ?? '').toLowerCase().includes(q)
      )
    })
  }, [leaves, activeTab, statusFilter, search])

  const columns: readonly TableColumn<LeaveRequestRecord>[] = useMemo(
    () => [
      {
        key: 'employee',
        header: 'Employee',
        render: (row) => (
          <div>
            <p className="font-medium text-slate-900">{row.employeeName}</p>
            <p className="text-xs text-slate-500">{row.employeeCode}</p>
          </div>
        ),
      },
      {
        key: 'type',
        header: 'Type',
        render: (row) => (
          <StatusBadge
            label={row.leaveType.replace('_', ' ')}
            tone={row.leaveType === 'COMP_OFF' ? 'info' : 'neutral'}
          />
        ),
      },
      {
        key: 'dates',
        header: 'Dates',
        render: (row) => (
          <div>
            <p className="text-slate-800">
              {row.startDate} → {row.endDate}
            </p>
            {row.reason && (
              <p className="max-w-xs truncate text-xs text-slate-500">
                {row.reason}
              </p>
            )}
          </div>
        ),
      },
      {
        key: 'status',
        header: 'Status',
        render: (row) => (
          <StatusBadge
            label={row.status.charAt(0).toUpperCase() + row.status.slice(1)}
            tone={
              row.status === 'approved'
                ? 'success'
                : row.status === 'pending'
                  ? 'warning'
                  : row.status === 'rejected'
                    ? 'danger'
                    : 'neutral'
            }
            dot
          />
        ),
      },
      {
        key: 'actions',
        header: 'Review Actions',
        align: 'right',
        render: (row) =>
          row.status === 'pending' ? (
            <div className="inline-flex items-center justify-end gap-1">
              <Button
                variant="outline"
                size="sm"
                leftIcon={Check}
                onClick={() => void handleDecision(row, 'approved')}
              >
                Approve
              </Button>
              <Button
                variant="ghost"
                size="sm"
                leftIcon={X}
                onClick={() => void handleDecision(row, 'rejected')}
              >
                Reject
              </Button>
            </div>
          ) : (
            <span className="text-xs text-slate-400">
              {row.reviewedAt ? 'Reviewed' : 'Finalized'}
            </span>
          ),
      },
    ],
    [handleDecision],
  )

  return (
    <div className="space-y-6">
      <PageHeader
        title="Leaves & Comp-Offs"
        description="Manage planned leave requests, approvals/rejections, approved leaves, and comp-off requests in Supabase."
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
              variant="outline"
              leftIcon={Clock}
              onClick={() =>
                setDialogState({ open: true, defaultType: 'COMP_OFF' })
              }
            >
              Request Comp-Off
            </Button>
            <Button
              variant="primary"
              leftIcon={Plus}
              onClick={() =>
                setDialogState({ open: true, defaultType: 'ANNUAL' })
              }
            >
              Request Leave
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
          label="Pending Approvals"
          value={leaves.filter((l) => l.status === 'pending').length}
          helper="Awaiting manager review"
          icon={Clock}
          tone="amber"
        />
        <StatCard
          label="Approved Leaves"
          value={leaves.filter((l) => l.status === 'approved').length}
          helper="Blocks scheduling automatically"
          icon={CalendarCheck2}
          tone="emerald"
        />
        <StatCard
          label="Comp-Off Requests"
          value={leaves.filter((l) => l.leaveType === 'COMP_OFF').length}
          helper="Compensatory off requests"
          icon={CalendarOff}
          tone="indigo"
        />
      </div>

      <div className="flex flex-col gap-3 rounded-xl border border-slate-200 bg-white p-4 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex flex-wrap gap-1 rounded-lg bg-slate-100 p-1">
          {(
            [
              { id: 'all', label: 'All Requests' },
              { id: 'planned', label: 'Planned Leaves' },
              { id: 'approved', label: 'Approved Leaves' },
              { id: 'comp_off', label: 'Comp-Offs' },
            ] as const
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveTab(tab.id)}
              className={`cursor-pointer rounded-md px-3 py-1.5 text-xs font-medium transition-colors ${
                activeTab === tab.id
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <div className="relative w-56">
            <Search
              className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-400"
              aria-hidden="true"
            />
            <TextInput
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search employee..."
              aria-label="Search leave requests"
              className="pl-9"
            />
          </div>

          <SelectInput
            value={statusFilter}
            onChange={(e) =>
              setStatusFilter(e.target.value as 'all' | DbLeaveStatus)
            }
            aria-label="Filter by leave status"
            className="w-40"
          >
            <option value="all">All Statuses</option>
            <option value="pending">Pending</option>
            <option value="approved">Approved</option>
            <option value="rejected">Rejected</option>
            <option value="cancelled">Cancelled</option>
          </SelectInput>
        </div>
      </div>

      <DataTable
        columns={columns}
        data={filteredLeaves}
        rowKey={(row) => row.id}
        isLoading={loading}
        emptyTitle="No leave or comp-off requests"
        emptyDescription="Submit a leave or comp-off request to manage approvals here."
        emptyAction={
          <Button
            variant="primary"
            size="sm"
            leftIcon={Plus}
            onClick={() =>
              setDialogState({ open: true, defaultType: 'ANNUAL' })
            }
          >
            Request Leave
          </Button>
        }
      />

      <LeaveFormDialog
        open={dialogState.open}
        defaultLeaveType={dialogState.defaultType}
        employees={employees}
        onClose={() => setDialogState({ open: false, defaultType: 'ANNUAL' })}
        onCreated={(created) => {
          setDialogState({ open: false, defaultType: 'ANNUAL' })
          setSuccessMessage(
            `${created.leaveType === 'COMP_OFF' ? 'Comp-off' : 'Leave'} request submitted for ${created.employeeName}.`,
          )
          void refreshData()
        }}
      />
    </div>
  )
}
