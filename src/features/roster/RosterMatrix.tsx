import { AlertTriangle } from 'lucide-react'
import { EmptyState } from '../../components/ui/EmptyState'
import type {
  EngineEmployee,
  EngineInput,
  EngineRosterEntry,
  EngineRosterStatus,
  GenerationResult,
  SchedulingConflict,
} from '../../services/scheduling'
import { cn } from '../../utils/cn'
import {
  buildCellSummary,
  getShortWeekdayHeader,
  type DailyCoverageAggregate,
} from './rosterViewUtils'

interface RosterMatrixProps {
  result: GenerationResult
  engineInput: EngineInput
  employees: readonly EngineEmployee[]
  podsById: ReadonlyMap<string, string>
  dailyCoverage: readonly DailyCoverageAggregate[]
  onCellClick: (
    employee: EngineEmployee,
    date: string,
    existingEntries: readonly EngineRosterEntry[],
  ) => void
}

function getStatusCellClasses(
  status: EngineRosterStatus,
  hasBlockingConflict: boolean,
  hasWarning: boolean,
  isUnavailable: boolean,
): string {
  if (hasBlockingConflict) {
    return 'border-rose-400 bg-rose-100 text-rose-900 ring-1 ring-rose-400'
  }
  if (status === 'WORKING') {
    return hasWarning
      ? 'border-amber-300 bg-indigo-50 text-indigo-800 ring-1 ring-amber-300'
      : 'border-indigo-200 bg-indigo-50 text-indigo-800'
  }
  if (status === 'WEEKLY_OFF') {
    return isUnavailable
      ? 'border-slate-300 bg-slate-200/80 text-slate-700'
      : 'border-slate-200 bg-slate-100 text-slate-600'
  }
  if (status === 'LEAVE') {
    return 'border-amber-200 bg-amber-50 text-amber-800'
  }
  if (status === 'COMP_OFF') {
    return 'border-sky-200 bg-sky-50 text-sky-800'
  }
  if (status === 'PUBLIC_HOLIDAY') {
    return 'border-purple-200 bg-purple-50 text-purple-800'
  }
  return 'border-slate-200/70 bg-white text-slate-400'
}

