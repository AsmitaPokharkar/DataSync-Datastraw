import { useCallback, useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import {
  AlertTriangle,
  ArrowRight,
  CalendarCheck,
  CalendarDays,
  CalendarOff,
  CheckCircle2,
  RefreshCw,
  Users,
} from 'lucide-react'
import {
  CoverageBarChart,
  type CoverageChartDatum,
} from '../../components/charts/CoverageBarChart'
import { PageHeader } from '../../components/common/PageHeader'
import { SupabaseConnectionTest } from '../../components/SupabaseConnectionTest'
import { AlertBanner } from '../../components/ui/AlertBanner'
import { Button } from '../../components/ui/Button'
import { Card, CardContent, CardHeader, StatCard } from '../../components/ui/Card'
import { EmptyState } from '../../components/ui/EmptyState'
import { LoadingState } from '../../components/ui/LoadingState'
import { StatusBadge } from '../../components/ui/StatusBadge'
import { useDocumentTitle } from '../../hooks/useDocumentTitle'
import {
  loadRosterWorkspace,
  type RosterWorkspaceSnapshot,
} from '../../services/rosterService'
import { buildConflictDiagnosticViews } from '../../services/scheduling'

const MONTH_NAMES = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
] as const

const NOW = new Date()
const DEFAULT_YEAR = NOW.getFullYear()
const DEFAULT_MONTH = NOW.getMonth() + 1

