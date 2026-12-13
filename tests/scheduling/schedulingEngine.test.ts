import { describe, expect, it } from 'vitest'
import {
  doTimeWindowsOverlap,
  planMonthlyRoster,
} from '../../src/services/scheduling'
import { serializeRosterEntriesToCsv } from '../../src/services/exports/rosterExport'
import type { Process } from '../../src/types'

const TIMESTAMP = '2026-12-01T00:00:00.000Z'

describe('scheduling service (React-independent)', () => {
  it('detects overlapping and non-overlapping shift windows', () => {
    expect(
      doTimeWindowsOverlap(
        { startTime: '09:00', endTime: '17:00' },
        { startTime: '16:00', endTime: '20:00' },
      ),
    ).toBe(true)

    expect(
      doTimeWindowsOverlap(
        { startTime: '09:00', endTime: '13:00' },
        { startTime: '13:00', endTime: '17:00' },
      ),
    ).toBe(false)
  })

  it('generates full month date range and reports coverage gaps for empty draft', () => {
    const process: Process = {
      id: 'proc-1',
      brandId: 'brand-1',
      name: 'Support Queue',
      minimumStaffing: 2,
      operatingCalendar: [],
      status: 'active',
      createdAt: TIMESTAMP,
      updatedAt: TIMESTAMP,
    }

    const plan = planMonthlyRoster({
      rosterId: 'roster-2026-12',
      year: 2026,
      month: 12,
      employees: [],
      processes: [process],
      assignments: [],
      availability: [],
      weeklyOffs: [],
      leaves: [],
      holidays: [],
    })

    expect(plan.dates).toHaveLength(31)
    expect(plan.dates[0]).toBe('2026-12-01')
    expect(plan.dates[30]).toBe('2026-12-31')
    expect(plan.validation.isValid).toBe(false)
    expect(plan.validation.coverageGaps).toHaveLength(31)
  })

  it('serializes roster entries to CSV without DOM dependencies', () => {
    const csv = serializeRosterEntriesToCsv([
      {
        id: 'entry-1',
        rosterId: 'roster-1',
        date: '2026-12-15',
        employeeId: 'emp-1',
        brandId: 'brand-1',
        processId: 'proc-1',
        shiftWindow: { startTime: '09:00', endTime: '18:00' },
        source: 'manual',
      },
    ])

    expect(csv).toContain('date,employee_id,brand_id,process_id')
    expect(csv).toContain('2026-12-15,emp-1,brand-1,proc-1,09:00,18:00,manual')
  })
})
