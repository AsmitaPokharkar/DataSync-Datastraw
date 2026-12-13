import { useMemo, useState } from 'react'
import { AlertTriangle, CheckCircle2, ShieldAlert } from 'lucide-react'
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
  validateRoster,
  type EngineEmployee,
  type EngineInput,
  type EngineRosterEntry,
  type EngineRosterStatus,
  type GenerationResult,
} from '../../services/scheduling'
import { ROSTER_STATUS_LABELS } from './rosterViewUtils'

interface RosterEditDialogProps {
  target: {
    employee: EngineEmployee
    date: string
    existingEntries: readonly EngineRosterEntry[]
  } | null
  currentResult: GenerationResult
  engineInput: EngineInput
  isSaving: boolean
  saveError: string | null
  onClose: () => void
  onApplyEdit: (
    employeeId: string,
    date: string,
    replacementEntries: EngineRosterEntry[],
    updatedResult: GenerationResult,
  ) => void
}

function RosterEditBody({
  target,
  currentResult,
  engineInput,
  isSaving,
  saveError,
  onClose,
  onApplyEdit,
}: {
  target: NonNullable<RosterEditDialogProps['target']>
  currentResult: GenerationResult
  engineInput: EngineInput
  isSaving: boolean
  saveError: string | null
  onClose: () => void
  onApplyEdit: RosterEditDialogProps['onApplyEdit']
}) {
  const firstEntry = target.existingEntries[0]
  const employeeAssignments = engineInput.assignments.filter(
    (a) =>
      a.employeeId === target.employee.id &&
      a.status === 'active' &&
      target.date >= a.effectiveFrom &&
      (a.effectiveTo === null || target.date <= a.effectiveTo),
  )

  const initialBrandId =
    firstEntry?.brandId ??
    employeeAssignments[0]?.brandId ??
    engineInput.brands[0]?.id ??
    ''
  const initialProcessId =
    firstEntry?.processId ??
    employeeAssignments.find((a) => a.brandId === initialBrandId)?.processId ??
    engineInput.processes.find((p) => p.brandId === initialBrandId)?.id ??
    ''

  const [status, setStatus] = useState<EngineRosterStatus>(
    firstEntry?.rosterStatus ?? 'WORKING',
  )
  const [brandId, setBrandId] = useState(initialBrandId)
  const [processId, setProcessId] = useState(initialProcessId)
  const [shiftStart, setShiftStart] = useState(
    firstEntry?.shiftWindow?.startTime ?? '09:00',
  )
  const [shiftEnd, setShiftEnd] = useState(
    firstEntry?.shiftWindow?.endTime ?? '18:00',
  )
  const [notes, setNotes] = useState(firstEntry?.explanation ?? '')

  const processesForBrand = engineInput.processes.filter(
    (p) => p.brandId === brandId,
  )

  const candidateEntries = useMemo<EngineRosterEntry[]>(() => {
    if (status === 'WORKING') {
      return [
        {
          id: `manual-${target.date}-${processId}-${target.employee.id}`,
          rosterId: currentResult.rosterId,
          date: target.date,
          employeeId: target.employee.id,
          brandId: brandId || null,
          processId: processId || null,
          rosterStatus: 'WORKING',
          shiftWindow: { startTime: shiftStart, endTime: shiftEnd },
          source: 'manual',
          explanation: notes.trim() || 'Manual roster assignment',
        },
      ]
    }

    return [
      {
        id: `manual-status-${target.date}-${target.employee.id}`,
        rosterId: currentResult.rosterId,
        date: target.date,
        employeeId: target.employee.id,
        brandId: null,
        processId: null,
        rosterStatus: status,
        shiftWindow: null,
        source: 'manual',
        explanation:
          notes.trim() || `Manually set to ${ROSTER_STATUS_LABELS[status]}`,
      },
    ]
  }, [
    status,
    target.date,
    target.employee.id,
    currentResult.rosterId,
    brandId,
    processId,
    shiftStart,
    shiftEnd,
    notes,
  ])

  // Live revalidation against full month on every edit before saving
  const previewRevalidation = useMemo(() => {
    const unchangedEntries = currentResult.entries.filter(
      (entry) =>
        !(
          entry.employeeId === target.employee.id && entry.date === target.date
        ),
    )
    const nextEntries = [...unchangedEntries, ...candidateEntries].sort(
      (a, b) => a.date.localeCompare(b.date),
    )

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

    const prevBlockingIds = new Set(
      currentResult.validation.blockingConflicts.map((c) => c.id),
    )
    const nextBlockingIds = new Set(
      nextValidation.blockingConflicts.map((c) => c.id),
    )

    const newConflicts = nextValidation.blockingConflicts.filter(
      (c) => !prevBlockingIds.has(c.id),
    )
    const resolvedConflicts = currentResult.validation.blockingConflicts.filter(
      (c) => !nextBlockingIds.has(c.id),
    )

    const nextResult: GenerationResult = {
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
      nextResult,
      newConflicts,
      resolvedConflicts,
      warnings: nextValidation.preferenceWarnings.filter(
        (w) =>
          w.date === target.date && w.employeeId === target.employee.id,
      ),
    }
  }, [
    currentResult,
    engineInput,
    target.employee.id,
    target.date,
    candidateEntries,
  ])

  const workingValidationError =
    status === 'WORKING' && (!brandId || !processId || shiftStart === shiftEnd)
      ? 'Select a valid brand, process, and distinct shift start/end times.'
      : null

  return (
    <Dialog
      open
      onClose={onClose}
      maxWidthClass="max-w-2xl"
      title={`Edit Roster · ${target.employee.fullName} (${target.date})`}
      description="Changes are revalidated live against leaves, weekly offs, overlaps, assignments, and process coverage before saving."
      footer={
        <>
          <Button variant="outline" onClick={onClose} disabled={isSaving}>
            Cancel
          </Button>
          <Button
            variant="primary"
            disabled={Boolean(workingValidationError)}
            isLoading={isSaving}
            onClick={() =>
              onApplyEdit(
                target.employee.id,
                target.date,
                candidateEntries,
                previewRevalidation.nextResult,
              )
            }
          >
            Save Manual Edit
          </Button>
        </>
      }
    >
      <div className="space-y-4">
        {saveError && <AlertBanner tone="error" message={saveError} />}
        {workingValidationError && (
          <AlertBanner tone="error" message={workingValidationError} />
        )}

        <div className="grid gap-4 sm:grid-cols-2">
          <FormField label="Daily Roster Status" htmlFor="edit-roster-status">
            <SelectInput
              id="edit-roster-status"
              value={status}
              onChange={(e) => setStatus(e.target.value as EngineRosterStatus)}
            >
              <option value="WORKING">W — Working</option>
              <option value="WEEKLY_OFF">WO — Weekly Off</option>
              <option value="LEAVE">L — Leave</option>
              <option value="COMP_OFF">CO — Comp-Off</option>
              <option value="PUBLIC_HOLIDAY">PH — Public Holiday</option>
              <option value="NOT_REQUIRED">NA — Not Required</option>
            </SelectInput>
          </FormField>

          <FormField label="Notes / Reason" htmlFor="edit-roster-notes">
            <TextInput
              id="edit-roster-notes"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Reason for manual adjustment..."
            />
          </FormField>
        </div>

        {status === 'WORKING' && (
          <div className="grid gap-4 rounded-xl border border-slate-200 bg-slate-50/70 p-4 sm:grid-cols-2">
            <FormField label="Brand" htmlFor="edit-roster-brand">
              <SelectInput
                id="edit-roster-brand"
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
                <option value="">Select brand...</option>
                {engineInput.brands.map((b) => (
                  <option key={b.id} value={b.id}>
                    {b.name}
                  </option>
                ))}
              </SelectInput>
            </FormField>

            <FormField label="Process" htmlFor="edit-roster-process">
              <SelectInput
                id="edit-roster-process"
                value={processId}
                onChange={(e) => setProcessId(e.target.value)}
              >
                <option value="">Select process...</option>
                {processesForBrand.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name} ({p.processType})
                  </option>
                ))}
              </SelectInput>
            </FormField>

            <FormField label="Shift Start" htmlFor="edit-roster-start">
              <TextInput
                id="edit-roster-start"
                type="time"
                value={shiftStart}
                onChange={(e) => setShiftStart(e.target.value)}
              />
            </FormField>

            <FormField label="Shift End" htmlFor="edit-roster-end">
              <TextInput
                id="edit-roster-end"
                type="time"
                value={shiftEnd}
                onChange={(e) => setShiftEnd(e.target.value)}
              />
            </FormField>
          </div>
        )}

        {/* Live Revalidation & Impact Preview */}
        <div className="space-y-3 rounded-xl border border-slate-200 bg-white p-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="text-xs font-semibold tracking-wider text-slate-700 uppercase">
              Live Revalidation Impact Preview
            </h3>
            <StatusBadge
              label={
                previewRevalidation.nextResult.isValid
                  ? 'Roster Valid After Edit'
                  : `${previewRevalidation.nextResult.validation.blockingConflicts.length} Blocking Conflict(s)`
              }
              tone={
                previewRevalidation.nextResult.isValid ? 'success' : 'danger'
              }
              dot
            />
          </div>

          {previewRevalidation.resolvedConflicts.length > 0 && (
            <div className="space-y-1 rounded-lg border border-emerald-200 bg-emerald-50 p-3 text-xs text-emerald-900">
              <p className="flex items-center gap-1.5 font-semibold">
                <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                <span>
                  Resolves {previewRevalidation.resolvedConflicts.length}{' '}
                  existing conflict(s):
                </span>
              </p>
              {previewRevalidation.resolvedConflicts.map((c) => (
                <p key={c.id} className="pl-5">
                  {c.message}
                </p>
              ))}
            </div>
          )}

          {previewRevalidation.newConflicts.length > 0 && (
            <div className="space-y-1 rounded-lg border border-rose-200 bg-rose-50 p-3 text-xs text-rose-900">
              <p className="flex items-center gap-1.5 font-semibold">
                <ShieldAlert className="h-3.5 w-3.5" aria-hidden="true" />
                <span>
                  Introduces {previewRevalidation.newConflicts.length} blocking
                  conflict(s):
                </span>
              </p>
              {previewRevalidation.newConflicts.map((c) => (
                <p key={c.id} className="pl-5">
                  {c.message} — {c.explanation}
                </p>
              ))}
            </div>
          )}

          {previewRevalidation.warnings.length > 0 && (
            <div className="space-y-1 rounded-lg border border-amber-200 bg-amber-50 p-3 text-xs text-amber-900">
              <p className="flex items-center gap-1.5 font-semibold">
                <AlertTriangle className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Preference Warning(s):</span>
              </p>
              {previewRevalidation.warnings.map((w) => (
                <p key={w.id} className="pl-5">
                  {w.explanation}
                </p>
              ))}
            </div>
          )}

          {previewRevalidation.newConflicts.length === 0 &&
            previewRevalidation.resolvedConflicts.length === 0 &&
            previewRevalidation.warnings.length === 0 && (
              <p className="text-xs text-slate-500">
                No new conflicts or preference warnings introduced by this edit.
              </p>
            )}
        </div>
      </div>
    </Dialog>
  )
}

export function RosterEditDialog({
  target,
  currentResult,
  engineInput,
  isSaving,
  saveError,
  onClose,
  onApplyEdit,
}: RosterEditDialogProps) {
  if (!target) return null

  return (
    <RosterEditBody
      key={`${target.employee.id}-${target.date}`}
      target={target}
      currentResult={currentResult}
      engineInput={engineInput}
      isSaving={isSaving}
      saveError={saveError}
      onClose={onClose}
      onApplyEdit={onApplyEdit}
    />
  )
}
