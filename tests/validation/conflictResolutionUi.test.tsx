// @vitest-environment jsdom
import '@testing-library/jest-dom/vitest'
import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { AuthContext } from '../../src/features/auth/authContext'
import { ConflictsPage } from '../../src/features/conflicts/ConflictsPage'
import * as rosterService from '../../src/services/rosterService'
import {
  calculateCoverage,
  validateRoster,
  type EngineInput,
  type EngineRosterEntry,
  type GenerationResult,
} from '../../src/services/scheduling'

vi.mock('../../src/services/rosterService', async () => {
  const actual = await vi.importActual<
    typeof import('../../src/services/rosterService')
  >('../../src/services/rosterService')
  return {
    ...actual,
    loadRosterWorkspace: vi.fn(),
    saveManualRosterEdit: vi.fn(),
    saveMonthlyRosterToSupabase: vi.fn(),
  }
})

function buildSnapshotWithConflicts(): rosterService.RosterWorkspaceSnapshot {
  const engineInput: EngineInput = {
    rosterId: 'rm-2026-12',
    year: 2026,
    month: 12,
    employees: [
      {
        id: 'emp-1',
        employeeCode: 'DS-101',
        fullName: 'Ananya Rao',
        podId: 'pod-1',
        status: 'active',
      },
      {
        id: 'emp-2',
        employeeCode: 'DS-102',
        fullName: 'Rohan Mehta',
        podId: 'pod-1',
        status: 'active',
      },
    ],
    brands: [
      {
        id: 'brand-1',
        name: 'Velora Skincare',
        podId: 'pod-1',
        resourceMode: 'multi_resource',
        status: 'active',
      },
    ],
    processes: [
      {
        id: 'proc-1',
        brandId: 'brand-1',
        name: 'Velora CS',
        processType: 'CS',
        operatingCalendarMode: 'OPERATE_365',
        holidayCalendar: 'GLOBAL',
        status: 'active',
      },
    ],
    processRules: [
      {
        id: 'rule-10',
        processId: 'proc-1',
        dayOfWeek: null,
        specificDate: '2026-12-10',
        isOperating: true,
        minimumStaffing: 1,
        shiftStart: '09:00:00',
        shiftEnd: '18:00:00',
        effectiveFrom: '2026-12-10',
        effectiveTo: null,
      },
    ],
    assignments: [
      {
        id: 'asg-1',
        employeeId: 'emp-1',
        brandId: 'brand-1',
        processId: 'proc-1',
        isPrimary: true,
        allocationWeight: 1,
        effectiveFrom: '2026-01-01',
        effectiveTo: null,
        status: 'active',
      },
      {
        id: 'asg-2',
        employeeId: 'emp-2',
        brandId: 'brand-1',
        processId: 'proc-1',
        isPrimary: true,
        allocationWeight: 1,
        effectiveFrom: '2026-01-01',
        effectiveTo: null,
        status: 'active',
      },
    ],
    availabilityRules: [
      {
        id: 'av-pref',
        employeeId: 'emp-2',
        dayOfWeek: 4,
        specificDate: null,
        availabilityType: 'PREFERRED',
        isMandatory: false,
        preferredStart: '10:00:00',
        preferredEnd: '19:00:00',
        effectiveFrom: '2026-01-01',
        effectiveTo: null,
        notes: 'Prefers 10-19',
      },
    ],
    leaves: [],
    holidays: [],
  }

  const dates = ['2026-12-10']
  const entries: EngineRosterEntry[] = [
    // emp-2 scheduled outside preferred window (warning) & no one on proc-1? Let's make emp-2 NOT working so there is 1 coverage gap!
    {
      id: 'entry-idle',
      rosterId: 'rm-2026-12',
      date: '2026-12-10',
      employeeId: 'emp-2',
      brandId: null,
      processId: null,
      rosterStatus: 'NOT_REQUIRED',
      shiftWindow: null,
      source: 'generated',
      explanation: 'Idle',
    },
  ]

  const coverage = calculateCoverage({
    dates,
    brands: engineInput.brands,
    processes: engineInput.processes,
    processRules: engineInput.processRules,
    holidays: engineInput.holidays,
    entries,
  })
  const validation = validateRoster(engineInput, dates, entries, coverage)

  const savedResult: GenerationResult = {
    rosterId: 'rm-2026-12',
    year: 2026,
    month: 12,
    status: 'INVALID_UNSOLVABLE',
    isValid: false,
    dates,
    entries,
    coverage,
    validation,
    diagnostics: {
      totalWorkingShifts: 0,
      totalWeeklyOffEntries: 0,
      totalLeaveEntries: 0,
      totalCompOffEntries: 0,
      totalHolidayEntries: 0,
      totalNotRequiredEntries: 1,
      unsolvableReasons: validation.blockingConflicts.map((c) => c.explanation),
      preferenceViolationsCount: 0,
    },
  }

  return {
    pods: [{ id: 'pod-1', name: 'Beauty Pod' }],
    engineInput,
    rosterMonthId: 'rm-2026-12',
    rosterMonthStatus: 'draft',
    savedResult,
  }
}

describe('ConflictsPage inspection, resolution & revalidation', () => {
  beforeEach(() => {
    vi.mocked(rosterService.loadRosterWorkspace).mockResolvedValue({
      data: buildSnapshotWithConflicts(),
      error: null,
    })
    vi.mocked(rosterService.saveManualRosterEdit).mockResolvedValue({
      data: 'validated',
      error: null,
    })
  })

  afterEach(() => {
    cleanup()
    vi.clearAllMocks()
  })

  it('displays conflict fields, resolves a coverage gap, and revalidates roster cleanly', async () => {
    render(
      <AuthContext.Provider
        value={{
          user: {
            id: 'user-1',
            email: 'ops@datasync.internal',
            app_metadata: {},
            user_metadata: {},
            aud: 'authenticated',
            created_at: '2026-12-01T00:00:00.000Z',
          },
          session: null,
          isLoading: false,
          isAuthenticated: true,
          signOut: async () => null,
        }}
      >
        <MemoryRouter>
          <ConflictsPage />
        </MemoryRouter>
      </AuthContext.Provider>,
    )

    expect(
      await screen.findByText('Insufficient Staffing'),
    ).toBeInTheDocument()
    expect(screen.getByText('1 / 2')).toBeInTheDocument()
    expect(
      screen.getByRole('button', { name: /blocking mandatory \(1\)/i }),
    ).toBeInTheDocument()

    // Open resolution dialog
    fireEvent.click(screen.getByRole('button', { name: /^resolve$/i }))
    const dialog = screen.getByRole('dialog')

    expect(
      within(dialog).getByText(/this change resolves the selected conflict/i),
    ).toBeInTheDocument()

    fireEvent.click(
      within(dialog).getByRole('button', {
        name: /apply & revalidate roster/i,
      }),
    )

    await waitFor(() => {
      expect(rosterService.saveManualRosterEdit).toHaveBeenCalledWith(
        'rm-2026-12',
        'emp-1',
        '2026-12-10',
        expect.arrayContaining([
          expect.objectContaining({
            rosterStatus: 'WORKING',
            processId: 'proc-1',
          }),
        ]),
        expect.objectContaining({
          isValid: true,
          hasBlockingErrors: false,
        }),
      )
    })

    expect(
      await screen.findByText(/conflict resolved and roster revalidated cleanly/i),
    ).toBeInTheDocument()
  })
})
