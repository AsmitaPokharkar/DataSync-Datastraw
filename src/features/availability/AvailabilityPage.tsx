import { useCallback, useEffect, useMemo, useState } from 'react'
import {
  CalendarOff,
  Clock,
  Pencil,
  Plus,
  RefreshCw,
  Search,
  SlidersHorizontal,
} from 'lucide-react'
import { PageHeader } from '../../components/common/PageHeader'
import { AlertBanner } from '../../components/ui/AlertBanner'
import { Button } from '../../components/ui/Button'
import { StatCard } from '../../components/ui/Card'
import { DataTable, type TableColumn } from '../../components/ui/DataTable'
import { SelectInput, TextInput } from '../../components/ui/FormFields'
import { StatusBadge } from '../../components/ui/StatusBadge'
import { useDocumentTitle } from '../../hooks/useDocumentTitle'
import {
  listAvailabilityRules,
  type AvailabilityRecord,
} from '../../services/availabilityService'
import {
  listEmployees,
  type EmployeeRecord,
} from '../../services/employeeService'
import type { DbAvailabilityType } from '../../types'
import { AvailabilityFormDialog } from './AvailabilityFormDialog'
import { WEEKDAY_LABELS } from './availabilitySchema'

function formatScheduleTarget(row: AvailabilityRecord): string {
  if (row.specificDate) {
    return `Date: ${row.specificDate}`
  }
  const day = WEEKDAY_LABELS.find((d) => d.value === row.dayOfWeek)
  return `Every ${day?.label ?? 'Unknown'}`
}

