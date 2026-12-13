import type { RosterEntry } from '../../types'

/**
 * Pure CSV serialization helper for roster exports (placeholder).
 * Independent of React and DOM APIs.
 */
export function serializeRosterEntriesToCsv(
  entries: readonly RosterEntry[],
): string {
  const header = 'date,employee_id,brand_id,process_id,start_time,end_time,source'
  const rows = entries.map((entry) =>
    [
      entry.date,
      entry.employeeId,
      entry.brandId,
      entry.processId,
      entry.shiftWindow.startTime,
      entry.shiftWindow.endTime,
      entry.source,
    ].join(','),
  )

  return [header, ...rows].join('\n')
}
