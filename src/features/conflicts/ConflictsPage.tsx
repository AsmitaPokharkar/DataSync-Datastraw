import { useCallback, useEffect, useMemo, useState } from 'react'
import {
  AlertTriangle,
  CheckCircle2,
  RefreshCw,
  Search,
  ShieldAlert,
  Wrench,
} from 'lucide-react'
import { PageHeader } from '../../components/common/PageHeader'
import { AlertBanner } from '../../components/ui/AlertBanner'
import { Button } from '../../components/ui/Button'
import { Card, CardContent, StatCard } from '../../components/ui/Card'
import { DataTable, type TableColumn } from '../../components/ui/DataTable'
import { EmptyState } from '../../components/ui/EmptyState'
import {
  FormField,
  SelectInput,
  TextInput,
} from '../../components/ui/FormFields'
import { LoadingState } from '../../components/ui/LoadingState'
import { StatusBadge } from '../../components/ui/StatusBadge'
import { useAuth } from '../../hooks/useAuth'
import { useDocumentTitle } from '../../hooks/useDocumentTitle'
import {
  loadRosterWorkspace,
  saveManualRosterEdit,
  saveMonthlyRosterToSupabase,
  type RosterWorkspaceSnapshot,
} from '../../services/rosterService'
import {
  buildConflictDiagnosticViews,
  calculateCoverage,
  validateRoster,
  type ConflictDiagnosticView,
  type EngineRosterEntry,
  type GenerationResult,
} from '../../services/scheduling'
import { ConflictResolutionDialog } from './ConflictResolutionDialog'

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

type ConflictTab = 'all' | 'blocking' | 'preferences'