export function RosterMatrix({
  result,
  engineInput,
  employees,
  podsById,
  dailyCoverage,
  onCellClick,
}: RosterMatrixProps) {
  if (employees.length === 0) {
    return (
      <EmptyState
        title="No employees match the current roster view"
        description="Adjust the Pod, Brand, Process, or Employee filters above to display employee schedules."
      />
    )
  }

  const entriesByEmpDate = new Map<string, EngineRosterEntry[]>()
  for (const entry of result.entries) {
    const key = `${entry.employeeId}::${entry.date}`
    const list = entriesByEmpDate.get(key)
    if (list) {
      list.push(entry)
    } else {
      entriesByEmpDate.set(key, [entry])
    }
  }

  const conflictsByEmpDate = new Map<string, SchedulingConflict[]>()
  for (const conflict of result.validation.allConflicts) {
    if (!conflict.employeeId) continue
    const key = `${conflict.employeeId}::${conflict.date}`
    const list = conflictsByEmpDate.get(key)
    if (list) {
      list.push(conflict)
    } else {
      conflictsByEmpDate.set(key, [conflict])
    }
  }

  const processNameMap = new Map(
    engineInput.processes.map((p) => [p.id, p.name]),
  )

  return (
    <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-xs">
      <div className="overflow-x-auto">
        <table className="min-w-full border-collapse text-left text-xs">
          <thead className="bg-slate-50">
            <tr className="border-b border-slate-200">
              <th className="sticky left-0 z-20 min-w-52 border-r border-slate-200 bg-slate-50 px-3.5 py-2.5 font-semibold text-slate-700">
                Employee
              </th>
              {result.dates.map((date) => {
                const { dayNum, weekdayShort } = getShortWeekdayHeader(date)
                const isSunday = weekdayShort === 'Sun'
                return (
                  <th
                    key={date}
                    className={cn(
                      'min-w-11 border-r border-slate-200/70 px-1 py-2 text-center font-medium',
                      isSunday ? 'bg-slate-100/80 text-slate-700' : 'text-slate-600',
                    )}
                  >
                    <div className="text-[10px] uppercase text-slate-400">
                      {weekdayShort}
                    </div>
                    <div className="text-xs font-semibold">{dayNum}</div>
                  </th>
                )
              })}
            </tr>

            {/* Daily Coverage Summary Row */}
            <tr className="border-b border-slate-200 bg-slate-50/90">
              <th className="sticky left-0 z-20 border-r border-slate-200 bg-slate-50 px-3.5 py-2 text-[11px] font-semibold tracking-wide text-slate-600 uppercase">
                Daily Coverage (Asg / Min)
              </th>
              {dailyCoverage.map((cov) => {
                const isInsufficient = cov.gap > 0
                const isAdequate = cov.required > 0 && cov.gap === 0
                return (
                  <th
                    key={`cov-${cov.date}`}
                    title={`${cov.date}: ${cov.assigned} assigned / ${cov.required} minimum required`}
                    className={cn(
                      'border-r border-slate-200/70 px-1 py-1.5 text-center text-[11px] font-semibold',
                      isInsufficient
                        ? 'bg-rose-50 text-rose-700'
                        : isAdequate
                          ? 'bg-emerald-50 text-emerald-700'
                          : 'text-slate-400',
                    )}
                  >
                    {cov.required > 0 ? `${cov.assigned}/${cov.required}` : '—'}
                  </th>
                )
              })}
            </tr>
          </thead>

          <tbody className="divide-y divide-slate-100">
            {employees.map((employee) => {
              const podName = employee.podId
                ? podsById.get(employee.podId) ?? 'Pod'
                : 'Unassigned'

              return (
                <tr key={employee.id} className="hover:bg-slate-50/70">
                  <td className="sticky left-0 z-10 border-r border-slate-200 bg-white px-3.5 py-2">
                    <div className="flex items-center justify-between gap-2">
                      <div className="min-w-0">
                        <p className="truncate text-xs font-semibold text-slate-900">
                          {employee.fullName}
                        </p>
                        <p className="truncate text-[11px] text-slate-500">
                          {employee.employeeCode} · {podName}
                        </p>
                      </div>
                      {employee.status === 'inactive' && (
                        <span className="rounded bg-slate-100 px-1.5 py-0.5 text-[10px] font-medium text-slate-500">
                          Inactive
                        </span>
                      )}
                    </div>
                  </td>

                  {result.dates.map((date) => {
                    const cellEntries =
                      entriesByEmpDate.get(`${employee.id}::${date}`) ?? []
                    const summary = buildCellSummary(
                      employee.id,
                      date,
                      cellEntries,
                      engineInput,
                      conflictsByEmpDate,
                    )

                    const tooltipLines = [
                      `${employee.fullName} · ${date} (${summary.primaryStatus})`,
                      ...summary.entries.map((entry) => {
                        const procName = entry.processId
                          ? processNameMap.get(entry.processId) ?? 'Process'
                          : null
                        const windowStr = entry.shiftWindow
                          ? `${entry.shiftWindow.startTime}–${entry.shiftWindow.endTime}`
                          : ''
                        return procName
                          ? `${procName} ${windowStr}`.trim()
                          : entry.explanation
                      }),
                      ...summary.conflicts.map(
                        (c) => `[${c.severity.toUpperCase()}] ${c.message}`,
                      ),
                    ]

                    return (
                      <td
                        key={`${employee.id}-${date}`}
                        className="border-r border-slate-100 p-1 text-center"
                      >
                        <button
                          type="button"
                          onClick={() =>
                            onCellClick(employee, date, cellEntries)
                          }
                          title={tooltipLines.join('\n')}
                          aria-label={`${employee.fullName} ${date} ${summary.code}`}
                          className={cn(
                            'relative inline-flex h-7 w-9 cursor-pointer items-center justify-center rounded border text-[11px] font-semibold transition-transform hover:scale-105 focus-visible:ring-2 focus-visible:ring-indigo-500 focus-visible:outline-none',
                            getStatusCellClasses(
                              summary.primaryStatus,
                              summary.hasBlockingConflict,
                              summary.hasWarning,
                              summary.isUnavailable,
                            ),
                          )}
                        >
                          <span>{summary.code}</span>
                          {(summary.hasBlockingConflict ||
                            summary.hasWarning) && (
                            <AlertTriangle
                              className={cn(
                                'absolute -top-1 -right-1 h-3 w-3 rounded-full bg-white',
                                summary.hasBlockingConflict
                                  ? 'text-rose-600'
                                  : 'text-amber-500',
                              )}
                              aria-hidden="true"
                            />
                          )}
                        </button>
                      </td>
                    )
                  })}
                </tr>
              )
            })}
          </tbody>
        </table>
      </div>
    </div>
  )
}
