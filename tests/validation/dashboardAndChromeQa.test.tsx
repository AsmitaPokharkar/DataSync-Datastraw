// @vitest-environment jsdom
import '@testing-library/jest-dom/vitest'
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { AppLayout } from '../../src/components/layout/AppLayout'
import { AuthContext } from '../../src/features/auth/authContext'
import { ConflictResolutionDialog } from '../../src/features/conflicts/ConflictResolutionDialog'
import { DashboardPage } from '../../src/features/dashboard/DashboardPage'
import { LeavesPage } from '../../src/features/leaves/LeavesPage'
import * as employeeService from '../../src/services/employeeService'
import * as leaveService from '../../src/services/leaveService'
import * as rosterService from '../../src/services/rosterService'
import {
  buildConflictDiagnosticViews,
  generateMonthlyRoster,
  type EngineInput,
} from '../../src/services/scheduling'

vi.mock('../../src/components/SupabaseConnectionTest', () => ({
  SupabaseConnectionTest: () => (
    <div data-testid="supabase-connection-check">Live check mocked</div>
  ),
}))

vi.mock('../../src/components/charts/CoverageBarChart', () => ({
  CoverageBarChart: ({ data }: { data: Array<{ label: string }> }) => (
    <div data-testid="coverage-bar-chart">
      {data.map((d) => d.label).join(', ')}
    </div>
  ),
}))

vi.mock('../../src/services/rosterService', async () => {
  const actual = await vi.importActual<
    typeof import('../../src/services/rosterService')
  >('../../src/services/rosterService')
  return {
    ...actual,
    loadRosterWorkspace: vi.fn(),
  }
})

vi.mock('../../src/services/leaveService', async () => {
  const actual = await vi.importActual<
    typeof import('../../src/services/leaveService')
  >('../../src/services/leaveService')
  return {
    ...actual,
    listLeaveRequests: vi.fn(),
    reviewLeaveRequest: vi.fn(),
  }
})

vi.mock('../../src/services/employeeService', async () => {
  const actual = await vi.importActual<
    typeof import('../../src/services/employeeService')
  >('../../src/services/employeeService')
  return {
    ...actual,
    listEmployees: vi.fn(),
  }
})

function buildLiveWorkspaceSnapshot(): rosterService.RosterWorkspaceSnapshot {
  const engineInput: EngineInput = {
    rosterId: 'rm-live-1',
    year: 2026,
    month: 12,
    employees: [
      {
        id: 'emp-1',
        employeeCode: 'DS-201',
        fullName: 'Meera Kulkarni',
        podId: 'pod-1',
        status: 'active',
      },
    ],
    brands: [
      {
        id: 'brand-1',
        name: 'Aarav Naturals',
        podId: 'pod-1',
        resourceMode: 'single_resource',
        status: 'active',
      },
    ],
    processes: [
      {
        id: 'proc-1',
        brandId: 'brand-1',
        name: 'Support Desk',
        processType: 'CS',
        operatingCalendarMode: 'OPERATE_365',
        holidayCalendar: 'GLOBAL',
        status: 'active',
      },
    ],
    processRules: [
      {
        id: 'rule-1',
        processId: 'proc-1',
        dayOfWeek: null,
        specificDate: null,
        isOperating: true,
        minimumStaffing: 1,
        shiftStart: '09:00',
        shiftEnd: '18:00',
        effectiveFrom: '2026-12-01',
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
        effectiveFrom: '2026-12-01',
        effectiveTo: null,
        status: 'active',
      },
    ],
    availabilityRules: [],
    leaves: [
      {
        id: 'lv-live-1',
        employeeId: 'emp-1',
        leaveType: 'ANNUAL',
        startDate: '2026-12-18',
        endDate: '2026-12-18',
        status: 'pending',
      },
    ],
    holidays: [
      {
        id: 'hol-live-1',
        name: 'Year-End Holiday',
        date: '2026-12-31',
        calendarName: 'GLOBAL',
        brandId: null,
        isMandatoryOff: true,
      },
    ],
  }

  const savedResult = generateMonthlyRoster(engineInput)

  return {
    pods: [{ id: 'pod-1', name: 'Pod Live Alpha' }],
    engineInput,
    rosterMonthId: 'rm-live-1',
    rosterMonthStatus: 'validated',
    savedResult,
  }
}

const AUTH_MOCK = {
  user: {
    id: 'user-qa-1',
    email: 'qa@datasync.internal',
    app_metadata: {},
    user_metadata: { full_name: 'QA Reviewer' },
    aud: 'authenticated',
    created_at: '2026-12-01T00:00:00.000Z',
  },
  session: null,
  isLoading: false,
  isAuthenticated: true,
  signOut: async () => null,
}

beforeEach(() => {
  vi.clearAllMocks()
})

afterEach(() => {
  cleanup()
})