export function ConflictsPage() {
  useDocumentTitle('Conflicts & Validation')
  const { user } = useAuth()

  const [year, setYear] = useState(2026)
  const [month, setMonth] = useState(12)
  const [workspace, setWorkspace] = useState<RosterWorkspaceSnapshot | null>(
    null,
  )
  const [rosterResult, setRosterResult] = useState<GenerationResult | null>(
    null,
  )
  const [rosterMonthId, setRosterMonthId] = useState<string | null>(null)

  const [loading, setLoading] = useState(true)
  const [revalidating, setRevalidating] = useState(false)
  const [savingResolution, setSavingResolution] = useState(false)
  const [errorMessage, setErrorMessage] = useState<string | null>(null)
  const [successMessage, setSuccessMessage] = useState<string | null>(null)
  const [resolutionError, setResolutionError] = useState<string | null>(null)

  const [activeTab, setActiveTab] = useState<ConflictTab>('all')
  const [typeFilter, setTypeFilter] = useState('all')
  const [search, setSearch] = useState('')
  const [selectedConflict, setSelectedConflict] =
    useState<ConflictDiagnosticView | null>(null)

  const refreshData = useCallback(async () => {
    setLoading(true)
    setErrorMessage(null)

    const res = await loadRosterWorkspace(year, month)
    if (res.error || !res.data) {
      setErrorMessage(res.error ?? 'Failed to load conflict diagnostics.')
      setWorkspace(null)
      setRosterResult(null)
      setRosterMonthId(null)
    } else {
      setWorkspace(res.data)
      setRosterResult(res.data.savedResult)
      setRosterMonthId(res.data.rosterMonthId)
    }

    setLoading(false)
  }, [year, month])

  useEffect(() => {
    let active = true

    async function fetchInitial() {
      const res = await loadRosterWorkspace(year, month)
      if (!active) return

      if (res.error || !res.data) {
        setErrorMessage(res.error ?? 'Failed to load conflict diagnostics.')
        setWorkspace(null)
        setRosterResult(null)
        setRosterMonthId(null)
      } else {
        setErrorMessage(null)
        setWorkspace(res.data)
        setRosterResult(res.data.savedResult)
        setRosterMonthId(res.data.rosterMonthId)
      }

      setLoading(false)
    }

    void fetchInitial()
    return () => {
      active = false
    }
  }, [year, month])

  async function handleRunRevalidation() {
    if (!workspace || !rosterResult) return
    setRevalidating(true)
    setErrorMessage(null)
    setSuccessMessage(null)

    try {
      const nextCoverage = calculateCoverage({
        dates: rosterResult.dates,
        brands: workspace.engineInput.brands,
        processes: workspace.engineInput.processes,
        processRules: workspace.engineInput.processRules,
        holidays: workspace.engineInput.holidays,
        entries: rosterResult.entries,
      })

      const nextValidation = validateRoster(
        workspace.engineInput,
        rosterResult.dates,
        rosterResult.entries,
        nextCoverage,
      )

      const updatedResult: GenerationResult = {
        ...rosterResult,
        status: nextValidation.isValid ? 'VALID' : 'INVALID_UNSOLVABLE',
        isValid: nextValidation.isValid,
        coverage: nextCoverage,
        validation: nextValidation,
      }

      setRosterResult(updatedResult)

      const saveRes = await saveMonthlyRosterToSupabase(
        year,
        month,
        updatedResult,
        user?.id ?? null,
      )
      if (saveRes.error || !saveRes.data) {
        setErrorMessage(saveRes.error ?? 'Failed to sync validation results.')
        return
      }

      setRosterMonthId(saveRes.data.rosterMonthId)
      setSuccessMessage(
        updatedResult.isValid
          ? 'Full validation passed with 0 blocking conflicts.'
          : `Revalidation completed: ${nextValidation.blockingConflicts.length} blocking conflict(s) and ${nextValidation.preferenceWarnings.length} preference warning(s).`,
      )
    } finally {
      setRevalidating(false)
    }
  }

  async function handleResolveConflict(
    employeeId: string,
    date: string,
    replacementEntries: EngineRosterEntry[],
    updatedResult: GenerationResult,
  ) {
    setResolutionError(null)
    setSavingResolution(true)

    try {
      let targetMonthId = rosterMonthId

      if (!targetMonthId) {
        const initSave = await saveMonthlyRosterToSupabase(
          year,
          month,
          updatedResult,
          user?.id ?? null,
        )
        if (initSave.error || !initSave.data) {
          setResolutionError(
            initSave.error ?? 'Failed to save resolution to Supabase.',
          )
          return
        }
        targetMonthId = initSave.data.rosterMonthId
        setRosterMonthId(targetMonthId)
      } else {
        const editRes = await saveManualRosterEdit(
          targetMonthId,
          employeeId,
          date,
          replacementEntries,
          updatedResult.validation,
        )
        if (editRes.error) {
          setResolutionError(editRes.error)
          return
        }
      }

      setRosterResult(updatedResult)
      setSelectedConflict(null)
      setSuccessMessage(
        updatedResult.isValid
          ? 'Conflict resolved and roster revalidated cleanly.'
          : `Roster updated and revalidated (${updatedResult.validation.blockingConflicts.length} blocking conflict(s) remaining).`,
      )
    } finally {
      setSavingResolution(false)
    }
  }

  const diagnosticViews = useMemo(() => {
    if (!workspace || !rosterResult) return []
    return buildConflictDiagnosticViews(
      workspace.engineInput,
      rosterResult.validation.allConflicts,
    )
  }, [workspace, rosterResult])

  const blockingCount = useMemo(
    () => diagnosticViews.filter((c) => c.severity === 'error').length,
    [diagnosticViews],
  )
  const warningCount = useMemo(
    () => diagnosticViews.filter((c) => c.severity === 'warning').length,
    [diagnosticViews],
  )

  const conflictTypes = useMemo(
    () => Array.from(new Set(diagnosticViews.map((d) => d.type))).sort(),
    [diagnosticViews],
  )

  const filteredDiagnostics = useMemo(() => {
    const q = search.trim().toLowerCase()
    return diagnosticViews.filter((item) => {
      if (activeTab === 'blocking' && item.severity !== 'error') return false
      if (activeTab === 'preferences' && item.severity !== 'warning')
        return false
      if (typeFilter !== 'all' && item.type !== typeFilter) return false
      if (!q) return true
      return (
        item.typeLabel.toLowerCase().includes(q) ||
        item.brandName.toLowerCase().includes(q) ||
        item.processName.toLowerCase().includes(q) ||
        item.employeeName.toLowerCase().includes(q) ||
        item.explanation.toLowerCase().includes(q) ||
        item.date.includes(q)
      )
    })
  }, [diagnosticViews, activeTab, typeFilter, search])

  const columns: readonly TableColumn<ConflictDiagnosticView>[] = useMemo(
    () => [
      {
        key: 'severity',
        header: 'Severity',
        render: (row) => (
          <StatusBadge
            label={
              row.severity === 'error'
                ? 'Blocking Mandatory'
                : 'Preference Warning'
            }
            tone={row.severity === 'error' ? 'danger' : 'warning'}
            dot
          />
        ),
      },
      {
        key: 'type',
        header: 'Conflict Type & Date',
        render: (row) => (
          <div>
            <p className="font-medium text-slate-900">{row.typeLabel}</p>
            <p className="text-xs text-slate-500">{row.date}</p>
          </div>
        ),
      },
      {
        key: 'scope',
        header: 'Brand / Process / Employee',
        render: (row) => (
          <div className="space-y-0.5 text-xs">
            <p className="font-medium text-slate-900">
              {row.brandName} · {row.processName}
            </p>
            <p className="text-slate-600">{row.employeeName}</p>
          </div>
        ),
      },
      {
        key: 'staffing',
        header: 'Req / Avail Staff',
        align: 'center',
        render: (row) =>
          row.requiredStaffing !== null || row.availableStaffing !== null ? (
            <span className="font-medium text-slate-800">
              {row.requiredStaffing ?? '—'} / {row.availableStaffing ?? '—'}
            </span>
          ) : (
            <span className="text-xs text-slate-400">N/A</span>
          ),
      },
      {
        key: 'details',
        header: 'Explanation & Suggested Resolution',
        render: (row) => (
          <div className="max-w-md space-y-1 text-xs">
            <p className="text-slate-700">{row.explanation}</p>
            <p className="text-indigo-700">
              <strong>Suggestion:</strong> {row.suggestedResolution}
            </p>
          </div>
        ),
      },
      {
        key: 'actions',
        header: 'Actions',
        align: 'right',
        render: (row) => (
          <Button
            variant="outline"
            size="sm"
            leftIcon={Wrench}
            onClick={() => {
              setResolutionError(null)
              setSelectedConflict(row)
            }}
          >
            Resolve
          </Button>
        ),
      },
    ],
    [],
  )

  return (
    <div className="space-y-6">
      <PageHeader
        title="Conflict Detection & Validation"
        description="Inspect mandatory blocking conflicts separately from preference warnings, resolve issues, and revalidate rosters."
        badgeLabel={
          rosterResult
            ? rosterResult.isValid
              ? 'Valid Roster'
              : 'Conflicts Detected'
            : 'No Roster Saved'
        }
        actions={
          <>
            <Button
              variant="outline"
              leftIcon={RefreshCw}
              isLoading={loading}
              onClick={() => void refreshData()}
            >
              Reload
            </Button>
            <Button
              variant="primary"
              leftIcon={ShieldAlert}
              isLoading={revalidating}
              disabled={!rosterResult}
              onClick={() => void handleRunRevalidation()}
            >
              Run Full Validation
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

      <Card>
        <CardContent className="flex flex-wrap items-end justify-between gap-4">
          <div className="flex flex-wrap items-end gap-3">
            <FormField label="Month" htmlFor="conf-month">
              <SelectInput
                id="conf-month"
                value={month}
                onChange={(e) => setMonth(Number(e.target.value))}
                className="w-40"
              >
                {MONTH_OPTIONS.map((m) => (
                  <option key={m.value} value={m.value}>
                    {m.label}
                  </option>
                ))}
              </SelectInput>
            </FormField>

            <FormField label="Year" htmlFor="conf-year">
              <SelectInput
                id="conf-year"
                value={year}
                onChange={(e) => setYear(Number(e.target.value))}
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
            {(
              [
                { id: 'all', label: `All (${diagnosticViews.length})` },
                {
                  id: 'blocking',
                  label: `Blocking Mandatory (${blockingCount})`,
                },
                {
                  id: 'preferences',
                  label: `Preference Warnings (${warningCount})`,
                },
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
        </CardContent>
      </Card>

      {loading ? (
        <LoadingState label="Analyzing roster conflicts from Supabase..." />
      ) : !rosterResult ? (
        <EmptyState
          icon={AlertTriangle}
          title="No roster generated for this period"
          description="Generate a roster in the Monthly Roster module first to inspect and resolve conflicts."
        />
      ) : (
        <>
          <div className="grid gap-4 sm:grid-cols-2">
            <StatCard
              label="Blocking Mandatory Conflicts"
              value={blockingCount}
              helper="Must be resolved before roster publication"
              icon={blockingCount === 0 ? CheckCircle2 : ShieldAlert}
              tone={blockingCount === 0 ? 'emerald' : 'rose'}
            />
            <StatCard
              label="Non-Blocking Preference Warnings"
              value={warningCount}
              helper="Employee preference overrides; do not block publication"
              icon={AlertTriangle}
              tone="amber"
            />
          </div>

          <div className="flex flex-col gap-3 rounded-xl border border-slate-200 bg-white p-4 sm:flex-row sm:items-center sm:justify-between">
            <div className="relative flex-1 sm:max-w-sm">
              <Search
                className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-400"
                aria-hidden="true"
              />
              <TextInput
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search brand, process, employee, or date..."
                aria-label="Search conflicts"
                className="pl-9"
              />
            </div>

            <SelectInput
              value={typeFilter}
              onChange={(e) => setTypeFilter(e.target.value)}
              aria-label="Filter by conflict type"
              className="w-56"
            >
              <option value="all">All Conflict Types</option>
              {conflictTypes.map((type) => (
                <option key={type} value={type}>
                  {type.replaceAll('_', ' ')}
                </option>
              ))}
            </SelectInput>
          </div>

          <DataTable
            columns={columns}
            data={filteredDiagnostics}
            rowKey={(row) => row.id}
            isLoading={revalidating}
            emptyTitle="Zero matching conflicts"
            emptyDescription="All mandatory constraints and selected filters are clear for this roster month."
          />
        </>
      )}

      {workspace && rosterResult && (
        <ConflictResolutionDialog
          conflict={selectedConflict}
          currentResult={rosterResult}
          engineInput={workspace.engineInput}
          isSaving={savingResolution}
          saveError={resolutionError}
          onClose={() => {
            setSelectedConflict(null)
            setResolutionError(null)
          }}
          onResolve={(empId, date, entries, nextResult) =>
            void handleResolveConflict(empId, date, entries, nextResult)
          }
        />
      )}
    </div>
  )
}
