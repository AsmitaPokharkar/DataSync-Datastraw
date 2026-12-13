import { useMemo, useState } from 'react'
import { CheckCircle2, ShieldAlert } from 'lucide-react'
import { AlertBanner } from '../../components/ui/AlertBanner'
import { Button } from '../../components/ui/Button'
import { Dialog } from '../../components/ui/Dialog'
import {
  FormField,
  SelectInput,
  TextInput,
} from '../../components/ui/FormFields'
import { StatusBadge } from '../../components/ui/StatusBadge'
import {
  calculateCoverage,
  evaluateEmployeeDateAvailability,
  validateRoster,
  type ConflictDiagnosticView,
  type EngineInput,
  type EngineRosterEntry,
  type EngineRosterStatus,
  type GenerationResult,
} from '../../services/scheduling'

interface ConflictResolutionDialogProps {
  conflict: ConflictDiagnosticView | null
  currentResult: GenerationResult
  engineInput: EngineInput
  isSaving: boolean
  saveError: string | null
  onClose: () => void
  onResolve: (
    employeeId: string,
    date: string,
    replacementEntries: EngineRosterEntry[],
    updatedResult: GenerationResult,
  ) => void
}

function ConflictResolutionBody({
  conflict,
  currentResult,
  engineInput,
  isSaving,
  saveError,
  onClose,
  onResolve,
}: {
  conflict: ConflictDiagnosticView
  currentResult: GenerationResult
  engineInput: EngineInput
  isSaving: boolean
  saveError: string | null
  onClose: () => void
  onResolve: ConflictResolutionDialogProps['onResolve']
}) {
  const defaultEmployeeId =
    conflict.employeeId ?? engineInput.employees[0]?.id ?? ''
  const defaultBrandId =
    conflict.brandId ?? engineInput.brands[0]?.id ?? ''
  const defaultProcessId =
    conflict.processId ??
    engineInput.processes.find((p) => p.brandId === defaultBrandId)?.id ??
    ''

  const isStaffingGap =
    conflict.type === 'coverage_gap' ||
    conflict.type === 'unsolvable' ||
    conflict.type === 'no_available_employee' ||
    conflict.type === 'public_holiday_coverage'

  const [targetEmployeeId, setTargetEmployeeId] = useState(defaultEmployeeId)
  const [nextStatus, setNextStatus] = useState<EngineRosterStatus>(
    isStaffingGap
      ? 'WORKING'
      : conflict.type === 'on_leave'
        ? 'LEAVE'
        : conflict.type === 'weekly_off'
          ? 'WEEKLY_OFF'
          : conflict.type === 'public_holiday' ||
              conflict.type === 'process_closed'
            ? 'PUBLIC_HOLIDAY'
            : 'NOT_REQUIRED',
  )
  const [brandId, setBrandId] = useState(defaultBrandId)
  const [processId, setProcessId] = useState(defaultProcessId)
  const [shiftStart, setShiftStart] = useState('09:00')
  const [shiftEnd, setShiftEnd] = useState('18:00')

  const eligibleEmployees = useMemo(() => {
    return engineInput.employees.map((emp) => {
      const avail = evaluateEmployeeDateAvailability(
        emp.id,
        conflict.date,
        engineInput.availabilityRules,
        engineInput.leaves,
      )
      return {
        employee: emp,
        blocked: avail.isMandatoryBlock || emp.status !== 'active',
        reason:
          emp.status !== 'active' ? 'Inactive' : avail.reason,
      }
    })
  }, [engineInput, conflict.date])

  const replacementEntries = useMemo<EngineRosterEntry[]>(() => {
    if (!targetEmployeeId) return []
    if (nextStatus === 'WORKING') {
      return [
        {
          id: `resolve-${conflict.date}-${processId}-${targetEmployeeId}`,
          rosterId: currentResult.rosterId,
          date: conflict.date,
          employeeId: targetEmployeeId,
          brandId: brandId || null,
          processId: processId || null,
          rosterStatus: 'WORKING',
          shiftWindow: { startTime: shiftStart, endTime: shiftEnd },
          source: 'manual',
          explanation: `Resolved conflict ${conflict.typeLabel}`,
        },
      ]
    }
    return [
      {
        id: `resolve-status-${conflict.date}-${targetEmployeeId}`,
        rosterId: currentResult.rosterId,
        date: conflict.date,
        employeeId: targetEmployeeId,
        brandId: null,
        processId: null,
        rosterStatus: nextStatus,
        shiftWindow: null,
        source: 'manual',
        explanation: `Resolved conflict ${conflict.typeLabel}`,
      },
    ]
  }, [
    targetEmployeeId,
    nextStatus,
    conflict.date,
    conflict.typeLabel,
    processId,
    currentResult.rosterId,
    brandId,
    shiftStart,
    shiftEnd,
  ])

  // Revalidate entire roster immediately with proposed change
  const revalidationPreview = useMemo(() => {
    const unchanged = currentResult.entries.filter(
      (entry) =>
        !(
          entry.employeeId === targetEmployeeId &&
          entry.date === conflict.date
        ),
    )
    const nextEntries = [...unchanged, ...replacementEntries]
    const nextCoverage = calculateCoverage({
      dates: currentResult.dates,
      brands: engineInput.brands,
      processes: engineInput.processes,
      processRules: engineInput.processRules,
      holidays: engineInput.holidays,
      entries: nextEntries,
    })
    const nextValidation = validateRoster(
      engineInput,
      currentResult.dates,
      nextEntries,
      nextCoverage,
    )

    const updatedResult: GenerationResult = {
      ...currentResult,
      status: nextValidation.isValid ? 'VALID' : 'INVALID_UNSOLVABLE',
      isValid: nextValidation.isValid,
      entries: nextEntries,
      coverage: nextCoverage,
      validation: nextValidation,
      diagnostics: {
        ...currentResult.diagnostics,
        totalWorkingShifts: nextEntries.filter(
          (e) => e.rosterStatus === 'WORKING',
        ).length,
        unsolvableReasons: nextValidation.blockingConflicts.map(
          (c) => c.explanation,
        ),
        preferenceViolationsCount: nextValidation.preferenceWarnings.length,
      },
    }

    return {
      updatedResult,
      deltaBlocking:
        nextValidation.blockingConflicts.length -
        currentResult.validation.blockingConflicts.length,
      resolvedTarget: !nextValidation.allConflicts.some(
        (c) => c.id === conflict.id,
      ),
    }
  }, [
    currentResult,
    engineInput,
    targetEmployeeId,
    conflict.date,
    conflict.id,
    replacementEntries,
  ])

  const processesForBrand = engineInput.processes.filter(
    (p) => p.brandId === brandId,
  )

  const workingValidationError =
    nextStatus === 'WORKING' &&
    (!brandId || !processId || !shiftStart || !shiftEnd || shiftStart === shiftEnd)
      ? 'Select a valid brand, process, and distinct shift start/end times.'
      : null

  return (
    <Dialog
      open
      onClose={onClose}
      maxWidthClass="max-w-2xl"
      title={`Inspect & Resolve Conflict · ${conflict.typeLabel}`}
      description={`${conflict.date} · ${conflict.brandName} · ${conflict.processName}`}
      footer={
        <>
          <Button variant="outline" onClick={onClose} disabled={isSaving}>
            Close
          </Button>
          <Button
            variant="primary"
            isLoading={isSaving}
            disabled={!targetEmployeeId || Boolean(workingValidationError)}
            onClick={() =>
              onResolve(
                targetEmployeeId,
                conflict.date,
                replacementEntries,
                revalidationPreview.updatedResult,
              )
            }
          >
            Apply &amp; Revalidate Roster
          </Button>
        </>
      }
    >
      <div className="space-y-4">
        {saveError && <AlertBanner tone="error" message={saveError} />}
        {workingValidationError && (
          <AlertBanner tone="error" message={workingValidationError} />
        )}

        <div className="grid gap-3 rounded-xl border border-slate-200 bg-slate-50/70 p-4 text-xs sm:grid-cols-2">
          <div>
            <span className="text-slate-500">Severity:</span>{' '}
            <StatusBadge
              label={
                conflict.severity === 'error'
                  ? 'Blocking Mandatory'
                  : 'Preference Warning'
              }
              tone={conflict.severity === 'error' ? 'danger' : 'warning'}
              dot
            />
          </div>
          <div>
            <span className="text-slate-500">Affected Employee:</span>{' '}
            <strong className="text-slate-900">{conflict.employeeName}</strong>
          </div>
          <div>
            <span className="text-slate-500">Required Staffing:</span>{' '}
            <strong className="text-slate-900">
              {conflict.requiredStaffing ?? 'N/A'}
            </strong>
          </div>
          <div>
            <span className="text-slate-500">Available Staffing:</span>{' '}
            <strong className="text-slate-900">
              {conflict.availableStaffing ?? 'N/A'}
            </strong>
          </div>
          <div className="sm:col-span-2">
            <p className="font-medium text-slate-800">Explanation</p>
            <p className="mt-0.5 text-slate-600">{conflict.explanation}</p>
          </div>
          <div className="sm:col-span-2">
            <p className="font-medium text-slate-800">Suggested Resolution</p>
            <p className="mt-0.5 text-indigo-700">
              {conflict.suggestedResolution}
            </p>
          </div>
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <FormField label="Employee to Update" htmlFor="res-employee">
            <SelectInput
              id="res-employee"
              value={targetEmployeeId}
              onChange={(e) => setTargetEmployeeId(e.target.value)}
            >
              {eligibleEmployees.map(({ employee, blocked, reason }) => (
                <option key={employee.id} value={employee.id}>
                  {employee.fullName} ({employee.employeeCode})
                  {blocked ? ` — Unavailable (${reason})` : ' — Available'}
                </option>
              ))}
            </SelectInput>
          </FormField>

          <FormField label="Resolution Status" htmlFor="res-status">
            <SelectInput
              id="res-status"
              value={nextStatus}
              onChange={(e) =>
                setNextStatus(e.target.value as EngineRosterStatus)
              }
            >
              <option value="WORKING">W — Assign Working Shift</option>
              <option value="WEEKLY_OFF">WO — Weekly Off</option>
              <option value="LEAVE">L — Leave</option>
              <option value="COMP_OFF">CO — Comp-Off</option>
              <option value="PUBLIC_HOLIDAY">PH — Public Holiday</option>
              <option value="NOT_REQUIRED">NA — Not Required</option>
            </SelectInput>
          </FormField>
        </div>

        {nextStatus === 'WORKING' && (
          <div className="grid gap-4 rounded-xl border border-slate-200 bg-white p-4 sm:grid-cols-2">
            <FormField label="Brand" htmlFor="res-brand">
              <SelectInput
                id="res-brand"
                value={brandId}
                onChange={(e) => {
                  const nextBrand = e.target.value
                  setBrandId(nextBrand)
                  const firstProc =
                    engineInput.processes.find((p) => p.brandId === nextBrand)
                      ?.id ?? ''
                  setProcessId(firstProc)
                }}
              >
                {engineInput.brands.map((b) => (
                  <option key={b.id} value={b.id}>
                    {b.name}
                  </option>
                ))}
              </SelectInput>
            </FormField>

            <FormField label="Process" htmlFor="res-process">
              <SelectInput
                id="res-process"
                value={processId}
                onChange={(e) => setProcessId(e.target.value)}
              >
                {processesForBrand.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name}
                  </option>
                ))}
              </SelectInput>
            </FormField>

            <FormField label="Shift Start" htmlFor="res-start">
              <TextInput
                id="res-start"
                type="time"
                value={shiftStart}
                onChange={(e) => setShiftStart(e.target.value)}
              />
            </FormField>

            <FormField label="Shift End" htmlFor="res-end">
              <TextInput
                id="res-end"
                type="time"
                value={shiftEnd}
                onChange={(e) => setShiftEnd(e.target.value)}
              />
            </FormField>
          </div>
        )}

        {/* Live Post-Resolution Validation Result */}
        <div
          className={`flex items-center justify-between rounded-lg border px-4 py-3 text-xs ${
            revalidationPreview.resolvedTarget
              ? 'border-emerald-200 bg-emerald-50 text-emerald-900'
              : 'border-amber-200 bg-amber-50 text-amber-900'
          }`}
        >
          <span className="flex items-center gap-2 font-medium">
            {revalidationPreview.resolvedTarget ? (
              <CheckCircle2 className="h-4 w-4 text-emerald-600" aria-hidden="true" />
            ) : (
              <ShieldAlert className="h-4 w-4 text-amber-600" aria-hidden="true" />
            )}
            <span>
              {revalidationPreview.resolvedTarget
                ? 'This change resolves the selected conflict.'
                : 'This conflict remains after the proposed edit.'}
            </span>
          </span>
          <span>
            Remaining blocking errors:{' '}
            <strong>
              {revalidationPreview.updatedResult.validation.blockingConflicts.length}
            </strong>
          </span>
        </div>
      </div>
    </Dialog>
  )
}

export function ConflictResolutionDialog({
  conflict,
  currentResult,
  engineInput,
  isSaving,
  saveError,
  onClose,
  onResolve,
}: ConflictResolutionDialogProps) {
  if (!conflict) return null

  return (
    <ConflictResolutionBody
      key={conflict.id}
      conflict={conflict}
      currentResult={currentResult}
      engineInput={engineInput}
      isSaving={isSaving}
      saveError={saveError}
      onClose={onClose}
      onResolve={onResolve}
    />
  )
}