export function AvailabilityPage() {
  useDocumentTitle('Availability')

  const [rules, setRules] = useState<AvailabilityRecord[]>([])
  const [employees, setEmployees] = useState<EmployeeRecord[]>([])
  const [loading, setLoading] = useState(true)
  const [errorMessage, setErrorMessage] = useState<string | null>(null)
  const [successMessage, setSuccessMessage] = useState<string | null>(null)

  const [search, setSearch] = useState('')
  const [typeFilter, setTypeFilter] = useState<'all' | DbAvailabilityType>('all')
  const [scopeFilter, setScopeFilter] = useState<'all' | 'weekday' | 'date'>('all')

  const [formState, setFormState] = useState<{
    open: boolean
    mode: 'create' | 'edit' | 'pattern'
    rule: AvailabilityRecord | null
  }>({ open: false, mode: 'create', rule: null })

  const refreshData = useCallback(async () => {
    setLoading(true)
    setErrorMessage(null)

    const [rulesRes, empRes] = await Promise.all([
      listAvailabilityRules(),
      listEmployees(),
    ])

    if (rulesRes.error) {
      setErrorMessage(rulesRes.error)
      setRules([])
    } else {
      setRules(rulesRes.data ?? [])
    }

    if (!empRes.error && empRes.data) {
      setEmployees(empRes.data)
    }

    setLoading(false)
  }, [])

  useEffect(() => {
    let active = true

    async function fetchInitial() {
      const [rulesRes, empRes] = await Promise.all([
        listAvailabilityRules(),
        listEmployees(),
      ])
      if (!active) return

      if (rulesRes.error) {
        setErrorMessage(rulesRes.error)
        setRules([])
      } else {
        setErrorMessage(null)
        setRules(rulesRes.data ?? [])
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

  const filteredRules = useMemo(() => {
    const q = search.trim().toLowerCase()
    return rules.filter((rule) => {
      const matchesType =
        typeFilter === 'all' || rule.availabilityType === typeFilter
      const matchesScope =
        scopeFilter === 'all' ||
        (scopeFilter === 'date'
          ? rule.specificDate !== null
          : rule.specificDate === null)
      const matchesQuery =
        !q ||
        rule.employeeName.toLowerCase().includes(q) ||
        rule.employeeCode.toLowerCase().includes(q) ||
        (rule.notes ?? '').toLowerCase().includes(q)
      return matchesType && matchesScope && matchesQuery
    })
  }, [rules, search, typeFilter, scopeFilter])

  const columns: readonly TableColumn<AvailabilityRecord>[] = useMemo(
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
        key: 'target',
        header: 'Day / Specific Date',
        render: (row) => (
          <div>
            <p className="font-medium text-slate-800">
              {formatScheduleTarget(row)}
            </p>
            <p className="text-xs text-slate-500">
              {row.effectiveFrom} → {row.effectiveTo ?? 'Ongoing'}
            </p>
          </div>
        ),
      },
      {
        key: 'type',
        header: 'Type',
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
        header: 'Shift Window & Rule',
        render: (row) => (
          <div className="space-y-1">
            <p className="text-xs text-slate-700">
              {row.preferredStart && row.preferredEnd
                ? `${row.preferredStart.slice(0, 5)} – ${row.preferredEnd.slice(0, 5)}`
                : 'Full day'}
            </p>
            <StatusBadge
              label={row.isMandatory ? 'Mandatory' : 'Preference'}
              tone={row.isMandatory ? 'danger' : 'neutral'}
            />
          </div>
        ),
      },
      {
        key: 'notes',
        header: 'Notes',
        render: (row) => (
          <span className="text-xs text-slate-500">{row.notes ?? '—'}</span>
        ),
      },
      {
        key: 'actions',
        header: 'Actions',
        align: 'right',
        render: (row) => (
          <Button
            variant="ghost"
            size="sm"
            leftIcon={Pencil}
            onClick={() =>
              setFormState({ open: true, mode: 'edit', rule: row })
            }
          >
            Edit
          </Button>
        ),
      },
    ],
    [],
  )

  return (
    <div className="space-y-6">
      <PageHeader
        title="Availability & Weekly Offs"
        description="Manage employee weekly-off patterns, date-specific availability, preferences, and temporary unavailability."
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
              leftIcon={SlidersHorizontal}
              onClick={() =>
                setFormState({ open: true, mode: 'pattern', rule: null })
              }
            >
              Weekly-Off Pattern
            </Button>
            <Button
              variant="primary"
              leftIcon={Plus}
              onClick={() =>
                setFormState({ open: true, mode: 'create', rule: null })
              }
            >
              Add Rule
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
          label="Weekly-Off Rules"
          value={
            rules.filter((r) => r.availabilityType === 'WEEKLY_OFF').length
          }
          helper="Mandatory weekly off days"
          icon={CalendarOff}
          tone="amber"
        />
        <StatCard
          label="Date Overrides & Blocks"
          value={rules.filter((r) => r.specificDate !== null).length}
          helper="Availability by date & temporary blocks"
          icon={Clock}
          tone="rose"
        />
        <StatCard
          label="Employee Preferences"
          value={
            rules.filter(
              (r) => r.availabilityType === 'PREFERRED' || !r.isMandatory,
            ).length
          }
          helper="Soft scheduling preferences"
          icon={SlidersHorizontal}
          tone="indigo"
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
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search employee or notes..."
            aria-label="Search availability"
            className="pl-9"
          />
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <SelectInput
            value={typeFilter}
            onChange={(e) =>
              setTypeFilter(e.target.value as 'all' | DbAvailabilityType)
            }
            aria-label="Filter by availability type"
            className="w-48"
          >
            <option value="all">All Types</option>
            <option value="WEEKLY_OFF">Weekly Off</option>
            <option value="UNAVAILABLE">Temporary Unavailable</option>
            <option value="PREFERRED">Preferred Shift</option>
            <option value="AVAILABLE">Available</option>
          </SelectInput>

          <SelectInput
            value={scopeFilter}
            onChange={(e) =>
              setScopeFilter(e.target.value as 'all' | 'weekday' | 'date')
            }
            aria-label="Filter by scope"
            className="w-44"
          >
            <option value="all">All Scopes</option>
            <option value="weekday">Recurring Weekday</option>
            <option value="date">Specific Date</option>
          </SelectInput>
        </div>
      </div>

      <DataTable
        columns={columns}
        data={filteredRules}
        rowKey={(row) => row.id}
        isLoading={loading}
        emptyTitle="No availability rules found"
        emptyDescription="Configure a weekly-off pattern, date override, preference, or temporary unavailability."
        emptyAction={
          <Button
            variant="primary"
            size="sm"
            leftIcon={Plus}
            onClick={() =>
              setFormState({ open: true, mode: 'create', rule: null })
            }
          >
            Add Availability Rule
          </Button>
        }
      />

      <AvailabilityFormDialog
        open={formState.open}
        mode={formState.mode}
        initialRule={formState.rule}
        employees={employees}
        onClose={() =>
          setFormState({ open: false, mode: 'create', rule: null })
        }
        onSaved={(message) => {
          setFormState({ open: false, mode: 'create', rule: null })
          setSuccessMessage(message)
          void refreshData()
        }}
      />
    </div>
  )
}
