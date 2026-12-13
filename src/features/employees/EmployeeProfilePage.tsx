import { useCallback, useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import {
  ArrowLeft,
  Briefcase,
  CalendarOff,
  CheckCircle2,
  Clock,
  Layers,
  Mail,
  Pencil,
  Phone,
  UserMinus,
  UserPlus,
} from 'lucide-react'
import { PageHeader } from '../../components/common/PageHeader'
import { Button } from '../../components/ui/Button'
import { Card, CardContent, CardHeader } from '../../components/ui/Card'
import { DataTable, type TableColumn } from '../../components/ui/DataTable'
import { EmptyState } from '../../components/ui/EmptyState'
import { LoadingState } from '../../components/ui/LoadingState'
import { StatusBadge } from '../../components/ui/StatusBadge'
import { useDocumentTitle } from '../../hooks/useDocumentTitle'
import {
  getEmployeeProfile,
  listPods,
  type EmployeeAssignmentDetail,
  type EmployeeAvailabilityDetail,
  type EmployeeProfileData,
  type PodOption,
} from '../../services/employeeService'
import { DeactivateEmployeeDialog } from './DeactivateEmployeeDialog'
import { EmployeeFormDialog } from './EmployeeFormDialog'

const DAY_NAMES = [
  'Sunday',
  'Monday',
  'Tuesday',
  'Wednesday',
  'Thursday',
  'Friday',
  'Saturday',
] as const

function formatAvailabilityDay(
  dayOfWeek: number | null,
  specificDate: string | null,
): string {
  if (specificDate) return `Date: ${specificDate}`
  if (dayOfWeek === null) return 'Custom'
  return DAY_NAMES[dayOfWeek] ?? `Day ${dayOfWeek}`
}

function formatTimeRange(start: string | null, end: string | null): string {
  if (!start || !end) return 'All day / Not set'
  return `${start.slice(0, 5)} – ${end.slice(0, 5)}`
}

const ASSIGNMENT_COLUMNS: readonly TableColumn<EmployeeAssignmentDetail>[] = [
  {
    key: 'brand',
    header: 'Brand',
    render: (row) => (
      <div>
        <p className="font-medium text-slate-900">{row.brandName}</p>
        <p className="text-xs text-slate-500">
          {row.resourceMode === 'single_resource'
            ? 'Single-Resource'
            : 'Multi-Resource'}
        </p>
      </div>
    ),
  },
  {
    key: 'process',
    header: 'Process',
    render: (row) => <span className="text-slate-800">{row.processName}</span>,
  },
  {
    key: 'role',
    header: 'Allocation',
    render: (row) => (
      <div className="flex items-center gap-2">
        <StatusBadge
          label={row.isPrimary ? 'Primary' : 'Cross-Trained'}
          tone={row.isPrimary ? 'info' : 'neutral'}
        />
        <span className="text-xs text-slate-500">
          {Math.round(row.allocationWeight * 100)}%
        </span>
      </div>
    ),
  },
  {
    key: 'dates',
    header: 'Effective Window',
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
]

const AVAILABILITY_COLUMNS: readonly TableColumn<EmployeeAvailabilityDetail>[] = [
  {
    key: 'day',
    header: 'Day / Date',
    render: (row) => (
      <span className="font-medium text-slate-900">
        {formatAvailabilityDay(row.dayOfWeek, row.specificDate)}
      </span>
    ),
  },
  {
    key: 'type',
    header: 'Availability',
    render: (row) => (
      <StatusBadge
        label={row.availabilityType.replace('_', ' ')}
        tone={
          row.availabilityType === 'WEEKLY_OFF'
            ? 'warning'
            : row.availabilityType === 'UNAVAILABLE'
              ? 'danger'
              : row.availabilityType === 'PREFERRED'
                ? 'info'
                : 'success'
        }
      />
    ),
  },
  {
    key: 'window',
    header: 'Shift Window',
    render: (row) => (
      <span className="text-slate-700">
        {formatTimeRange(row.preferredStart, row.preferredEnd)}
      </span>
    ),
  },
  {
    key: 'rule',
    header: 'Constraint Level',
    render: (row) => (
      <StatusBadge
        label={row.isMandatory ? 'Mandatory' : 'Preference'}
        tone={row.isMandatory ? 'danger' : 'neutral'}
      />
    ),
  },
  {
    key: 'notes',
    header: 'Notes',
    render: (row) => (
      <span className="text-xs text-slate-500">{row.notes ?? '—'}</span>
    ),
  },
]

export function EmployeeProfilePage() {
  const { id } = useParams<{ id: string }>()
  const [profile, setProfile] = useState<EmployeeProfileData | null>(null)
  const [pods, setPods] = useState<PodOption[]>([])
  const [loading, setLoading] = useState(true)
  const [errorMessage, setErrorMessage] = useState<string | null>(null)
  const [successMessage, setSuccessMessage] = useState<string | null>(null)
  const [editOpen, setEditOpen] = useState(false)
  const [statusDialogOpen, setStatusDialogOpen] = useState(false)

  useDocumentTitle(
    profile ? `${profile.employee.fullName} · Employee Profile` : 'Employee Profile',
  )

  const refreshProfile = useCallback(async () => {
    if (!id) {
      setErrorMessage('Employee ID is missing.')
      setLoading(false)
      return
    }

    setLoading(true)
    setErrorMessage(null)

    const [profileRes, podsRes] = await Promise.all([
      getEmployeeProfile(id),
      listPods(),
    ])

    if (profileRes.error || !profileRes.data) {
      setErrorMessage(profileRes.error ?? 'Failed to load employee profile.')
      setProfile(null)
    } else {
      setProfile(profileRes.data)
    }

    if (!podsRes.error && podsRes.data) {
      setPods(podsRes.data)
    }

    setLoading(false)
  }, [id])

  useEffect(() => {
    let active = true

    async function fetchInitialProfile() {
      if (!id) {
        setErrorMessage('Employee ID is missing.')
        setLoading(false)
        return
      }

      const [profileRes, podsRes] = await Promise.all([
        getEmployeeProfile(id),
        listPods(),
      ])

      if (!active) return

      if (profileRes.error || !profileRes.data) {
        setErrorMessage(profileRes.error ?? 'Failed to load employee profile.')
        setProfile(null)
      } else {
        setErrorMessage(null)
        setProfile(profileRes.data)
      }

      if (!podsRes.error && podsRes.data) {
        setPods(podsRes.data)
      }

      setLoading(false)
    }

    void fetchInitialProfile()

    return () => {
      active = false
    }
  }, [id])

  if (loading) {
    return <LoadingState label="Loading employee profile from Supabase..." />
  }

  if (errorMessage || !profile) {
    return (
      <div className="space-y-4">
        <Link
          to="/employees"
          className="inline-flex items-center gap-1.5 text-sm font-medium text-indigo-600 hover:text-indigo-700"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          <span>Back to Employees</span>
        </Link>
        <EmptyState
          title="Unable to load employee profile"
          description={errorMessage ?? 'This employee record could not be found.'}
          action={
            <Button variant="outline" onClick={() => void refreshProfile()}>
              Retry
            </Button>
          }
        />
      </div>
    )
  }

  const { employee, assignments, weeklyOffs, availability } = profile

  return (
    <div className="space-y-6">
      <div>
        <Link
          to="/employees"
          className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-500 hover:text-slate-900"
        >
          <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
          <span>Back to Employees</span>
        </Link>
      </div>

      <PageHeader
        title={employee.fullName}
        description={`${employee.employeeCode} · ${employee.roleTitle}`}
        badgeLabel={employee.status === 'active' ? 'Active' : 'Inactive'}
        actions={
          <>
            <Button
              variant="outline"
              leftIcon={Pencil}
              onClick={() => setEditOpen(true)}
            >
              Edit Profile
            </Button>
            <Button
              variant={employee.status === 'active' ? 'danger' : 'primary'}
              leftIcon={employee.status === 'active' ? UserMinus : UserPlus}
              onClick={() => setStatusDialogOpen(true)}
            >
              {employee.status === 'active' ? 'Deactivate' : 'Reactivate'}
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

      <div className="grid gap-6 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <CardHeader
            title="Contact & Organization Details"
            description="Employee contact metadata and operational pod assignment"
          />
          <CardContent className="grid gap-4 sm:grid-cols-2">
            <div className="rounded-lg border border-slate-100 bg-slate-50/70 p-3.5">
              <p className="flex items-center gap-1.5 text-xs font-medium text-slate-500">
                <Mail className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Work Email</span>
              </p>
              <p className="mt-1 text-sm font-medium text-slate-900">
                {employee.email}
              </p>
            </div>

            <div className="rounded-lg border border-slate-100 bg-slate-50/70 p-3.5">
              <p className="flex items-center gap-1.5 text-xs font-medium text-slate-500">
                <Phone className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Phone Number</span>
              </p>
              <p className="mt-1 text-sm font-medium text-slate-900">
                {employee.phone ?? 'Not provided'}
              </p>
            </div>

            <div className="rounded-lg border border-slate-100 bg-slate-50/70 p-3.5">
              <p className="flex items-center gap-1.5 text-xs font-medium text-slate-500">
                <Layers className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Assigned Pod</span>
              </p>
              <p className="mt-1 text-sm font-medium text-slate-900">
                {employee.podName ?? 'Unassigned'}
              </p>
            </div>

            <div className="rounded-lg border border-slate-100 bg-slate-50/70 p-3.5">
              <p className="flex items-center gap-1.5 text-xs font-medium text-slate-500">
                <Briefcase className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Employment Status</span>
              </p>
              <div className="mt-1">
                <StatusBadge
                  label={employee.status === 'active' ? 'Active' : 'Inactive'}
                  tone={employee.status === 'active' ? 'success' : 'neutral'}
                  dot
                />
              </div>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader
            title="Weekly-Off Information"
            description="Configured recurring weekly offs"
          />
          <CardContent className="space-y-3">
            {weeklyOffs.length === 0 ? (
              <div className="flex flex-col items-center justify-center rounded-lg border border-dashed border-slate-200 px-4 py-6 text-center">
                <CalendarOff
                  className="h-5 w-5 text-slate-400"
                  aria-hidden="true"
                />
                <p className="mt-2 text-xs font-medium text-slate-700">
                  No weekly-off patterns configured
                </p>
                <p className="mt-0.5 text-xs text-slate-500">
                  Add weekly offs in the Availability module.
                </p>
              </div>
            ) : (
              weeklyOffs.map((off) => (
                <div
                  key={off.id}
                  className="rounded-lg border border-amber-200/80 bg-amber-50/60 px-3.5 py-2.5"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-sm font-medium text-slate-900">
                      {formatAvailabilityDay(off.dayOfWeek, off.specificDate)}
                    </span>
                    <StatusBadge
                      label={off.isMandatory ? 'Mandatory Off' : 'Preferred Off'}
                      tone={off.isMandatory ? 'warning' : 'neutral'}
                    />
                  </div>
                  <p className="mt-1 text-xs text-slate-600">
                    Effective: {off.effectiveFrom} →{' '}
                    {off.effectiveTo ?? 'Ongoing'}
                  </p>
                  {off.notes && (
                    <p className="mt-0.5 text-xs text-slate-500">{off.notes}</p>
                  )}
                </div>
              ))
            )}
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader
          title="Assigned Brands & Processes"
          description="Brand and process allocations linked to this employee"
        />
        <CardContent className="p-0">
          <div className="p-4">
            <DataTable
              columns={ASSIGNMENT_COLUMNS}
              data={assignments}
              rowKey={(row) => row.id}
              emptyTitle="No brand or process assignments yet"
              emptyDescription="Assign this employee to one or more D2C brands and processes from the Assignments module."
            />
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader
          title="Availability Information"
          description="Full weekly availability schedule and preferred shift windows"
          action={
            <span className="inline-flex items-center gap-1.5 text-xs text-slate-500">
              <Clock className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{availability.length} rules configured</span>
            </span>
          }
        />
        <CardContent className="p-0">
          <div className="p-4">
            <DataTable
              columns={AVAILABILITY_COLUMNS}
              data={availability}
              rowKey={(row) => row.id}
              emptyTitle="No availability rules configured"
              emptyDescription="Configure availability windows and preferred shifts in the Availability module."
            />
          </div>
        </CardContent>
      </Card>

      <EmployeeFormDialog
        open={editOpen}
        mode="edit"
        initialEmployee={employee}
        pods={pods}
        onClose={() => setEditOpen(false)}
        onSaved={(updated) => {
          setEditOpen(false)
          setSuccessMessage(`Updated profile for ${updated.fullName}.`)
          void refreshProfile()
        }}
      />

      <DeactivateEmployeeDialog
        employee={statusDialogOpen ? employee : null}
        onClose={() => setStatusDialogOpen(false)}
        onUpdated={(updated) => {
          setStatusDialogOpen(false)
          setSuccessMessage(
            updated.status === 'inactive'
              ? `${updated.fullName} has been deactivated.`
              : `${updated.fullName} has been reactivated.`,
          )
          void refreshProfile()
        }}
      />
    </div>
  )
}
