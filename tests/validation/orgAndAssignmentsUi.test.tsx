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
import { AssignmentsPage } from '../../src/features/assignments/AssignmentsPage'
import { BrandsPage } from '../../src/features/brands/BrandsPage'
import { PodsPage } from '../../src/features/pods/PodsPage'
import { ProcessesPage } from '../../src/features/processes/ProcessesPage'
import * as assignmentService from '../../src/services/assignmentService'
import * as brandService from '../../src/services/brandService'
import * as employeeService from '../../src/services/employeeService'
import * as podService from '../../src/services/podService'
import * as processService from '../../src/services/processService'

vi.mock('../../src/services/podService', async () => {
  const actual = await vi.importActual<typeof import('../../src/services/podService')>(
    '../../src/services/podService',
  )
  return {
    ...actual,
    listPodsWithStats: vi.fn(),
    getPodDetail: vi.fn(),
    createPod: vi.fn(),
  }
})

vi.mock('../../src/services/brandService', async () => {
  const actual = await vi.importActual<typeof import('../../src/services/brandService')>(
    '../../src/services/brandService',
  )
  return {
    ...actual,
    listBrands: vi.fn(),
    getBrandDetail: vi.fn(),
    setBrandStatus: vi.fn(),
  }
})

vi.mock('../../src/services/processService', async () => {
  const actual = await vi.importActual<typeof import('../../src/services/processService')>(
    '../../src/services/processService',
  )
  return {
    ...actual,
    listProcesses: vi.fn(),
    createProcess: vi.fn(),
  }
})

vi.mock('../../src/services/assignmentService', async () => {
  const actual = await vi.importActual<typeof import('../../src/services/assignmentService')>(
    '../../src/services/assignmentService',
  )
  return {
    ...actual,
    listAssignments: vi.fn(),
    createAssignment: vi.fn(),
  }
})

vi.mock('../../src/services/employeeService', async () => {
  const actual = await vi.importActual<typeof import('../../src/services/employeeService')>(
    '../../src/services/employeeService',
  )
  return {
    ...actual,
    listEmployees: vi.fn(),
    listPods: vi.fn(),
  }
})

const POD: podService.PodSummary = {
  id: 'pod-1',
  name: 'Beauty & Personal Care Pod',
  description: 'Skincare operations',
  leadEmployeeId: 'emp-1',
  leadName: 'Ananya Rao',
  status: 'active',
  memberCount: 2,
  brandCount: 1,
  createdAt: '2026-12-01T00:00:00.000Z',
  updatedAt: '2026-12-01T00:00:00.000Z',
}

const BRAND: brandService.BrandSummary = {
  id: 'brand-1',
  name: 'Velora Skincare',
  category: 'D2C Beauty',
  podId: 'pod-1',
  podName: 'Beauty & Personal Care Pod',
  resourceMode: 'multi_resource',
  status: 'active',
  processCount: 1,
  assignedEmployeeCount: 1,
  createdAt: '2026-12-01T00:00:00.000Z',
  updatedAt: '2026-12-01T00:00:00.000Z',
}

const PROCESS: processService.ProcessSummary = {
  id: 'proc-1',
  brandId: 'brand-1',
  brandName: 'Velora Skincare',
  name: 'NDR Follow-up (NDR)',
  processType: 'NDR',
  description: 'Non-delivery recovery',
  status: 'active',
  assignedEmployeeCount: 2,
  createdAt: '2026-12-01T00:00:00.000Z',
  updatedAt: '2026-12-01T00:00:00.000Z',
}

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

