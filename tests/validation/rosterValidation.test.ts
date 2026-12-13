import { describe, expect, it } from 'vitest'
import { validateRosterEntries } from '../../src/services/scheduling'
import type { LeaveRequest, RosterEntry } from '../../src/types'

const TIMESTAMP = '2026-12-01T00:00:00.000Z'

describe('roster validation engine', () => {
  it('flags overlapping assignments for the same employee on the same date', () => {
    const entries: RosterEntry[] = [
      {
        id: 'e1',
        rosterId: 'r1',
        date: '2026-12-10',
        employeeId: 'emp-1',
        brandId: 'b1',
        processId: 'p1',
        shiftWindow: { startTime: '09:00', endTime: '17:00' },
        source: 'manual',
      },
      {
        id: 'e2',
        rosterId: 'r1',
        date: '2026-12-10',
        employeeId: 'emp-1',
        brandId: 'b2',
        processId: 'p2',
        shiftWindow: { startTime: '14:00', endTime: '22:00' },
        source: 'manual',
      },
    ]

    const result = validateRosterEntries({ entries })

    expect(result.isValid).toBe(false)
    expect(result.hasBlockingErrors).toBe(true)
    expect(result.conflicts).toHaveLength(1)
    expect(result.conflicts[0]?.type).toBe('overlap')
  })

  it('flags assignments scheduled during approved leave', () => {
    const entries: RosterEntry[] = [
      {
        id: 'e1',
        rosterId: 'r1',
        date: '2026-12-14',
        employeeId: 'emp-1',
        brandId: 'b1',
        processId: 'p1',
        shiftWindow: { startTime: '09:00', endTime: '18:00' },
        source: 'generated',
      },
    ]

    const leaves: LeaveRequest[] = [
      {
        id: 'leave-1',
        employeeId: 'emp-1',
        leaveType: 'annual',
        startDate: '2026-12-12',
        endDate: '2026-12-16',
        status: 'approved',
        createdAt: TIMESTAMP,
        updatedAt: TIMESTAMP,
      },
    ]

    const result = validateRosterEntries({ entries, leaves })

    expect(result.isValid).toBe(false)
    expect(result.conflicts.some((c) => c.type === 'on_leave')).toBe(true)
  })
})
