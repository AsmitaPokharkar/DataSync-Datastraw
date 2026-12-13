import { useCallback, useEffect, useMemo, useState } from 'react'
import {
  AlertTriangle,
  CalendarCheck,
  CheckCircle2,
  FlaskConical,
  RefreshCw,
  Send,
  ShieldAlert,
  Sparkles,
} from 'lucide-react'
import { PageHeader } from '../../components/common/PageHeader'
import { AlertBanner } from '../../components/ui/AlertBanner'
import { Button } from '../../components/ui/Button'
import { Card, CardContent, CardHeader, StatCard } from '../../components/ui/Card'
import { EmptyState } from '../../components/ui/EmptyState'
import { FormField, SelectInput } from '../../components/ui/FormFields'
import { LoadingState } from '../../components/ui/LoadingState'
import { StatusBadge } from '../../components/ui/StatusBadge'
import { useAuth } from '../../hooks/useAuth'
import { useDocumentTitle } from '../../hooks/useDocumentTitle'
import {
  loadRosterWorkspace,
  publishValidatedRoster,
  saveManualRosterEdit,
  saveMonthlyRosterToSupabase,
  type RosterWorkspaceSnapshot,
} from '../../services/rosterService'
import {
  generateMonthlyRoster,
  type EngineEmployee,
  type EngineRosterEntry,
  type GenerationResult,
} from '../../services/scheduling'
import type { DbRosterMonthStatus } from '../../types'
import { RosterEditDialog } from './RosterEditDialog'
import { RosterMatrix } from './RosterMatrix'
import { SimulationPanel } from './SimulationPanel'
import {
  computeDailyCoverageAggregates,
  filterEmployeesForRosterView,
  type RosterFilterState,
  type RosterViewMode,
} from './rosterViewUtils'

const MONTH_OPTIONS = [
  { value: 1, label: 'January' },
  { value: 2, label: 'February' },
  { value: 3, label: 'March' },
  { value: 4, label: 'April' },
  { value: 5, label: 'May' },
  { value: 6, label: 'June' },
  { value: 7, label: 'July' },
  { value: 8, label: 'August' },
  { value: 9, label: 'September' },
  { value: 10, label: 'October' },
  { value: 11, label: 'November' },
  { value: 12, label: 'December' },
] as const

const YEAR_OPTIONS = [2025, 2026, 2027, 2028] as const

const VIEW_MODE_OPTIONS: ReadonlyArray<{
  id: RosterViewMode
  label: string
}> = [
  { id: 'company', label: 'Company-Wide' },
  { id: 'pod', label: 'Pod-Wise' },
  { id: 'brand', label: 'Brand-Wise' },
  { id: 'process', label: 'Process-Wise' },
  { id: 'employee', label: 'Employee-Wise' },
]