describe('QA Review: Dashboard, Chrome & Workflow Guards', () => {
  it('renders live Supabase workspace data on DashboardPage with zero preview artifacts', async () => {
    const snapshot = buildLiveWorkspaceSnapshot()
    vi.mocked(rosterService.loadRosterWorkspace).mockResolvedValue({
      data: snapshot,
      error: null,
    })

    render(
      <AuthContext.Provider value={AUTH_MOCK}>
        <MemoryRouter initialEntries={['/']}>
          <Routes>
            <Route element={<AppLayout />}>
              <Route path="/" element={<DashboardPage />} />
            </Route>
          </Routes>
        </MemoryRouter>
      </AuthContext.Provider>,
    )

    await waitFor(() => {
      expect(screen.getByText('Meera Kulkarni')).toBeInTheDocument()
    })

    expect(screen.getByText('Year-End Holiday')).toBeInTheDocument()
    expect(screen.getByTestId('coverage-bar-chart')).toHaveTextContent(
      'Aarav · Support Desk',
    )

    // Ensure no legacy preview badges or hardcoded fake counts remain
    expect(screen.queryByText(/UI Preview Workspace/i)).not.toBeInTheDocument()
    expect(screen.queryByText(/Preview Data/i)).not.toBeInTheDocument()
    expect(screen.queryByText(/3 Conflicts/i)).not.toBeInTheDocument()
    expect(screen.queryByText(/93\.4%/i)).not.toBeInTheDocument()
    expect(screen.getByText('Conflict Monitor')).toBeInTheDocument()
  })

  it('shows Supabase error banner on DashboardPage without inventing fallback metrics', async () => {
    vi.mocked(rosterService.loadRosterWorkspace).mockResolvedValue({
      data: null,
      error: 'Database schema is not migrated yet.',
    })

    render(
      <MemoryRouter>
        <DashboardPage />
      </MemoryRouter>,
    )

    await waitFor(() => {
      expect(
        screen.getByText('Database schema is not migrated yet.'),
      ).toBeInTheDocument()
    })
  })

  it('supports leave approval decisions directly on LeavesPage', async () => {
    vi.mocked(employeeService.listEmployees).mockResolvedValue({
      data: [
        {
          id: 'emp-1',
          employeeCode: 'DS-201',
          fullName: 'Meera Kulkarni',
          email: 'meera@datasync.internal',
          phone: '+91-9800000001',
          roleTitle: 'CX Specialist',
          podId: 'pod-1',
          podName: 'Pod Alpha',
          status: 'active',
          createdAt: '2026-12-01T00:00:00.000Z',
          updatedAt: '2026-12-01T00:00:00.000Z',
        },
      ],
      error: null,
    })

    vi.mocked(leaveService.listLeaveRequests).mockResolvedValue({
      data: [
        {
          id: 'lv-101',
          employeeId: 'emp-1',
          employeeName: 'Meera Kulkarni',
          employeeCode: 'DS-201',
          leaveType: 'ANNUAL',
          startDate: '2026-12-22',
          endDate: '2026-12-23',
          status: 'pending',
          reason: 'Family travel',
          reviewedBy: null,
          reviewedAt: null,
          createdAt: '2026-12-01T00:00:00.000Z',
        },
      ],
      error: null,
    })

    vi.mocked(leaveService.reviewLeaveRequest).mockResolvedValue({
      data: true,
      error: null,
    })

    render(
      <AuthContext.Provider value={AUTH_MOCK}>
        <MemoryRouter>
          <LeavesPage />
        </MemoryRouter>
      </AuthContext.Provider>,
    )

    await waitFor(() => {
      expect(screen.getByRole('button', { name: 'Approve' })).toBeInTheDocument()
    })

    fireEvent.click(screen.getByRole('button', { name: 'Approve' }))

    await waitFor(() => {
      expect(leaveService.reviewLeaveRequest).toHaveBeenCalledWith(
        'lv-101',
        'approved',
        'user-qa-1',
      )
    })
  })

  it('prevents ConflictResolutionDialog from submitting invalid equal shift start/end times', () => {
    const snapshot = buildLiveWorkspaceSnapshot()
    const baseResult = snapshot.savedResult!
    const views = buildConflictDiagnosticViews(snapshot.engineInput, [
      {
        id: 'conf-gap-1',
        type: 'coverage_gap',
        severity: 'error',
        date: '2026-12-18',
        brandId: 'brand-1',
        processId: 'proc-1',
        requiredStaffing: 1,
        availableStaffing: 0,
        message: 'Coverage gap on 2026-12-18',
        explanation: 'No staff assigned to Support Desk.',
        suggestedResolution: 'Assign available specialist.',
      },
    ])

    render(
      <ConflictResolutionDialog
        conflict={views[0]!}
        currentResult={baseResult}
        engineInput={snapshot.engineInput}
        isSaving={false}
        saveError={null}
        onClose={() => undefined}
        onResolve={() => undefined}
      />,
    )

    const startInput = screen.getByLabelText(/shift start/i)
    const endInput = screen.getByLabelText(/shift end/i)
    fireEvent.change(startInput, { target: { value: '10:00' } })
    fireEvent.change(endInput, { target: { value: '10:00' } })

    expect(
      screen.getByText(/select a valid brand, process, and distinct shift start\/end times/i),
    ).toBeInTheDocument()
    expect(
      screen.getByRole('button', { name: /apply & revalidate roster/i }),
    ).toBeDisabled()
  })
})
