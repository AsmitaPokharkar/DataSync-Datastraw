import { useEffect, useState, type FormEvent } from 'react'
import { Calendar, Plus } from 'lucide-react'
import { AlertBanner } from '../../components/ui/AlertBanner'
import { Button } from '../../components/ui/Button'
import { Dialog } from '../../components/ui/Dialog'
import {
  FormField,
  SelectInput,
  TextInput,
} from '../../components/ui/FormFields'
import { LoadingState } from '../../components/ui/LoadingState'
import { StatusBadge } from '../../components/ui/StatusBadge'
import {
  createProcessRule,
  listProcessRules,
  type ProcessRuleRecord,
} from '../../services/processRulesService'
import type { ProcessSummary } from '../../services/processService'
import { WEEKDAY_LABELS } from '../availability/availabilitySchema'
import {
  processRuleFormSchema,
  toProcessRuleMutationInput,
  type ProcessRuleFormValues,
} from './processSchema'

interface ProcessRulesDialogProps {
  process: ProcessSummary | null
  onClose: () => void
}

type FieldErrors = Partial<Record<keyof ProcessRuleFormValues, string>>

function formatRuleTarget(rule: ProcessRuleRecord): string {
  if (rule.specificDate) {
    return `Date: ${rule.specificDate}`
  }
  const day = WEEKDAY_LABELS.find((d) => d.value === rule.dayOfWeek)
  return `Every ${day?.label ?? 'Day'}`
}