export function RosterPage() {
  useDocumentTitle('Monthly Roster')
  const { user } = useAuth()

  const [selectedYear, setSelectedYear] = useState(2026)
  const [selectedMonth, setSelectedMonth] = useState(12)
  const [workspaceTab, setWorkspaceTab] = useState<'matrix' | 'simulation'>(
    'matrix',
  )

  const [workspace, setWorkspace] = useState<RosterWorkspaceSnapshot | null>(
    null,
  )
  const [rosterResult, setRosterResult] = useState<GenerationResult | null>(
    null,
  )
  const [rosterMonthId, setRosterMonthId] = useState<string | null>(null)
  const [monthStatus, setMonthStatus] = useState<DbRosterMonthStatus | null>(
    null,
  )

  const [loading, setLoading] = useState(true)
  const [generating, setGenerating] = useState(false)
  const [publishing, setPublishing] = useState(false)
  const [savingEdit, setSavingEdit] = useState(false)
  const [errorMessage, setErrorMessage] = useState<string | null>(null)
  const [successMessage, setSuccessMessage] = useState<string | null>(null)
  const [editSaveError, setEditSaveError] = useState<string | null>(null)

  const [filters, setFilters] = useState<RosterFilterState>({
    viewMode: 'company',
    podId: 'all',
    brandId: 'all',
    processId: 'all',
    employeeId: 'all',
  })

  const [editTarget, setEditTarget] = useState<{
    employee: EngineEmployee
    date: string
    existingEntries: readonly EngineRosterEntry[]
  } | null>(null)

  const refreshWorkspace = useCallback(
    async (year = selectedYear, month = selectedMonth) => {
      setLoading(true)
      setErrorMessage(null)

      const res = await loadRosterWorkspace(year, month)
      if (res.error || !res.data) {
        setErrorMessage(res.error ?? 'Failed to load roster workspace.')
        setWorkspace(null)
        setRosterResult(null)
        setRosterMonthId(null)
        setMonthStatus(null)
      } else {
        setWorkspace(res.data)
        setRosterResult(res.data.savedResult)
        setRosterMonthId(res.data.rosterMonthId)
        setMonthStatus(res.data.rosterMonthStatus)
      }

      setLoading(false)
    },
    [selectedYear, selectedMonth],
  )

  useEffect(() => {
    let active = true

    async function fetchInitial() {
      const res = await loadRosterWorkspace(selectedYear, selectedMonth)
      if (!active) return

      if (res.error || !res.data) {
        setErrorMessage(res.error ?? 'Failed to load roster workspace.')
        setWorkspace(null)
        setRosterResult(null)
        setRosterMonthId(null)
        setMonthStatus(null)
      } else {
        setErrorMessage(null)
        setWorkspace(res.data)
        setRosterResult(res.data.savedResult)
        setRosterMonthId(res.data.rosterMonthId)
        setMonthStatus(res.data.rosterMonthStatus)
      }

      setLoading(false)
    }

    void fetchInitial()
    return () => {
      active = false
    }
  }, [selectedYear, selectedMonth])

  async function handleGenerateRoster() {
    if (!workspace) return
    setGenerating(true)
    setErrorMessage(null)
    setSuccessMessage(null)

    try {
      const generated = generateMonthlyRoster(workspace.engineInput)
      setRosterResult(generated)

      const saveRes = await saveMonthlyRosterToSupabase(
        selectedYear,
        selectedMonth,
        generated,
        user?.id ?? null,
      )

      if (saveRes.error || !saveRes.data) {
        setErrorMessage(
          saveRes.error ??
            'Roster generated locally, but saving to Supabase failed.',
        )
        return
      }

      setRosterMonthId(saveRes.data.rosterMonthId)
      setMonthStatus(saveRes.data.status)

      if (generated.isValid) {
        setSuccessMessage(
          `Monthly roster generated and validated (${generated.diagnostics.totalWorkingShifts} working shifts, 100% minimum coverage satisfied).`,
        )
      } else {
        setErrorMessage(
          `Roster saved as draft with ${generated.validation.blockingConflicts.length} unresolved conflict(s). Cannot mark valid or publish until resolved.`,
        )
      }
    } finally {
      setGenerating(false)
    }
  }

  async function handlePublishRoster() {
    if (!rosterMonthId || !rosterResult) return
    setPublishing(true)
    setErrorMessage(null)
    setSuccessMessage(null)

    try {
      const res = await publishValidatedRoster(
        rosterMonthId,
        rosterResult.isValid,
        user?.id ?? null,
      )
      if (res.error || !res.data) {
        setErrorMessage(res.error ?? 'Failed to publish roster.')
        return
      }
      setMonthStatus('published')
      setSuccessMessage('Validated monthly roster published successfully.')
    } finally {
      setPublishing(false)
    }
  }

  async function handleApplyManualEdit(
    employeeId: string,
    date: string,
    replacementEntries: EngineRosterEntry[],
    updatedResult: GenerationResult,
  ) {
    setEditSaveError(null)
    setSavingEdit(true)

    try {
      let targetMonthId = rosterMonthId

      if (!targetMonthId) {
        const initSave = await saveMonthlyRosterToSupabase(
          selectedYear,
          selectedMonth,
          updatedResult,
          user?.id ?? null,
        )
        if (initSave.error || !initSave.data) {
          setEditSaveError(
            initSave.error ?? 'Failed to initialize roster month in Supabase.',
          )
          return
        }
        targetMonthId = initSave.data.rosterMonthId
        setRosterMonthId(targetMonthId)
        setMonthStatus(initSave.data.status)
      } else {
        const editRes = await saveManualRosterEdit(
          targetMonthId,
          employeeId,
          date,
          replacementEntries,
          updatedResult.validation,
        )
        if (editRes.error || !editRes.data) {
          setEditSaveError(
            editRes.error ?? 'Failed to save manual edit to Supabase.',
          )
          return
        }
        setMonthStatus(editRes.data)
      }

      setRosterResult(updatedResult)
      setEditTarget(null)
      setSuccessMessage(
        updatedResult.isValid
          ? `Manual edit for ${date} saved and revalidated cleanly.`
          : `Manual edit for ${date} saved as draft. ${updatedResult.validation.blockingConflicts.length} conflict(s) remain.`,
      )
    } finally {
      setSavingEdit(false)
    }
  }

  function handleViewModeChange(nextMode: RosterViewMode) {
    setFilters((prev) => {
      if (nextMode === 'company') {
        return {
          viewMode: 'company',
          podId: 'all',
          brandId: 'all',
          processId: 'all',
          employeeId: 'all',
        }
      }
      if (nextMode === 'pod') {
        return {
          ...prev,
          viewMode: 'pod',
          podId:
            prev.podId !== 'all'
              ? prev.podId
              : (workspace?.pods[0]?.id ?? 'all'),
          brandId: 'all',
          processId: 'all',
          employeeId: 'all',
        }
      }
      if (nextMode === 'brand') {
        return {
          ...prev,
          viewMode: 'brand',
          brandId:
            prev.brandId !== 'all'
              ? prev.brandId
              : (workspace?.engineInput.brands[0]?.id ?? 'all'),
          processId: 'all',
          employeeId: 'all',
        }
      }
      if (nextMode === 'process') {
        return {
          ...prev,
          viewMode: 'process',
          processId:
            prev.processId !== 'all'
              ? prev.processId
              : (workspace?.engineInput.processes[0]?.id ?? 'all'),
          employeeId: 'all',
        }
      }
      return {
        ...prev,
        viewMode: 'employee',
        employeeId:
          prev.employeeId !== 'all'
            ? prev.employeeId
            : (workspace?.engineInput.employees[0]?.id ?? 'all'),
      }
    })
  }

  const podsById = useMemo(
    () => new Map((workspace?.pods ?? []).map((p) => [p.id, p.name])),
    [workspace],
  )

  const filteredEmployees = useMemo(() => {
    if (!workspace || !rosterResult) return []
    return filterEmployeesForRosterView(
      workspace.engineInput,
      rosterResult.entries,
      filters,
    )
  }, [workspace, rosterResult, filters])

  const dailyCoverage = useMemo(() => {
    if (!workspace || !rosterResult) return []
    return computeDailyCoverageAggregates(
      rosterResult,
      filters,
      workspace.engineInput.brands,
      workspace.engineInput.processes,
    )
  }, [workspace, rosterResult, filters])

  const periodLabel = `${MONTH_OPTIONS.find((m) => m.value === selectedMonth)?.label ?? ''} ${selectedYear}`

  return (
    <div className="space-y-6">
      <PageHeader
        title="Monthly Roster"
        description="Generate, inspect, manually adjust, and validate complete monthly workforce schedules across pods, brands, and processes."
        badgeLabel={
          monthStatus
            ? monthStatus.charAt(0).toUpperCase() + monthStatus.slice(1)
            : 'Not Generated'
        }
        actions={
          <>
            <Button
              variant="outline"
              leftIcon={FlaskConical}
              onClick={() =>
                setWorkspaceTab((prev) =>
                  prev === 'matrix' ? 'simulation' : 'matrix',
                )
              }
            >
              {workspaceTab === 'matrix'
                ? 'Change Simulation'
                : 'Back to Roster Matrix'}
            </Button>
            <Button
              variant="outline"
              leftIcon={RefreshCw}
              isLoading={loading}
              onClick={() => void refreshWorkspace()}
            >
              Reload
            </Button>
            <Button
              variant="primary"
              leftIcon={Sparkles}
              isLoading={generating}
              disabled={!workspace}
              onClick={() => void handleGenerateRoster()}
            >
              Generate Monthly Roster
            </Button>
            {rosterResult && rosterMonthId && (
              <Button
                variant="secondary"
                leftIcon={Send}
                isLoading={publishing}
                disabled={
                  !rosterResult.isValid || monthStatus === 'published'
                }
                onClick={() => void handlePublishRoster()}
              >
                {monthStatus === 'published' ? 'Published' : 'Publish Roster'}
              </Button>
            )}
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
          onRetry={() => void refreshWorkspace()}
        />
      )}

      {/* Period selector & View/Filter Controls */}
      <Card>
        <CardContent className="space-y-4">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div className="flex flex-wrap items-end gap-3">
              <FormField label="Month" htmlFor="roster-month">
                <SelectInput
                  id="roster-month"
                  value={selectedMonth}
                  onChange={(e) => setSelectedMonth(Number(e.target.value))}
                  className="w-40"
                >
                  {MONTH_OPTIONS.map((m) => (
                    <option key={m.value} value={m.value}>
                      {m.label}
                    </option>
                  ))}
                </SelectInput>
              </FormField>

              <FormField label="Year" htmlFor="roster-year">
                <SelectInput
                  id="roster-year"
                  value={selectedYear}
                  onChange={(e) => setSelectedYear(Number(e.target.value))}
                  className="w-28"
                >
                  {YEAR_OPTIONS.map((y) => (
                    <option key={y} value={y}>
                      {y}
                    </option>
                  ))}
                </SelectInput>
              </FormField>
            </div>

            <div className="flex flex-wrap gap-1 rounded-lg bg-slate-100 p-1">
              {VIEW_MODE_OPTIONS.map((mode) => (
                <button
                  key={mode.id}
                  type="button"
                  onClick={() => handleViewModeChange(mode.id)}
                  className={`cursor-pointer rounded-md px-3 py-1.5 text-xs font-medium transition-colors ${
                    filters.viewMode === mode.id
                      ? 'bg-white text-slate-900 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {mode.label}
                </button>
              ))}
            </div>
          </div>

          <div className="grid gap-3 border-t border-slate-100 pt-4 sm:grid-cols-2 lg:grid-cols-4">
            <FormField label="Filter by Pod" htmlFor="filter-pod">
              <SelectInput
                id="filter-pod"
                value={filters.podId}
                onChange={(e) =>
                  setFilters((prev) => ({ ...prev, podId: e.target.value }))
                }
              >
                <option value="all">All Pods</option>
                {(workspace?.pods ?? []).map((pod) => (
                  <option key={pod.id} value={pod.id}>
                    {pod.name}
                  </option>
                ))}
              </SelectInput>
            </FormField>

            <FormField label="Filter by Brand" htmlFor="filter-brand">
              <SelectInput
                id="filter-brand"
                value={filters.brandId}
                onChange={(e) =>
                  setFilters((prev) => ({
                    ...prev,
                    brandId: e.target.value,
                    processId: 'all',
                  }))
                }
              >
                <option value="all">All Brands</option>
                {(workspace?.engineInput.brands ?? []).map((brand) => (
                  <option key={brand.id} value={brand.id}>
                    {brand.name}
                  </option>
                ))}
              </SelectInput>
            </FormField>

            <FormField label="Filter by Process" htmlFor="filter-process">
              <SelectInput
                id="filter-process"
                value={filters.processId}
                onChange={(e) =>
                  setFilters((prev) => ({
                    ...prev,
                    processId: e.target.value,
                  }))
                }
              >
                <option value="all">All Processes</option>
                {(workspace?.engineInput.processes ?? [])
                  .filter(
                    (p) =>
                      filters.brandId === 'all' ||
                      p.brandId === filters.brandId,
                  )
                  .map((proc) => (
                    <option key={proc.id} value={proc.id}>
                      {proc.name} ({proc.processType})
                    </option>
                  ))}
              </SelectInput>
            </FormField>

            <FormField label="Filter by Employee" htmlFor="filter-employee">
              <SelectInput
                id="filter-employee"
                value={filters.employeeId}
                onChange={(e) =>
                  setFilters((prev) => ({
                    ...prev,
                    employeeId: e.target.value,
                  }))
                }
              >
                <option value="all">All Employees</option>
                {(workspace?.engineInput.employees ?? []).map((emp) => (
                  <option key={emp.id} value={emp.id}>
                    {emp.fullName} ({emp.employeeCode})
                  </option>
                ))}
              </SelectInput>
            </FormField>
          </div>
        </CardContent>
      </Card>

      {loading ? (
        <LoadingState label={`Loading ${periodLabel} roster from Supabase...`} />
      ) : !workspace ? (
        <EmptyState
          title="Unable to load roster workspace"
          description="Check your Supabase connection and ensure migrations have been applied."
          action={
            <Button variant="outline" onClick={() => void refreshWorkspace()}>
              Retry
            </Button>
          }
        />
      ) : workspaceTab === 'simulation' ? (
        <SimulationPanel
          workspaceInput={workspace.engineInput}
          currentRosterResult={rosterResult}
        />
      ) : !rosterResult ? (
        <EmptyState
          icon={CalendarCheck}
          title={`No roster generated yet for ${periodLabel}`}
          description={`Loaded ${workspace.engineInput.employees.length} employees, ${workspace.engineInput.brands.length} brands, and ${workspace.engineInput.processes.length} processes. Click Generate Monthly Roster to solve and validate ${periodLabel}.`}
          action={
            <Button
              variant="primary"
              leftIcon={Sparkles}
              isLoading={generating}
              onClick={() => void handleGenerateRoster()}
            >
              Generate {periodLabel} Roster
            </Button>
          }
        />
      ) : (
        <>
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <StatCard
              label="Validation Status"
              value={rosterResult.isValid ? 'Valid' : 'Invalid'}
              helper={
                rosterResult.isValid
                  ? 'All mandatory rules satisfied'
                  : 'Unsolved blocking conflicts remain'
              }
              icon={rosterResult.isValid ? CheckCircle2 : ShieldAlert}
              tone={rosterResult.isValid ? 'emerald' : 'rose'}
            />
            <StatCard
              label="Working Shifts"
              value={rosterResult.diagnostics.totalWorkingShifts}
              helper={`${filteredEmployees.length} employees in current view`}
              icon={CalendarCheck}
              tone="indigo"
            />
            <StatCard
              label="Unresolved Conflicts"
              value={rosterResult.validation.blockingConflicts.length}
              helper={`${rosterResult.coverage.dailyGaps.length} coverage gap day(s)`}
              icon={ShieldAlert}
              tone={
                rosterResult.validation.blockingConflicts.length > 0
                  ? 'rose'
                  : 'emerald'
              }
            />
            <StatCard
              label="Preference Warnings"
              value={rosterResult.validation.preferenceWarnings.length}
              helper="Soft preference overrides"
              icon={AlertTriangle}
              tone="amber"
            />
          </div>

          {/* Legend */}
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white px-4 py-3 text-xs">
            <div className="flex flex-wrap items-center gap-2">
              <span className="font-semibold text-slate-700">Status Legend:</span>
              <StatusBadge label="W = Working" tone="info" />
              <StatusBadge label="WO = Weekly Off" tone="neutral" />
              <StatusBadge label="L = Leave" tone="warning" />
              <StatusBadge label="CO = Comp-Off" tone="info" />
              <StatusBadge label="PH = Public Holiday" tone="neutral" />
              <StatusBadge label="NA = Not Required" tone="neutral" />
            </div>
            <p className="text-slate-500">
              Click any cell to manually edit and preview live revalidation impact.
            </p>
          </div>

          {/* Full Calendar Matrix */}
          <RosterMatrix
            result={rosterResult}
            engineInput={workspace.engineInput}
            employees={filteredEmployees}
            podsById={podsById}
            dailyCoverage={dailyCoverage}
            onCellClick={(employee, date, existingEntries) => {
              setEditSaveError(null)
              setEditTarget({ employee, date, existingEntries })
            }}
          />

          {/* Brand & Process Coverage Breakdown + Conflict Diagnostics */}
          <div className="grid gap-6 lg:grid-cols-2">
            <Card>
              <CardHeader
                title="Brand & Process Coverage Summary"
                description="Adequate coverage (100%) vs. insufficient coverage (<100%)"
              />
              <CardContent className="space-y-3">
                {rosterResult.coverage.byProcess.length === 0 ? (
                  <p className="text-xs text-slate-500">
                    No active processes configured.
                  </p>
                ) : (
                  rosterResult.coverage.byProcess.map((procCov) => {
                    const adequate = procCov.totalGapShifts === 0
                    const brandName =
                      workspace.engineInput.brands.find(
                        (b) => b.id === procCov.brandId,
                      )?.name ?? 'Brand'
                    return (
                      <div
                        key={procCov.processId}
                        className="flex items-center justify-between gap-3 rounded-lg border border-slate-100 bg-slate-50/70 px-3.5 py-2.5"
                      >
                        <div>
                          <p className="text-sm font-medium text-slate-900">
                            {brandName} · {procCov.processName}
                          </p>
                          <p className="text-xs text-slate-500">
                            {procCov.totalAssignedStaffShifts} /{' '}
                            {procCov.totalRequiredStaffShifts} required shifts (
                            {procCov.operatingDays} operating days)
                          </p>
                        </div>
                        <StatusBadge
                          label={
                            adequate
                              ? `${procCov.coveragePercent}% Adequate`
                              : `${procCov.coveragePercent}% (${procCov.totalGapShifts} gap)`
                          }
                          tone={adequate ? 'success' : 'danger'}
                          dot
                        />
                      </div>
                    )
                  })
                )}
              </CardContent>
            </Card>

            <Card>
              <CardHeader
                title="Conflict & Preference Diagnostics"
                description="Blocking errors vs. non-blocking preference warnings"
              />
              <CardContent className="max-h-80 space-y-2.5 overflow-y-auto">
                {rosterResult.validation.allConflicts.length === 0 ? (
                  <div className="rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-3 text-xs text-emerald-900">
                    Zero blocking conflicts and zero preference warnings.
                  </div>
                ) : (
                  rosterResult.validation.allConflicts.map((conflict) => (
                    <div
                      key={conflict.id}
                      className={`rounded-lg border px-3.5 py-2.5 text-xs ${
                        conflict.severity === 'error'
                          ? 'border-rose-200 bg-rose-50/80 text-rose-900'
                          : 'border-amber-200 bg-amber-50/80 text-amber-900'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-semibold">{conflict.message}</span>
                        <StatusBadge
                          label={
                            conflict.severity === 'error'
                              ? 'Blocking'
                              : 'Preference'
                          }
                          tone={
                            conflict.severity === 'error' ? 'danger' : 'warning'
                          }
                        />
                      </div>
                      <p className="mt-1 opacity-90">{conflict.explanation}</p>
                    </div>
                  ))
                )}
              </CardContent>
            </Card>
          </div>
        </>
      )}

      {workspace && rosterResult && (
        <RosterEditDialog
          target={editTarget}
          currentResult={rosterResult}
          engineInput={workspace.engineInput}
          isSaving={savingEdit}
          saveError={editSaveError}
          onClose={() => {
            setEditTarget(null)
            setEditSaveError(null)
          }}
          onApplyEdit={(empId, date, entries, nextResult) =>
            void handleApplyManualEdit(empId, date, entries, nextResult)
          }
        />
      )}
    </div>
  )
}