export function DashboardPage() {
  useDocumentTitle('Dashboard')

  const currentYear = DEFAULT_YEAR
  const currentMonth = DEFAULT_MONTH

  const [workspace, setWorkspace] = useState<RosterWorkspaceSnapshot | null>(
    null,
  )
  const [loading, setLoading] = useState(true)
  const [errorMessage, setErrorMessage] = useState<string | null>(null)

  const refreshDashboard = useCallback(async () => {
    setLoading(true)
    setErrorMessage(null)

    const res = await loadRosterWorkspace(currentYear, currentMonth)
    if (res.error || !res.data) {
      setErrorMessage(
        res.error ?? 'Unable to load operational metrics from Supabase.',
      )
      setWorkspace(null)
    } else {
      setWorkspace(res.data)
    }

    setLoading(false)
  }, [currentYear, currentMonth])

  useEffect(() => {
    let active = true

    async function fetchInitial() {
      const res = await loadRosterWorkspace(currentYear, currentMonth)
      if (!active) return

      if (res.error || !res.data) {
        setErrorMessage(
          res.error ?? 'Unable to load operational metrics from Supabase.',
        )
        setWorkspace(null)
      } else {
        setErrorMessage(null)
        setWorkspace(res.data)
      }

      setLoading(false)
    }

    void fetchInitial()
    return () => {
      active = false
    }
  }, [currentYear, currentMonth])

  const monthLabel = `${MONTH_NAMES[currentMonth - 1] ?? 'Month'} ${currentYear}`

  const metrics = useMemo(() => {
    if (!workspace) {
      return {
        activeEmployees: 0,
        podCount: 0,
        coverageLabel: '—',
        coverageHelper: 'Awaiting workspace data',
        pendingLeaves: 0,
        totalLeaves: 0,
        blockingConflicts: 0,
        preferenceWarnings: 0,
      }
    }

    const activeEmployees = workspace.engineInput.employees.filter(
      (e) => e.status === 'active',
    ).length
    const podCount = workspace.pods.length
    const pendingLeaves = workspace.engineInput.leaves.filter(
      (l) => l.status === 'pending',
    ).length
    const totalLeaves = workspace.engineInput.leaves.length

    const saved = workspace.savedResult
    if (!saved) {
      return {
        activeEmployees,
        podCount,
        coverageLabel: 'No roster',
        coverageHelper: `Generate ${monthLabel} roster to measure`,
        pendingLeaves,
        totalLeaves,
        blockingConflicts: 0,
        preferenceWarnings: 0,
      }
    }

    const totalRequired = saved.coverage.byProcess.reduce(
      (sum, p) => sum + p.totalRequiredStaffShifts,
      0,
    )
    const totalAssigned = saved.coverage.byProcess.reduce(
      (sum, p) => sum + p.totalAssignedStaffShifts,
      0,
    )
    const pct =
      totalRequired === 0
        ? 100
        : Math.round((totalAssigned / totalRequired) * 1000) / 10
    const atTarget = saved.coverage.byProcess.filter(
      (p) => p.totalGapShifts === 0,
    ).length

    return {
      activeEmployees,
      podCount,
      coverageLabel: `${pct}%`,
      coverageHelper: `${atTarget} of ${saved.coverage.byProcess.length} processes at target`,
      pendingLeaves,
      totalLeaves,
      blockingConflicts: saved.validation.blockingConflicts.length,
      preferenceWarnings: saved.validation.preferenceWarnings.length,
    }
  }, [workspace, monthLabel])

  const coverageChartData = useMemo<CoverageChartDatum[]>(() => {
    if (!workspace) return []

    const brandById = new Map(
      workspace.engineInput.brands.map((b) => [b.id, b.name]),
    )

    if (workspace.savedResult && workspace.savedResult.coverage.byProcess.length > 0) {
      return workspace.savedResult.coverage.byProcess.slice(0, 8).map((proc) => {
        const brandName = brandById.get(proc.brandId) ?? ''
        const shortLabel = brandName
          ? `${brandName.split(' ')[0]} · ${proc.processName}`
          : proc.processName
        return {
          label:
            shortLabel.length > 22 ? `${shortLabel.slice(0, 19)}…` : shortLabel,
          required: proc.totalRequiredStaffShifts,
          assigned: proc.totalAssignedStaffShifts,
        }
      })
    }

    return []
  }, [workspace])

  const topConflicts = useMemo(() => {
    if (!workspace?.savedResult) return []
    return buildConflictDiagnosticViews(
      workspace.engineInput,
      workspace.savedResult.validation.allConflicts,
    ).slice(0, 5)
  }, [workspace])

  const upcomingLeaves = useMemo(() => {
    if (!workspace) return []
    const employeeNameById = new Map(
      workspace.engineInput.employees.map((e) => [e.id, e.fullName]),
    )
    return [...workspace.engineInput.leaves]
      .filter((l) => l.status === 'pending' || l.status === 'approved')
      .sort((a, b) => a.startDate.localeCompare(b.startDate))
      .slice(0, 4)
      .map((leave) => ({
        ...leave,
        employeeName: employeeNameById.get(leave.employeeId) ?? 'Unknown Employee',
      }))
  }, [workspace])

  const upcomingHolidays = useMemo(() => {
    if (!workspace) return []
    return [...workspace.engineInput.holidays]
      .sort((a, b) => a.date.localeCompare(b.date))
      .slice(0, 6)
  }, [workspace])

  return (
    <div className="space-y-6">
      <PageHeader
        title="Operations Dashboard"
        description={`Live Supabase workforce, leave, holiday, and ${monthLabel} roster coverage metrics.`}
        actions={
          <>
            <Button
              variant="outline"
              size="md"
              leftIcon={RefreshCw}
              onClick={() => void refreshDashboard()}
              isLoading={loading}
            >
              Refresh
            </Button>
            <Link to="/conflicts">
              <Button variant="outline" size="md" leftIcon={AlertTriangle}>
                Review Conflicts
              </Button>
            </Link>
            <Link to="/roster">
              <Button variant="primary" size="md" leftIcon={CalendarCheck}>
                Open Monthly Roster
              </Button>
            </Link>
          </>
        }
      />

      {errorMessage && (
        <AlertBanner
          tone="error"
          message={errorMessage}
          onRetry={() => void refreshDashboard()}
        />
      )}

      {loading && !workspace ? (
        <LoadingState label="Loading live operations metrics from Supabase..." />
      ) : (
        <>
          <section
            aria-label="Key operational metrics"
            className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4"
          >
            <StatCard
              label="Active Workforce"
              value={metrics.activeEmployees}
              helper={`Across ${metrics.podCount} operational pod(s)`}
              icon={Users}
              tone="indigo"
            />
            <StatCard
              label="Process Coverage"
              value={metrics.coverageLabel}
              helper={metrics.coverageHelper}
              icon={CheckCircle2}
              tone="emerald"
            />
            <StatCard
              label="Pending Leaves"
              value={metrics.pendingLeaves}
              helper={`${metrics.totalLeaves} total leave request(s) in system`}
              icon={CalendarOff}
              tone="amber"
            />
            <StatCard
              label="Blocking Conflicts"
              value={metrics.blockingConflicts}
              helper={
                workspace?.savedResult
                  ? `Plus ${metrics.preferenceWarnings} preference warning(s)`
                  : `No saved ${monthLabel} roster yet`
              }
              icon={AlertTriangle}
              tone="rose"
            />
          </section>

          <div className="grid gap-6 lg:grid-cols-5">
            <Card className="lg:col-span-3">
              <CardHeader
                title="Process Staffing vs. Minimum Requirements"
                description={`Required vs. assigned staff shifts across saved ${monthLabel} processes`}
                action={
                  <Link
                    to="/processes"
                    className="inline-flex items-center gap-1 text-xs font-medium text-indigo-600 hover:text-indigo-700"
                  >
                    <span>View processes</span>
                    <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                  </Link>
                }
              />
              <CardContent>
                {coverageChartData.length > 0 ? (
                  <CoverageBarChart data={coverageChartData} />
                ) : (
                  <EmptyState
                    icon={CalendarCheck}
                    title={`No saved roster metrics for ${monthLabel}`}
                    description="Generate or save a monthly roster on the Monthly Roster page to view live process coverage analytics."
                    action={
                      <Link to="/roster">
                        <Button variant="primary" size="sm">
                          Go to Monthly Roster
                        </Button>
                      </Link>
                    }
                  />
                )}
              </CardContent>
            </Card>

            <Card className="lg:col-span-2">
              <CardHeader
                title="Attention Required"
                description="Unresolved roster conflicts & preference warnings"
                action={
                  <Link
                    to="/conflicts"
                    className="inline-flex items-center gap-1 text-xs font-medium text-indigo-600 hover:text-indigo-700"
                  >
                    <span>All conflicts</span>
                    <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                  </Link>
                }
              />
              <CardContent className="p-0">
                {topConflicts.length > 0 ? (
                  <div className="divide-y divide-slate-100">
                    {topConflicts.map((conflict) => (
                      <div key={conflict.id} className="space-y-1.5 px-5 py-3.5">
                        <div className="flex items-center justify-between gap-2">
                          <StatusBadge
                            label={conflict.typeLabel}
                            tone={
                              conflict.severity === 'error' ? 'danger' : 'warning'
                            }
                            dot
                          />
                          <span className="text-xs text-slate-400">
                            {conflict.date}
                          </span>
                        </div>
                        <p className="text-sm font-medium text-slate-900">
                          {conflict.brandName} · {conflict.processName}
                        </p>
                        <p className="text-xs text-slate-500">
                          {conflict.explanation}
                        </p>
                      </div>
                    ))}
                  </div>
                ) : (
                  <div className="p-5">
                    <EmptyState
                      icon={CheckCircle2}
                      title={
                        workspace?.savedResult
                          ? 'No active conflicts'
                          : 'No saved roster yet'
                      }
                      description={
                        workspace?.savedResult
                          ? `${monthLabel} has zero blocking conflicts or warnings.`
                          : `Generate a ${monthLabel} roster to detect coverage gaps and scheduling conflicts.`
                      }
                    />
                  </div>
                )}
              </CardContent>
            </Card>
          </div>

          <div className="grid gap-6 lg:grid-cols-2">
            <Card>
              <CardHeader
                title="Leaves & Public Holidays"
                description="Live leave/comp-off queue and configured holidays from Supabase"
                action={
                  <Link
                    to="/leaves"
                    className="inline-flex items-center gap-1 text-xs font-medium text-indigo-600 hover:text-indigo-700"
                  >
                    <span>Manage leaves</span>
                    <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                  </Link>
                }
              />
              <CardContent className="space-y-4">
                {upcomingLeaves.length > 0 ? (
                  <div className="space-y-2.5">
                    {upcomingLeaves.map((leave) => (
                      <div
                        key={leave.id}
                        className="flex items-center justify-between gap-3 rounded-lg border border-slate-100 bg-slate-50/70 px-3.5 py-2.5"
                      >
                        <div className="min-w-0">
                          <p className="truncate text-sm font-medium text-slate-900">
                            {leave.employeeName}{' '}
                            <span className="font-normal text-slate-500">
                              · {leave.leaveType}
                            </span>
                          </p>
                          <p className="text-xs text-slate-500">
                            {leave.startDate} to {leave.endDate}
                          </p>
                        </div>
                        <StatusBadge
                          label={leave.status}
                          tone={
                            leave.status === 'approved' ? 'success' : 'warning'
                          }
                        />
                      </div>
                    ))}
                  </div>
                ) : (
                  <EmptyState
                    icon={CalendarOff}
                    title="No leave or comp-off requests"
                    description="Create or approve leave requests on the Leaves page."
                  />
                )}

                <div className="border-t border-slate-100 pt-3">
                  <div className="mb-2 flex items-center justify-between">
                    <p className="text-xs font-semibold tracking-wider text-slate-500 uppercase">
                      Configured Holidays
                    </p>
                    <Link
                      to="/holidays"
                      className="inline-flex items-center gap-1 text-xs font-medium text-indigo-600 hover:text-indigo-700"
                    >
                      <span>Holidays</span>
                      <ArrowRight className="h-3 w-3" aria-hidden="true" />
                    </Link>
                  </div>
                  {upcomingHolidays.length > 0 ? (
                    <div className="flex flex-wrap gap-2">
                      {upcomingHolidays.map((holiday) => (
                        <span
                          key={holiday.id}
                          className="inline-flex items-center gap-1.5 rounded-md border border-slate-200 bg-white px-2.5 py-1 text-xs text-slate-700"
                        >
                          <CalendarDays
                            className="h-3 w-3 text-slate-400"
                            aria-hidden="true"
                          />
                          <span className="font-medium">{holiday.name}</span>
                          <span className="text-slate-400">({holiday.date})</span>
                        </span>
                      ))}
                    </div>
                  ) : (
                    <p className="text-xs text-slate-500">
                      No public holidays configured yet.
                    </p>
                  )}
                </div>
              </CardContent>
            </Card>

            <Card>
              <CardHeader
                title="Supabase Client & Schema Status"
                description="Live Supabase Auth, API connectivity, and 12-table migration readiness check"
              />
              <CardContent>
                <SupabaseConnectionTest />
              </CardContent>
            </Card>
          </div>
        </>
      )}
    </div>
  )
}
