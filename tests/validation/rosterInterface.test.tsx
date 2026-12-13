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
import { RosterPage } from '../../src/features/roster/RosterPage'
import * as rosterService from '../../src/services/rosterService'
import type { EngineInput } from '../../src/services/scheduling'

vi.mock('../../src/services/rosterService', async () => {
  const actual = await vi.importActual<
    typeof import('../../src/services/rosterService')
  >('../../src/services/rosterService')
  return {
    ...actual,
    loadRosterWorkspace: vi.fn(),
    saveMonthlyRosterToSupabase: vi.fn(),
    saveManualRosterEdit: vi.fn(),
    publishValidatedRoster: vi.fn(),
  }
})

function createWorkspaceSnapshot(): rosterService.RosterWorkspaceSnapshot {
  const engineInput: EngineInput = {
    rosterId: 'draft-2026-12',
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
        podId: 'pod-2',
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
        operatingCalendarMode: 'EXCEPT_HOLIDAYS',
        holidayCalendar: 'GLOBAL',
        status: 'active',
      },
    ],
    processRules: [0, 1, 2, 3, 4, 5, 6].map((day) => ({
      id: `rule-${day}`,
      processId: 'proc-1',
      dayOfWeek: day,
      specificDate: null,
      isOperating: true,
      minimumStaffing: 1,
      shiftStart: '09:00:00',
      shiftEnd: '18:00:00',
      effectiveFrom: '2026-01-01',
      effectiveTo: null,
    })),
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
        id: 'av-1',
        employeeId: 'emp-1',
        dayOfWeek: 0,
        specificDate: null,
        availabilityType: 'WEEKLY_OFF',
        isMandatory: true,
        preferredStart: null,
        preferredEnd: null,
        effectiveFrom: '2026-01-01',
        effectiveTo: null,
        notes: 'Sunday weekly off',
      },
    ],
    leaves: [
      {
        id: 'lv-1',
        employeeId: 'emp-1',
        leaveType: 'ANNUAL',
        startDate: '2026-12-10',
        endDate: '2026-12-10',
        status: 'approved',
      },
      {
        id: 'lv-2',
        employeeId: 'emp-2',
        leaveType: 'COMP_OFF',
        startDate: '2026-12-12',
        endDate: '2026-12-12',
        status: 'approved',
      },
    ],
    holidays: [
      {
        id: 'hol-1',
        name: 'Christmas Day',
        date: '2026-12-25',
        calendarName: 'GLOBAL',
        brandId: null,
        isMandatoryOff: true,
      },
    ],
  }

  return {
    pods: [
      { id: 'pod-1', name: 'Beauty Pod' },
      { id: 'pod-2', name: 'Gear Pod' },
    ],
    engineInput,
    rosterMonthId: null,
    rosterMonthStatus: null,
    savedResult: null,
  }
}

function renderRosterPage() {
  return render(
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
        <RosterPage />
      </MemoryRouter>
    </AuthContext.Provider>,
  )
}

describe('Monthly Roster Interface', () => {
  beforeEach(() => {
    vi.mocked(rosterService.loadRosterWorkspace).mockResolvedValue({
      data: createWorkspaceSnapshot(),
      error: null,
    })
    vi.mocked(rosterService.saveMonthlyRosterToSupabase).mockResolvedValue({
      data: { rosterMonthId: 'rm-2026-12', status: 'validated' },
      error: null,
    })
    vi.mocked(rosterService.saveManualRosterEdit).mockResolvedValue({
      data: 'draft',
      error: null,
    })
    vi.mocked(rosterService.publishValidatedRoster).mockResolvedValue({
      data: true,
      error: null,
    })
  })

  afterEach(() => {
    cleanup()
    vi.clearAllMocks()
  })

  it('generates monthly roster, renders all dates/statuses/coverage, and supports views & filters', async () => {
    renderRosterPage()

    expect(
      await screen.findByText(/no roster generated yet for december 2026/i),
    ).toBeInTheDocument()

    fireEvent.click(
      screen.getByRole('button', { name: /^generate monthly roster$/i }),
    )

    await waitFor(() => {
      expect(rosterService.saveMonthlyRosterToSupabase).toHaveBeenCalledWith(
        2026,
        12,
        expect.objectContaining({ isValid: true, status: 'VALID' }),
        'user-1',
      )
    })

    // Displays both employees & status codes W, WO, L, CO, PH, NA
    expect(screen.getByText('Ananya Rao')).toBeInTheDocument()
    expect(screen.getByText('Rohan Mehta')).toBeInTheDocument()

    // Check specific status cells by accessible label
    expect(
      screen.getByRole('button', { name: 'Ananya Rao 2026-12-10 L' }),
    ).toBeInTheDocument()
    expect(
      screen.getByRole('button', { name: 'Rohan Mehta 2026-12-12 CO' }),
    ).toBeInTheDocument()
    expect(
      screen.getByRole('button', { name: 'Ananya Rao 2026-12-25 PH' }),
    ).toBeInTheDocument()
    expect(
      screen.getByRole('button', { name: 'Ananya Rao 2026-12-06 WO' }),
    ).toBeInTheDocument()

    // Daily coverage row displays 1/1 for operating days
    expect(screen.getAllByText('1/1').length).toBeGreaterThanOrEqual(25)

    // Switch to Pod-Wise view (auto-selects Pod 1 -> hides Rohan Mehta)
    fireEvent.click(screen.getByRole('button', { name: /pod-wise/i }))
    expect(screen.getByText('Ananya Rao')).toBeInTheDocument()
    expect(screen.queryByText('Rohan Mehta')).not.toBeInTheDocument()

    // Switch back to Company-Wide view -> both employees visible
    fireEvent.click(screen.getByRole('button', { name: /company-wide/i }))
    expect(screen.getByText('Rohan Mehta')).toBeInTheDocument()
  }, 15000)

  it('revalidates manual roster edits live before saving and persists impact to Supabase', async () => {
    renderRosterPage()

    await screen.findByText(/no roster generated yet/i)
    fireEvent.click(
      screen.getByRole('button', { name: /^generate monthly roster$/i }),
    )

    // Open manual edit for Ananya Rao on her approved leave date (2026-12-10)
    const leaveCell = await screen.findByRole('button', {
      name: 'Ananya Rao 2026-12-10 L',
    })
    fireEvent.click(leaveCell)

    const dialog = screen.getByRole('dialog')
    // Change status from LEAVE (L) to WORKING (W) -> triggers live revalidation conflict
    fireEvent.change(within(dialog).getByLabelText(/daily roster status/i), {
      target: { value: 'WORKING' },
    })

    expect(
      await within(dialog).findByText(/introduces 1 blocking conflict/i),
    ).toBeInTheDocument()
    expect(
      within(dialog).getByText(/ananya rao cannot work on 2026-12-10/i),
    ).toBeInTheDocument()

    // Save the manual edit
    fireEvent.click(within(dialog).getByRole('button', { name: /save manual edit/i }))

    await waitFor(() => {
      expect(rosterService.saveManualRosterEdit).toHaveBeenCalledWith(
        'rm-2026-12',
        'emp-1',
        '2026-12-10',
        expect.arrayContaining([
          expect.objectContaining({
            rosterStatus: 'WORKING',
            source: 'manual',
          }),
        ]),
        expect.objectContaining({ isValid: false, hasBlockingErrors: true }),
      )
    })

    // Publish button must be disabled when roster is invalid
    expect(
      screen.getByRole('button', { name: /publish roster/i }),
    ).toBeDisabled()
  })
})
