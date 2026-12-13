// @vitest-environment jsdom
import '@testing-library/jest-dom/vitest'
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { EmployeeProfilePage } from '../../src/features/employees/EmployeeProfilePage'
import { EmployeesPage } from '../../src/features/employees/EmployeesPage'
import * as employeeService from '../../src/services/employeeService'

vi.mock('../../src/services/employeeService', async () => {
  const actual = await vi.importActual<
    typeof import('../../src/services/employeeService')
  >('../../src/services/employeeService')
  return {
    ...actual,
    listEmployees: vi.fn(),
    listPods: vi.fn(),
    createEmployee: vi.fn(),
    updateEmployee: vi.fn(),
    setEmployeeStatus: vi.fn(),
    getEmployeeProfile: vi.fn(),
  }
})

const SAMPLE_EMPLOYEE: employeeService.EmployeeRecord = {
  id: 'emp-1',
  employeeCode: 'DS-101',
  fullName: 'Ananya Rao',
  email: 'ananya.rao@datasync.internal',
  phone: '+1-555-0101',
  podId: 'pod-1',
  podName: 'Beauty & Personal Care Pod',
  roleTitle: 'Pod Lead',
  status: 'active',
  createdAt: '2026-12-01T00:00:00.000Z',
  updatedAt: '2026-12-01T00:00:00.000Z',
}