function ProcessRulesBody({
  process,
  onClose,
}: {
  process: ProcessSummary
  onClose: () => void
}) {
  const [rules, setRules] = useState<ProcessRuleRecord[]>([])
  const [loading, setLoading] = useState(true)
  const [errorMessage, setErrorMessage] = useState<string | null>(null)
  const [submitting, setSubmitting] = useState(false)
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({})

  const [values, setValues] = useState<ProcessRuleFormValues>(() => {
    const today = new Date().toISOString().slice(0, 10)
    return {
      scope: 'weekday',
      dayOfWeek: 1,
      specificDate: today,
      isOperating: true,
      minimumStaffing: 2,
      shiftStart: '09:00',
      shiftEnd: '18:00',
      effectiveFrom: today,
      effectiveTo: '',
    }
  })

  useEffect(() => {
    let active = true

    async function fetchRules() {
      const res = await listProcessRules(process.id)
      if (!active) return
      if (res.error) {
        setErrorMessage(res.error)
        setRules([])
      } else {
        setErrorMessage(null)
        setRules(res.data ?? [])
      }
      setLoading(false)
    }

    void fetchRules()
    return () => {
      active = false
    }
  }, [process.id])

  function updateField<K extends keyof ProcessRuleFormValues>(
    field: K,
    value: ProcessRuleFormValues[K],
  ) {
    setValues((prev) => ({ ...prev, [field]: value }))
    setFieldErrors((prev) => {
      if (!prev[field]) return prev
      const next = { ...prev }
      delete next[field]
      return next
    })
  }

  async function handleAddRule(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setErrorMessage(null)

    const parsed = processRuleFormSchema.safeParse(values)
    if (!parsed.success) {
      const errors: FieldErrors = {}
      for (const issue of parsed.error.issues) {
        const key = issue.path[0] as keyof ProcessRuleFormValues | undefined
        if (key && !errors[key]) {
          errors[key] = issue.message
        }
      }
      setFieldErrors(errors)
      return
    }

    setFieldErrors({})
    setSubmitting(true)
    try {
      const payload = toProcessRuleMutationInput(process.id, parsed.data)
      const res = await createProcessRule(payload)
      if (res.error || !res.data) {
        setErrorMessage(res.error ?? 'Failed to save process rule.')
        return
      }
      setRules((prev) => [...prev, res.data!])
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <Dialog
      open
      onClose={onClose}
      maxWidthClass="max-w-3xl"
      title={`Operating Rules · ${process.name}`}
      description={`${process.brandName} · Mode: ${process.operatingCalendarMode} · Holiday Calendar: ${process.holidayCalendar}`}
      footer={
        <Button variant="outline" onClick={onClose}>
          Close
        </Button>
      }
    >
      <div className="space-y-5">
        {errorMessage && <AlertBanner tone="error" message={errorMessage} />}

        <form
          onSubmit={(e) => void handleAddRule(e)}
          className="space-y-3 rounded-xl border border-slate-200 bg-slate-50/70 p-4"
          noValidate
        >
          <p className="text-xs font-semibold tracking-wider text-slate-700 uppercase">
            Add Staffing Rule (By Day of Week or Specific Date)
          </p>

          <div className="grid gap-3 sm:grid-cols-3">
            <FormField label="Rule Scope" htmlFor="rule-scope">
              <SelectInput
                id="rule-scope"
                value={values.scope}
                onChange={(e) =>
                  updateField(
                    'scope',
                    e.target.value as ProcessRuleFormValues['scope'],
                  )
                }
              >
                <option value="weekday">Day of Week</option>
                <option value="date">Specific Date</option>
              </SelectInput>
            </FormField>

            {values.scope === 'weekday' ? (
              <FormField
                label="Weekday"
                htmlFor="rule-weekday"
                error={fieldErrors.dayOfWeek}
              >
                <SelectInput
                  id="rule-weekday"
                  value={values.dayOfWeek ?? 1}
                  onChange={(e) =>
                    updateField('dayOfWeek', Number(e.target.value))
                  }
                >
                  {WEEKDAY_LABELS.map((d) => (
                    <option key={d.value} value={d.value}>
                      {d.label}
                    </option>
                  ))}
                </SelectInput>
              </FormField>
            ) : (
              <FormField
                label="Specific Date"
                htmlFor="rule-date"
                error={fieldErrors.specificDate}
              >
                <TextInput
                  id="rule-date"
                  type="date"
                  value={values.specificDate}
                  onChange={(e) => updateField('specificDate', e.target.value)}
                />
              </FormField>
            )}

            <FormField
              label="Minimum Staffing"
              htmlFor="rule-min-staff"
              error={fieldErrors.minimumStaffing}
            >
              <TextInput
                id="rule-min-staff"
                type="number"
                min={0}
                value={values.minimumStaffing}
                disabled={!values.isOperating}
                onChange={(e) =>
                  updateField(
                    'minimumStaffing',
                    e.target.value === '' ? 0 : Number(e.target.value),
                  )
                }
              />
            </FormField>
          </div>

          <div className="grid gap-3 sm:grid-cols-3">
            <FormField label="Shift Start" htmlFor="rule-start">
              <TextInput
                id="rule-start"
                type="time"
                value={values.shiftStart}
                disabled={!values.isOperating}
                onChange={(e) => updateField('shiftStart', e.target.value)}
              />
            </FormField>

            <FormField
              label="Shift End"
              htmlFor="rule-end"
              error={fieldErrors.shiftEnd}
            >
              <TextInput
                id="rule-end"
                type="time"
                value={values.shiftEnd}
                disabled={!values.isOperating}
                onChange={(e) => updateField('shiftEnd', e.target.value)}
              />
            </FormField>

            <div className="flex items-end">
              <Button
                type="submit"
                variant="primary"
                leftIcon={Plus}
                isLoading={submitting}
                className="w-full"
              >
                Add Rule
              </Button>
            </div>
          </div>

          <label className="flex cursor-pointer items-center gap-2 text-xs text-slate-700">
            <input
              type="checkbox"
              checked={values.isOperating}
              onChange={(e) => updateField('isOperating', e.target.checked)}
              className="rounded border-slate-300 text-indigo-600 focus:ring-indigo-500"
            />
            <span>Process operates on this day/date (uncheck to mark closed)</span>
          </label>
        </form>

        <div className="space-y-2">
          <h3 className="flex items-center gap-1.5 text-xs font-semibold tracking-wider text-slate-600 uppercase">
            <Calendar className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Configured Minimum Staffing Rules ({rules.length})</span>
          </h3>

          {loading ? (
            <LoadingState label="Loading process staffing rules..." />
          ) : rules.length === 0 ? (
            <p className="rounded-lg border border-dashed border-slate-200 px-4 py-4 text-center text-xs text-slate-500">
              No weekday or date-specific staffing rules added yet.
            </p>
          ) : (
            <div className="divide-y divide-slate-100 rounded-lg border border-slate-200">
              {rules.map((rule) => (
                <div
                  key={rule.id}
                  className="flex flex-wrap items-center justify-between gap-3 px-4 py-2.5 text-sm"
                >
                  <div>
                    <p className="font-medium text-slate-900">
                      {formatRuleTarget(rule)}
                    </p>
                    <p className="text-xs text-slate-500">
                      {rule.isOperating && rule.shiftStart && rule.shiftEnd
                        ? `${rule.shiftStart.slice(0, 5)} – ${rule.shiftEnd.slice(0, 5)}`
                        : 'Closed'}
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <StatusBadge
                      label={
                        rule.isOperating
                          ? `Min Staff: ${rule.minimumStaffing}`
                          : 'Closed'
                      }
                      tone={rule.isOperating ? 'info' : 'neutral'}
                    />
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </Dialog>
  )
}

export function ProcessRulesDialog({
  process,
  onClose,
}: ProcessRulesDialogProps) {
  if (!process) return null

  return <ProcessRulesBody key={process.id} process={process} onClose={onClose} />
}
