import { useCallback, useEffect, useMemo, useState } from 'react'
import { CalendarDays, Globe2, Pencil, Plus, RefreshCw, Search } from 'lucide-react'
import { PageHeader } from '../../components/common/PageHeader'
import { AlertBanner } from '../../components/ui/AlertBanner'
import { Button } from '../../components/ui/Button'
import { StatCard } from '../../components/ui/Card'
import { DataTable, type TableColumn } from '../../components/ui/DataTable'
import { SelectInput, TextInput } from '../../components/ui/FormFields'
import { StatusBadge } from '../../components/ui/StatusBadge'
import { useDocumentTitle } from '../../hooks/useDocumentTitle'
import { listBrands, type BrandSummary } from '../../services/brandService'
import {
  listPublicHolidays,
  type PublicHolidayRecord,
} from '../../services/holidayService'
import { HolidayFormDialog } from './HolidayFormDialog'

export function HolidaysPage() {
  useDocumentTitle('Public Holidays')

  const [holidays, setHolidays] = useState<PublicHolidayRecord[]>([])
  const [brands, setBrands] = useState<BrandSummary[]>([])
  const [loading, setLoading] = useState(true)
  const [errorMessage, setErrorMessage] = useState<string | null>(null)
  const [successMessage, setSuccessMessage] = useState<string | null>(null)

  const [search, setSearch] = useState('')
  const [calendarFilter, setCalendarFilter] = useState('all')

  const [formState, setFormState] = useState<{
    open: boolean
    mode: 'create' | 'edit'
    holiday: PublicHolidayRecord | null
  }>({ open: false, mode: 'create', holiday: null })

  const refreshData = useCallback(async () => {
    setLoading(true)
    setErrorMessage(null)

    const [holidaysRes, brandsRes] = await Promise.all([
      listPublicHolidays(),
      listBrands(),
    ])

    if (holidaysRes.error) {
      setErrorMessage(holidaysRes.error)
      setHolidays([])
    } else {
      setHolidays(holidaysRes.data ?? [])
    }

    if (!brandsRes.error && brandsRes.data) {
      setBrands(brandsRes.data)
    }

    setLoading(false)
  }, [])

  useEffect(() => {
    let active = true

    async function fetchInitial() {
      const [holidaysRes, brandsRes] = await Promise.all([
        listPublicHolidays(),
        listBrands(),
      ])
      if (!active) return

      if (holidaysRes.error) {
        setErrorMessage(holidaysRes.error)
        setHolidays([])
      } else {
        setErrorMessage(null)
        setHolidays(holidaysRes.data ?? [])
      }

      if (!brandsRes.error && brandsRes.data) {
        setBrands(brandsRes.data)
      }

      setLoading(false)
    }

    void fetchInitial()
    return () => {
      active = false
    }
  }, [])

  const calendarNames = useMemo(
    () =>
      Array.from(new Set(holidays.map((h) => h.calendarName))).sort(),
    [holidays],
  )

  const filteredHolidays = useMemo(() => {
    const q = search.trim().toLowerCase()
    return holidays.filter((holiday) => {
      const matchesCal =
        calendarFilter === 'all' || holiday.calendarName === calendarFilter
      const matchesQuery =
        !q ||
        holiday.name.toLowerCase().includes(q) ||
        holiday.calendarName.toLowerCase().includes(q) ||
        (holiday.brandName ?? '').toLowerCase().includes(q)
      return matchesCal && matchesQuery
    })
  }, [holidays, search, calendarFilter])

  const columns: readonly TableColumn<PublicHolidayRecord>[] = useMemo(
    () => [
      {
        key: 'name',
        header: 'Holiday',
        render: (row) => (
          <div>
            <p className="font-medium text-slate-900">{row.name}</p>
            {row.notes && (
              <p className="text-xs text-slate-500">{row.notes}</p>
            )}
          </div>
        ),
      },
      {
        key: 'date',
        header: 'Date',
        render: (row) => (
          <span className="font-medium text-slate-800">{row.holidayDate}</span>
        ),
      },
      {
        key: 'calendar',
        header: 'Applicable Calendar',
        render: (row) => <StatusBadge label={row.calendarName} tone="info" />,
      },
      {
        key: 'brand',
        header: 'Brand Scope',
        render: (row) => row.brandName ?? 'All Brands in Calendar',
      },
      {
        key: 'mandatory',
        header: 'Rule',
        render: (row) => (
          <StatusBadge
            label={row.isMandatoryOff ? 'Mandatory Off' : 'Observance Only'}
            tone={row.isMandatoryOff ? 'danger' : 'neutral'}
          />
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
              setFormState({ open: true, mode: 'edit', holiday: row })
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
        title="Public Holidays"
        description="Configure holiday dates and applicable regional/brand calendars independently of 365-day process overrides."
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
              variant="primary"
              leftIcon={Plus}
              onClick={() =>
                setFormState({ open: true, mode: 'create', holiday: null })
              }
            >
              Add Holiday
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
          label="Configured Holidays"
          value={holidays.length}
          helper="Across all calendars"
          icon={CalendarDays}
          tone="indigo"
        />
        <StatCard
          label="Applicable Calendars"
          value={calendarNames.length}
          helper={calendarNames.join(', ') || 'GLOBAL'}
          icon={Globe2}
          tone="emerald"
        />
        <StatCard
          label="Mandatory Off Holidays"
          value={holidays.filter((h) => h.isMandatoryOff).length}
          helper="Closed for non-365 processes"
          icon={CalendarDays}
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
            placeholder="Search holiday, calendar, or brand..."
            aria-label="Search holidays"
            className="pl-9"
          />
        </div>

        <SelectInput
          value={calendarFilter}
          onChange={(e) => setCalendarFilter(e.target.value)}
          aria-label="Filter by calendar"
          className="w-48"
        >
          <option value="all">All Calendars</option>
          {calendarNames.map((cal) => (
            <option key={cal} value={cal}>
              {cal}
            </option>
          ))}
        </SelectInput>
      </div>

      <DataTable
        columns={columns}
        data={filteredHolidays}
        rowKey={(row) => row.id}
        isLoading={loading}
        emptyTitle="No holidays configured"
        emptyDescription="Add public holidays and map them to GLOBAL, regional, or brand-specific calendars."
        emptyAction={
          <Button
            variant="primary"
            size="sm"
            leftIcon={Plus}
            onClick={() =>
              setFormState({ open: true, mode: 'create', holiday: null })
            }
          >
            Add Holiday
          </Button>
        }
      />

      <HolidayFormDialog
        open={formState.open}
        mode={formState.mode}
        initialHoliday={formState.holiday}
        brands={brands}
        onClose={() =>
          setFormState({ open: false, mode: 'create', holiday: null })
        }
        onSaved={(saved, mode) => {
          setFormState({ open: false, mode: 'create', holiday: null })
          setSuccessMessage(
            mode === 'create'
              ? `Holiday "${saved.name}" (${saved.holidayDate}) added.`
              : `Holiday "${saved.name}" updated.`,
          )
          void refreshData()
        }}
      />
    </div>
  )
}
