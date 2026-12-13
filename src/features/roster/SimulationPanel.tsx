import { useMemo, useState } from 'react'
import {
  ArrowRight,
  CheckCircle2,
  FlaskConical,
  Lock,
  Play,
  ShieldAlert,
} from 'lucide-react'
import { AlertBanner } from '../../components/ui/AlertBanner'
import { Button } from '../../components/ui/Button'
import { Card, CardContent, CardHeader, StatCard } from '../../components/ui/Card'
import {
  FormField,
  SelectInput,
  TextInput,
} from '../../components/ui/FormFields'
import { StatusBadge } from '../../components/ui/StatusBadge'
import {
  buildScenarioASingleResource,
  buildScenarioBMultiResource,
  simulateRosterChange,
  type EngineInput,
  type GenerationResult,
  type SimulationReport,
} from '../../services/scheduling'

interface SimulationPanelProps {
  workspaceInput: EngineInput
  currentRosterResult: GenerationResult | null
}

type SimulationSourceMode = 'live' | 'scenario_a' | 'scenario_b'

export function SimulationPanel({
  workspaceInput,
  currentRosterResult,
}: SimulationPanelProps) {
  const [sourceMode, setSourceMode] = useState<SimulationSourceMode>('scenario_a')
  const [selectedEmployeeId, setSelectedEmployeeId] = useState(
    workspaceInput.employees[0]?.id ?? '',
  )
  const [selectedDate, setSelectedDate] = useState(
    `${workspaceInput.year}-${String(workspaceInput.month).padStart(2, '0')}-15`,
  )
  const [reason, setReason] = useState('Simulated unplanned absence')
  const [report, setReport] = useState<SimulationReport | null>(() => {
    const { input, request } = buildScenarioASingleResource()
    return simulateRosterChange(input, request)
  })

  function runLiveSimulation() {
    if (!selectedEmployeeId || !selectedDate) return
    const nextReport = simulateRosterChange(
      workspaceInput,
      {
        employeeId: selectedEmployeeId,
        unavailableDates: [selectedDate],
        reason,
      },
      currentRosterResult ?? undefined,
    )
    setSourceMode('live')
    setReport(nextReport)
  }

  function runScenarioA() {
    const { input, request } = buildScenarioASingleResource()
    const nextReport = simulateRosterChange(input, request)
    setSourceMode('scenario_a')
    setReport(nextReport)
  }

  function runScenarioB() {
    const { input, request } = buildScenarioBMultiResource()
    const nextReport = simulateRosterChange(input, request)
    setSourceMode('scenario_b')
    setReport(nextReport)
  }

  const activeModeLabel = useMemo(() => {
    if (sourceMode === 'scenario_a') {
      return 'Scenario A — Single-Resource Brand (Solis Nutrition)'
    }
    if (sourceMode === 'scenario_b') {
      return 'Scenario B — Multi-Resource Brand (Velora Skincare)'
    }
    return 'Live Workspace Simulation'
  }, [sourceMode])

  return (
    <div className="space-y-6">
      <AlertBanner
        tone="info"
        message="Sandbox Simulation: Published and saved Supabase rosters are strictly read-only here. No simulation results are written to the database."
      />

      <Card>
        <CardHeader
          title="Roster Change Simulation Runner"
          description="Test employee unavailability on a live workspace roster or run built-in Single-Resource (A) and Multi-Resource (B) scenarios."
          action={
            <div className="flex flex-wrap gap-2">
              <Button variant="outline" size="sm" onClick={runScenarioA}>
                Run Scenario A (Single-Resource)
              </Button>
              <Button variant="outline" size="sm" onClick={runScenarioB}>
                Run Scenario B (Multi-Resource)
              </Button>
            </div>
          }
        />
        <CardContent>
          <div className="grid gap-4 sm:grid-cols-4">
            <FormField label="Employee (Live Roster)" htmlFor="sim-live-emp">
              <SelectInput
                id="sim-live-emp"
                value={selectedEmployeeId}
                onChange={(e) => setSelectedEmployeeId(e.target.value)}
              >
                {workspaceInput.employees.length === 0 ? (
                  <option value="">No workspace employees loaded</option>
                ) : (
                  workspaceInput.employees.map((emp) => (
                    <option key={emp.id} value={emp.id}>
                      {emp.fullName} ({emp.employeeCode})
                    </option>
                  ))
                )}
              </SelectInput>
            </FormField>

            <FormField label="Unavailable Date" htmlFor="sim-live-date">
              <TextInput
                id="sim-live-date"
                type="date"
                value={selectedDate}
                onChange={(e) => setSelectedDate(e.target.value)}
              />
            </FormField>

            <FormField label="Simulation Reason" htmlFor="sim-live-reason">
              <TextInput
                id="sim-live-reason"
                value={reason}
                onChange={(e) => setReason(e.target.value)}
              />
            </FormField>

            <div className="flex items-end">
              <Button
                variant="primary"
                leftIcon={Play}
                disabled={workspaceInput.employees.length === 0}
                onClick={runLiveSimulation}
                className="w-full"
              >
                Simulate Live Impact
              </Button>
            </div>
          </div>
        </CardContent>
      </Card>

      {report && (
        <div className="space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-200 bg-white px-5 py-3.5">
            <div className="flex items-center gap-2.5">
              <FlaskConical
                className="h-4 w-4 text-indigo-600"
                aria-hidden="true"
              />
              <div>
                <p className="text-sm font-semibold text-slate-900">
                  Simulation Report: {activeModeLabel}
                </p>
                <p className="text-xs text-slate-500">
                  Simulated unavailability:{' '}
                  <strong>{report.unavailableEmployee.fullName}</strong> on{' '}
                  <strong>{report.unavailableDates.join(', ')}</strong> (
                  {report.reason})
                </p>
              </div>
            </div>
            <div className="flex items-center gap-2">
              <StatusBadge
                label={
                  report.publishedRosterUntouched
                    ? 'Published Roster Untouched'
                    : ''
                }
                tone="info"
                dot
              />
              <StatusBadge
                label={
                  report.canMaintainCoverage
                    ? 'Coverage Maintained'
                    : 'Coverage Broken'
                }
                tone={report.canMaintainCoverage ? 'success' : 'danger'}
                dot
              />
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <StatCard
              label="Before Simulation"
              value={report.beforeStatus === 'VALID' ? 'Valid' : 'Invalid'}
              helper={`${report.beforeRoster.diagnostics.totalWorkingShifts} working shifts`}
              icon={CheckCircle2}
              tone={report.beforeStatus === 'VALID' ? 'emerald' : 'rose'}
            />
            <StatCard
              label="After Simulation"
              value={report.afterStatus === 'VALID' ? 'Valid' : 'Invalid'}
              helper={`${report.afterRoster.diagnostics.totalWorkingShifts} working shifts`}
              icon={report.canMaintainCoverage ? CheckCircle2 : ShieldAlert}
              tone={report.canMaintainCoverage ? 'emerald' : 'rose'}
            />
            <StatCard
              label="Auto-Reallocated Shifts"
              value={report.reallocatedShifts.length}
              helper="Valid backup assignments used"
              icon={ArrowRight}
              tone="indigo"
            />
            <StatCard
              label="Unresolved Conflicts"
              value={report.unresolvedMandatoryConflicts.length}
              helper="Blocking errors after simulation"
              icon={Lock}
              tone={
                report.unresolvedMandatoryConflicts.length > 0
                  ? 'rose'
                  : 'emerald'
              }
            />
          </div>

          {/* Before & After Brand Coverage Comparison */}
          <Card>
            <CardHeader
              title="Before & After Brand Staffing Comparison"
              description="Recalculated brand coverage percentages and staffing shift deltas"
            />
            <CardContent className="p-0">
              <div className="overflow-x-auto">
                <table className="min-w-full divide-y divide-slate-200 text-left text-sm">
                  <thead className="bg-slate-50 text-xs font-semibold text-slate-600 uppercase">
                    <tr>
                      <th className="px-4 py-3">Brand</th>
                      <th className="px-4 py-3">Mode</th>
                      <th className="px-4 py-3">Before Coverage</th>
                      <th className="px-4 py-3">After Coverage</th>
                      <th className="px-4 py-3">Delta Gaps</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 bg-white">
                    {report.affectedBrands.map((brand) => (
                      <tr key={brand.brandId}>
                        <td className="px-4 py-3 font-medium text-slate-900">
                          {brand.brandName}
                        </td>
                        <td className="px-4 py-3">
                          <StatusBadge
                            label={
                              brand.resourceMode === 'single_resource'
                                ? 'Single-Resource'
                                : 'Multi-Resource'
                            }
                            tone={
                              brand.resourceMode === 'single_resource'
                                ? 'warning'
                                : 'info'
                            }
                          />
                        </td>
                        <td className="px-4 py-3 text-xs text-slate-700">
                          {brand.beforeAssigned}/{brand.beforeRequired} (
                          {brand.beforeCoveragePercent}%)
                        </td>
                        <td className="px-4 py-3 text-xs font-medium text-slate-900">
                          {brand.afterAssigned}/{brand.afterRequired} (
                          {brand.afterCoveragePercent}%)
                        </td>
                        <td className="px-4 py-3">
                          <StatusBadge
                            label={
                              brand.deltaGapShifts > 0
                                ? `+${brand.deltaGapShifts} gap(s)`
                                : '0 new gaps'
                            }
                            tone={
                              brand.deltaGapShifts > 0 ? 'danger' : 'success'
                            }
                          />
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </CardContent>
          </Card>

          {/* Affected Processes & Alternate Resource Analysis */}
          <Card>
            <CardHeader
              title="Affected Processes & Valid Alternate Resource Check"
              description="Only employees with active assignments to the exact brand and process are eligible alternatives"
            />
            <CardContent className="p-0">
              <div className="overflow-x-auto">
                <table className="min-w-full divide-y divide-slate-200 text-left text-sm">
                  <thead className="bg-slate-50 text-xs font-semibold text-slate-600 uppercase">
                    <tr>
                      <th className="px-4 py-3">Brand &amp; Process</th>
                      <th className="px-4 py-3">Date</th>
                      <th className="px-4 py-3">Before → After</th>
                      <th className="px-4 py-3">Alternate Assigned Resource</th>
                      <th className="px-4 py-3">Outcome</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 bg-white">
                    {report.affectedProcesses.map((proc) => (
                      <tr key={`${proc.processId}-${proc.date}`}>
                        <td className="px-4 py-3">
                          <p className="font-medium text-slate-900">
                            {proc.processName}
                          </p>
                          <p className="text-xs text-slate-500">
                            {proc.brandName}
                          </p>
                        </td>
                        <td className="px-4 py-3 text-xs text-slate-600">
                          {proc.date}
                        </td>
                        <td className="px-4 py-3 text-xs font-medium text-slate-800">
                          {proc.beforeAssigned}/{proc.requiredStaffing} →{' '}
                          {proc.afterAssigned}/{proc.requiredStaffing}
                        </td>
                        <td className="px-4 py-3 text-xs">
                          {proc.hasAlternateAssignedResource ? (
                            proc.validAlternateEmployees.length > 0 ? (
                              <span className="text-emerald-700">
                                Available:{' '}
                                {proc.validAlternateEmployees
                                  .map((e) => e.fullName)
                                  .join(', ')}
                              </span>
                            ) : (
                              <span className="text-slate-600">
                                Backup resource assigned &amp; utilized
                              </span>
                            )
                          ) : (
                            <span className="font-medium text-rose-700">
                              None exists (unassigned staff excluded)
                            </span>
                          )}
                        </td>
                        <td className="px-4 py-3">
                          <StatusBadge
                            label={
                              proc.status === 'UNSOLVABLE_GAP'
                                ? `Gap (${proc.gapCount})`
                                : proc.status === 'REALLOCATED'
                                  ? 'Reallocated'
                                  : 'Covered'
                            }
                            tone={
                              proc.status === 'UNSOLVABLE_GAP'
                                ? 'danger'
                                : proc.status === 'REALLOCATED'
                                  ? 'info'
                                  : 'success'
                            }
                            dot
                          />
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </CardContent>
          </Card>

          <div className="grid gap-6 lg:grid-cols-2">
            <Card>
              <CardHeader
                title="Possible Resolutions & Reallocations"
                description="Recommendations strictly validated against active assignments"
              />
              <CardContent className="space-y-2.5 text-xs">
                {report.reallocatedShifts.map((item, index) => (
                  <div
                    key={`${item.date}-${item.processName}-${index}`}
                    className="rounded-lg border border-emerald-200 bg-emerald-50 px-3.5 py-2.5 text-emerald-900"
                  >
                    <strong>Reallocated ({item.date}):</strong>{' '}
                    {item.brandName} · {item.processName} shifted from{' '}
                    {item.previousEmployeeName} to{' '}
                    <strong>{item.replacementEmployeeName}</strong>.
                  </div>
                ))}
                {report.possibleResolutions.map((resText) => (
                  <div
                    key={resText}
                    className="rounded-lg border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-slate-700"
                  >
                    {resText}
                  </div>
                ))}
              </CardContent>
            </Card>

            <Card>
              <CardHeader
                title="Unresolved Mandatory Conflicts"
                description="Blocking constraints preventing a valid simulated roster"
              />
              <CardContent className="space-y-2.5 text-xs">
                {report.unresolvedMandatoryConflicts.length === 0 ? (
                  <div className="rounded-lg border border-emerald-200 bg-emerald-50 px-3.5 py-3 text-emerald-900">
                    Zero unresolved mandatory conflicts. Remaining staff maintain
                    full process coverage.
                  </div>
                ) : (
                  report.unresolvedMandatoryConflicts.map((conflict) => (
                    <div
                      key={conflict.id}
                      className="rounded-lg border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-rose-900"
                    >
                      <p className="font-semibold">{conflict.message}</p>
                      <p className="mt-0.5 opacity-90">
                        {conflict.explanation}
                      </p>
                    </div>
                  ))
                )}
              </CardContent>
            </Card>
          </div>
        </div>
      )}
    </div>
  )
}