describe('EmployeesPage & EmployeeProfilePage UI flows', () => {
  beforeEach(() => {
    vi.mocked(employeeService.listPods).mockResolvedValue({
      data: [{ id: 'pod-1', name: 'Beauty & Personal Care Pod', status: 'active' }],
      error: null,
    })
    vi.mocked(employeeService.listEmployees).mockResolvedValue({
      data: [SAMPLE_EMPLOYEE],
      error: null,
    })
  })

  afterEach(() => {
    cleanup()
    vi.clearAllMocks()
  })

  it('lists employees, supports search filtering, and opens view details', async () => {
    render(
      <MemoryRouter>
        <EmployeesPage />
      </MemoryRouter>,
    )

    expect(await screen.findByText('Ananya Rao')).toBeInTheDocument()
    expect(screen.getByText('+1-555-0101')).toBeInTheDocument()

    fireEvent.click(screen.getByRole('button', { name: /view details for ananya rao/i }))
    expect(screen.getByRole('dialog')).toBeInTheDocument()
    expect(screen.getByRole('link', { name: /open full profile/i })).toHaveAttribute(
      'href',
      '/employees/emp-1',
    )
    fireEvent.click(screen.getByRole('button', { name: /^close$/i }))

    const searchInput = screen.getByLabelText(/search employees/i)
    fireEvent.change(searchInput, { target: { value: 'does-not-exist' } })
    expect(
      screen.getByText(/no employees match your filters/i),
    ).toBeInTheDocument()
  })

  it('validates add employee form with Zod and creates employee via Supabase service', async () => {
    vi.mocked(employeeService.createEmployee).mockResolvedValue({
      data: {
        ...SAMPLE_EMPLOYEE,
        id: 'emp-2',
        employeeCode: 'DS-109',
        fullName: 'Kabir Sharma',
        email: 'kabir@datasync.internal',
      },
      error: null,
    })

    render(
      <MemoryRouter>
        <EmployeesPage />
      </MemoryRouter>,
    )

    await screen.findByText('Ananya Rao')
    fireEvent.click(screen.getByRole('button', { name: /add employee/i }))

    // Submit empty form to trigger Zod field errors
    fireEvent.click(screen.getByRole('button', { name: /save employee/i }))
    expect(
      await screen.findByText(/employee code must be at least 2 characters/i),
    ).toBeInTheDocument()
    expect(employeeService.createEmployee).not.toHaveBeenCalled()

    // Fill valid fields
    fireEvent.change(screen.getByLabelText(/employee code/i), {
      target: { value: 'DS-109' },
    })
    fireEvent.change(screen.getByLabelText(/full name/i), {
      target: { value: 'Kabir Sharma' },
    })
    fireEvent.change(screen.getByLabelText(/work email/i), {
      target: { value: 'kabir@datasync.internal' },
    })
    fireEvent.change(screen.getByLabelText(/phone number/i), {
      target: { value: '+1-555-0199' },
    })
    fireEvent.change(screen.getByLabelText(/role title/i), {
      target: { value: 'CX Specialist' },
    })
    fireEvent.change(screen.getByLabelText(/pod assignment/i), {
      target: { value: 'pod-1' },
    })

    fireEvent.click(screen.getByRole('button', { name: /save employee/i }))

    await waitFor(() => {
      expect(employeeService.createEmployee).toHaveBeenCalledWith({
        employeeCode: 'DS-109',
        fullName: 'Kabir Sharma',
        email: 'kabir@datasync.internal',
        phone: '+1-555-0199',
        podId: 'pod-1',
        roleTitle: 'CX Specialist',
        status: 'active',
      })
    })

    expect(
      await screen.findByText(/kabir sharma \(ds-109\) added to supabase/i),
    ).toBeInTheDocument()
  })

  it('edits and deactivates an employee via confirmation dialog', async () => {
    vi.mocked(employeeService.updateEmployee).mockResolvedValue({
      data: { ...SAMPLE_EMPLOYEE, roleTitle: 'Lead Operations' },
      error: null,
    })
    vi.mocked(employeeService.setEmployeeStatus).mockResolvedValue({
      data: { ...SAMPLE_EMPLOYEE, status: 'inactive' },
      error: null,
    })

    render(
      <MemoryRouter>
        <EmployeesPage />
      </MemoryRouter>,
    )

    await screen.findByText('Ananya Rao')

    fireEvent.click(screen.getByRole('button', { name: /edit ananya rao/i }))
    fireEvent.change(screen.getByLabelText(/role title/i), {
      target: { value: 'Lead Operations' },
    })
    fireEvent.click(screen.getByRole('button', { name: /save changes/i }))

    await waitFor(() => {
      expect(employeeService.updateEmployee).toHaveBeenCalledWith(
        'emp-1',
        expect.objectContaining({ roleTitle: 'Lead Operations' }),
      )
    })

    fireEvent.click(screen.getByRole('button', { name: /deactivate ananya rao/i }))
    fireEvent.click(
      screen.getByRole('button', { name: /^deactivate employee$/i }),
    )

    await waitFor(() => {
      expect(employeeService.setEmployeeStatus).toHaveBeenCalledWith(
        'emp-1',
        'inactive',
      )
    })
  })

  it('renders error state when Supabase query fails', async () => {
    vi.mocked(employeeService.listEmployees).mockResolvedValue({
      data: null,
      error: 'Database tables are not migrated yet.',
    })

    render(
      <MemoryRouter>
        <EmployeesPage />
      </MemoryRouter>,
    )

    expect(
      await screen.findByText(/database tables are not migrated yet/i),
    ).toBeInTheDocument()
  })

  it('renders EmployeeProfilePage with assigned brands, processes, weekly offs, and availability', async () => {
    vi.mocked(employeeService.getEmployeeProfile).mockResolvedValue({
      data: {
        employee: SAMPLE_EMPLOYEE,
        assignments: [
          {
            id: 'asg-1',
            brandId: 'b1',
            brandName: 'Velora Skincare',
            resourceMode: 'multi_resource',
            processId: 'p1',
            processName: 'Order & CX Support',
            isPrimary: true,
            allocationWeight: 1,
            effectiveFrom: '2026-01-01',
            effectiveTo: null,
            status: 'active',
          },
        ],
        weeklyOffs: [
          {
            id: 'av-1',
            dayOfWeek: 0,
            specificDate: null,
            availabilityType: 'WEEKLY_OFF',
            isMandatory: true,
            preferredStart: null,
            preferredEnd: null,
            effectiveFrom: '2026-01-01',
            effectiveTo: null,
            notes: 'Standard Sunday off',
          },
        ],
        availability: [
          {
            id: 'av-1',
            dayOfWeek: 0,
            specificDate: null,
            availabilityType: 'WEEKLY_OFF',
            isMandatory: true,
            preferredStart: null,
            preferredEnd: null,
            effectiveFrom: '2026-01-01',
            effectiveTo: null,
            notes: 'Standard Sunday off',
          },
        ],
      },
      error: null,
    })

    render(
      <MemoryRouter initialEntries={['/employees/emp-1']}>
        <Routes>
          <Route path="/employees/:id" element={<EmployeeProfilePage />} />
        </Routes>
      </MemoryRouter>,
    )

    expect(await screen.findByText('Velora Skincare')).toBeInTheDocument()
    expect(screen.getByText('Order & CX Support')).toBeInTheDocument()
    expect(screen.getByText('Mandatory Off')).toBeInTheDocument()
    expect(screen.getAllByText('Sunday').length).toBeGreaterThanOrEqual(1)
  })
})