describe('Pods, Brands, Processes & Assignments UI flows', () => {
  beforeEach(() => {
    vi.mocked(podService.listPodsWithStats).mockResolvedValue({
      data: [POD],
      error: null,
    })
    vi.mocked(podService.getPodDetail).mockResolvedValue({
      data: {
        pod: POD,
        members: [
          {
            id: 'emp-1',
            employeeCode: 'DS-101',
            fullName: 'Ananya Rao',
            email: 'ananya@datasync.internal',
            roleTitle: 'Pod Lead',
            status: 'active',
          },
        ],
        brands: [
          {
            id: 'brand-1',
            name: 'Velora Skincare',
            resourceMode: 'multi_resource',
            status: 'active',
          },
        ],
      },
      error: null,
    })
    vi.mocked(employeeService.listEmployees).mockResolvedValue({
      data: [EMPLOYEE],
      error: null,
    })
    vi.mocked(employeeService.listPods).mockResolvedValue({
      data: [{ id: 'pod-1', name: 'Beauty & Personal Care Pod', status: 'active' }],
      error: null,
    })
    vi.mocked(brandService.listBrands).mockResolvedValue({
      data: [BRAND],
      error: null,
    })
    vi.mocked(brandService.getBrandDetail).mockResolvedValue({
      data: {
        brand: BRAND,
        processes: [
          {
            id: 'proc-1',
            name: 'NDR Follow-up (NDR)',
            processType: 'NDR',
            description: 'Non-delivery recovery',
            status: 'active',
          },
        ],
        assignedEmployees: [
          {
            assignmentId: 'asg-1',
            employeeId: 'emp-1',
            employeeCode: 'DS-101',
            fullName: 'Ananya Rao',
            roleTitle: 'Pod Lead',
            processId: 'proc-1',
            processName: 'NDR Follow-up (NDR)',
            isPrimary: true,
            allocationWeight: 1,
            effectiveFrom: '2026-12-01',
            effectiveTo: null,
            status: 'active',
          },
        ],
      },
      error: null,
    })
    vi.mocked(processService.listProcesses).mockResolvedValue({
      data: [PROCESS],
      error: null,
    })
    vi.mocked(assignmentService.listAssignments).mockResolvedValue({
      data: [],
      error: null,
    })
  })

  afterEach(() => {
    cleanup()
    vi.clearAllMocks()
  })

  it('opens Pod member detail view and creates a pod', async () => {
    vi.mocked(podService.createPod).mockResolvedValue({
      data: POD,
      error: null,
    })

    render(
      <MemoryRouter>
        <PodsPage />
      </MemoryRouter>,
    )

    expect(
      (await screen.findAllByText('Beauty & Personal Care Pod')).length,
    ).toBeGreaterThanOrEqual(1)

    fireEvent.click(screen.getByRole('button', { name: /manage/i }))
    expect(await screen.findByText(/pod members \(1\)/i)).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: /^close$/i }))

    fireEvent.click(screen.getByRole('button', { name: /create pod/i }))
    fireEvent.change(screen.getByLabelText(/pod name/i), {
      target: { value: 'Home Goods Pod' },
    })
    fireEvent.click(
      screen.getByRole('dialog').querySelector('button[type="submit"]')!,
    )

    await waitFor(() => {
      expect(podService.createPod).toHaveBeenCalledWith(
        expect.objectContaining({ name: 'Home Goods Pod' }),
        [],
      )
    })
  })

  it('shows Brand detail view with processes and assigned employees and toggles activation', async () => {
    vi.mocked(brandService.setBrandStatus).mockResolvedValue({
      data: { ...BRAND, status: 'inactive' },
      error: null,
    })

    render(
      <MemoryRouter>
        <BrandsPage />
      </MemoryRouter>,
    )

    expect(await screen.findByText('Velora Skincare')).toBeInTheDocument()

    fireEvent.click(screen.getByRole('button', { name: /details/i }))
    expect(
      await screen.findByText(/processes handled \(1\)/i),
    ).toBeInTheDocument()
    expect(screen.getByText('NDR Follow-up (NDR)')).toBeInTheDocument()
    expect(
      screen.getByText(/assigned employees \(1 assignments\)/i),
    ).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: /^close$/i }))

    fireEvent.click(screen.getByRole('button', { name: /deactivate/i }))
    fireEvent.click(screen.getByRole('button', { name: /deactivate brand/i }))

    await waitFor(() => {
      expect(brandService.setBrandStatus).toHaveBeenCalledWith(
        'brand-1',
        'inactive',
      )
    })
  })

  it('creates a process supporting CS/ACC/NDR/RETENTION/CUSTOM', async () => {
    vi.mocked(processService.createProcess).mockResolvedValue({
      data: PROCESS,
      error: null,
    })

    render(
      <MemoryRouter>
        <ProcessesPage />
      </MemoryRouter>,
    )

    expect(await screen.findByText('NDR Follow-up (NDR)')).toBeInTheDocument()

    fireEvent.click(screen.getByRole('button', { name: /new process/i }))
    const dialog = screen.getByRole('dialog')
    fireEvent.change(within(dialog).getByLabelText(/process type/i), {
      target: { value: 'RETENTION' },
    })
    fireEvent.click(dialog.querySelector('button[type="submit"]')!)

    await waitFor(() => {
      expect(processService.createProcess).toHaveBeenCalledWith(
        expect.objectContaining({
          brandId: 'brand-1',
          processType: 'RETENTION',
          name: 'Retention Desk',
        }),
      )
    })
  })

  it('creates an assignment linking employee, brand, process, and dates', async () => {
    vi.mocked(assignmentService.createAssignment).mockResolvedValue({
      data: {
        id: 'asg-1',
        employeeId: 'emp-1',
        employeeCode: 'DS-101',
        employeeName: 'Ananya Rao',
        brandId: 'brand-1',
        brandName: 'Velora Skincare',
        brandResourceMode: 'multi_resource',
        processId: 'proc-1',
        processName: 'NDR Follow-up (NDR)',
        processType: 'NDR',
        isPrimary: true,
        allocationWeight: 1,
        effectiveFrom: '2026-12-15',
        effectiveTo: '2027-01-31',
        status: 'active',
        createdAt: '2026-12-01T00:00:00.000Z',
        updatedAt: '2026-12-01T00:00:00.000Z',
      },
      error: null,
    })

    render(
      <MemoryRouter>
        <AssignmentsPage />
      </MemoryRouter>,
    )

    expect(await screen.findByText(/no assignments found/i)).toBeInTheDocument()
    fireEvent.click(
      screen.getAllByRole('button', { name: /^assign employee$/i })[0],
    )

    fireEvent.change(screen.getByLabelText(/start date/i), {
      target: { value: '2026-12-15' },
    })
    fireEvent.change(screen.getByLabelText(/end date/i), {
      target: { value: '2027-01-31' },
    })
    fireEvent.click(screen.getByRole('button', { name: /save assignment/i }))

    await waitFor(() => {
      expect(assignmentService.createAssignment).toHaveBeenCalledWith({
        employeeId: 'emp-1',
        brandId: 'brand-1',
        processId: 'proc-1',
        isPrimary: true,
        allocationWeight: 1,
        effectiveFrom: '2026-12-15',
        effectiveTo: '2027-01-31',
        status: 'active',
      })
    })
  })
})
