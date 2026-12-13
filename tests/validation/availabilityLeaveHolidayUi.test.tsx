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
import { AvailabilityPage } from '../../src/features/availability/AvailabilityPage'
import { HolidaysPage } from '../../src/features/holidays/HolidaysPage'
import { LeavesPage } from '../../src/features/leaves/LeavesPage'
import * as availabilityService from '../../src/services/availabilityService'
import * as brandService from '../../src/services/brandService'
import * as employeeService from '../../src/services/employeeService'
import * as holidayService from '../../src/services/holidayService'
import * as leaveService from '../../src/services/leaveService'

vi.mock('../../src/services/availabilityService', async () => {
  const actual = await vi.importActual<
    typeof import('../../src/services/availabilityService')
  >('../../src/services/availabilityService')
  return {
    ...actual,
    listAvailabilityRules: vi.fn(),
    createAvailabilityRule: vi.fn(),
  }
})

vi.mock('../../src/services/leaveService', async () => {
  const actual = await vi.importActual<
    typeof import('../../src/services/leaveService')
  >('../../src/services/leaveService')
  return {
    ...actual,
    listLeaveRequests: vi.fn(),
    createLeaveRequest: vi.fn(),
    reviewLeaveRequest: vi.fn(),
  }
})

vi.mock('../../src/services/holidayService', async () => {
  const actual = await vi.importActual<
    typeof import('../../src/services/holidayService')
  >('../../src/services/holidayService')
  return {
    ...actual,
    listPublicHolidays: vi.fn(),
    createPublicHoliday: vi.fn(),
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

vi.mock('../../src/services/brandService', async () => {
  const actual = await vi.importActual<
    typeof import('../../src/services/brandService')
  >('../../src/services/brandService')
  return {
    ...actual,
    listBrands: vi.fn(),
  }
})

const EMPLOYEE: employeeService.EmployeeRecord = {
  id: 'emp-1',
  employeeCode: 'DS-101',
  fullName: 'Ananya Rao',
  email: 'ananya@datasync.internal',
  phone: '+1-555-0101',
  podId: 'pod-1',
  podName: 'Beauty & Personal Care Pod',
  roleTitle: 'Pod Lead',
  status: 'active',
  createdAt: '2026-12-01T00:00:00.000Z',
  updatedAt: '2026-12-01T00:00:00.000Z',
}

describe('Availability, Leaves & Holidays UI workflows', () => {
  beforeEach(() => {
    vi.mocked(employeeService.listEmployees).mockResolvedValue({
      data: [EMPLOYEE],
      error: null,
    })
    vi.mocked(brandService.listBrands).mockResolvedValue({
      data: [],
      error: null,
    })
  })

  afterEach(() => {
    cleanup()
    vi.clearAllMocks()
  })

  it('renders AvailabilityPage and creates a date-specific unavailability rule', async () => {
    vi.mocked(availabilityService.listAvailabilityRules).mockResolvedValue({
      data: [],
      error: null,
    })
    vi.mocked(availabilityService.createAvailabilityRule).mockResolvedValue({
      data: {
        id: 'av-1',
        employeeId: 'emp-1',
        employeeCode: 'DS-101',
        employeeName: 'Ananya Rao',
        dayOfWeek: null,
        specificDate: '2026-12-18',
        availabilityType: 'UNAVAILABLE',
        isMandatory: true,
        preferredStart: null,
        preferredEnd: null,
        effectiveFrom: '2026-12-18',
        effectiveTo: null,
        notes: 'Doctor visit',
        createdAt: '2026-12-01T00:00:00.000Z',
        updatedAt: '2026-12-01T00:00:00.000Z',
      },
      error: null,
    })

    render(
      <MemoryRouter>
        <AvailabilityPage />
      </MemoryRouter>,
    )

    expect(
      await screen.findByText(/no availability rules found/i),
    ).toBeInTheDocument()

    fireEvent.click(screen.getByRole('button', { name: /^add rule$/i }))
    const dialog = screen.getByRole('dialog')
    fireEvent.change(within(dialog).getByLabelText(/rule scope/i), {
      target: { value: 'date' },
    })
    fireEvent.change(within(dialog).getByLabelText(/availability type/i), {
      target: { value: 'UNAVAILABLE' },
    })
    fireEvent.change(within(dialog).getByLabelText(/specific date/i), {
      target: { value: '2026-12-18' },
    })
    fireEvent.click(within(dialog).getByRole('button', { name: /save rule/i }))

    await waitFor(() => {
      expect(availabilityService.createAvailabilityRule).toHaveBeenCalledWith(
        expect.objectContaining({
          employeeId: 'emp-1',
          specificDate: '2026-12-18',
          availabilityType: 'UNAVAILABLE',
        }),
      )
    })
  })

  it('renders LeavesPage, submits a comp-off request, and approves a pending leave', async () => {
    vi.mocked(leaveService.listLeaveRequests).mockResolvedValue({
      data: [
        {
          id: 'lv-1',
          employeeId: 'emp-1',
          employeeCode: 'DS-101',
          employeeName: 'Ananya Rao',
          leaveType: 'COMP_OFF',
          startDate: '2026-12-22',
          endDate: '2026-12-22',
          status: 'pending',
          reason: 'Sunday shift comp-off',
          reviewedBy: null,
          reviewedAt: null,
          createdAt: '2026-12-01T00:00:00.000Z',
          updatedAt: '2026-12-01T00:00:00.000Z',
        },
      ],
      error: null,
    })
    vi.mocked(leaveService.reviewLeaveRequest).mockResolvedValue({
      data: {
        id: 'lv-1',
        employeeId: 'emp-1',
        employeeCode: 'DS-101',
        employeeName: 'Ananya Rao',
        leaveType: 'COMP_OFF',
        startDate: '2026-12-22',
        endDate: '2026-12-22',
        status: 'approved',
        reason: 'Sunday shift comp-off',
        reviewedBy: 'user-1',
        reviewedAt: '2026-12-13T10:00:00.000Z',
        createdAt: '2026-12-01T00:00:00.000Z',
        updatedAt: '2026-12-13T10:00:00.000Z',
      },
      error: null,
    })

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
          <LeavesPage />
        </MemoryRouter>
      </AuthContext.Provider>,
    )

    expect(await screen.findByText('Ananya Rao')).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: /^approve$/i }))

    await waitFor(() => {
      expect(leaveService.reviewLeaveRequest).toHaveBeenCalledWith(
        'lv-1',
        'approved',
        'user-1',
      )
    })
  })

  it('renders HolidaysPage and creates a calendar-scoped holiday', async () => {
    vi.mocked(holidayService.listPublicHolidays).mockResolvedValue({
      data: [],
      error: null,
    })
    vi.mocked(holidayService.createPublicHoliday).mockResolvedValue({
      data: {
        id: 'hol-1',
        name: 'Republic Day',
        holidayDate: '2027-01-26',
        calendarName: 'INDIA',
        brandId: null,
        brandName: null,
        isMandatoryOff: true,
        notes: null,
        createdAt: '2026-12-01T00:00:00.000Z',
        updatedAt: '2026-12-01T00:00:00.000Z',
      },
      error: null,
    })

    render(
      <MemoryRouter>
        <HolidaysPage />
      </MemoryRouter>,
    )

    expect(await screen.findByText(/no holidays configured/i)).toBeInTheDocument()
    fireEvent.click(screen.getAllByRole('button', { name: /add holiday/i })[0])

    fireEvent.change(screen.getByLabelText(/holiday name/i), {
      target: { value: 'Republic Day' },
    })
    fireEvent.change(screen.getByLabelText(/holiday date/i), {
      target: { value: '2027-01-26' },
    })
    fireEvent.change(screen.getByLabelText(/applicable calendar/i), {
      target: { value: 'INDIA' },
    })
    fireEvent.click(
      screen.getByRole('dialog').querySelector('button[type="submit"]')!,
    )

    await waitFor(() => {
      expect(holidayService.createPublicHoliday).toHaveBeenCalledWith(
        expect.objectContaining({
          name: 'Republic Day',
          holidayDate: '2027-01-26',
          calendarName: 'INDIA',
        }),
      )
    })
  })
})
