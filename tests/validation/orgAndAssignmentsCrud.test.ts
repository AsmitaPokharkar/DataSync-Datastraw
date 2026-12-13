import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import type { SupabaseClient } from '@supabase/supabase-js'
import { describe, expect, it, vi } from 'vitest'
import { assignmentFormSchema } from '../../src/features/assignments/assignmentSchema'
import { brandFormSchema } from '../../src/features/brands/brandSchema'
import { podFormSchema } from '../../src/features/pods/podSchema'
import { processFormSchema } from '../../src/features/processes/processSchema'
import {
  createAssignment,
  listAssignments,
  setAssignmentStatus,
  updateAssignment,
} from '../../src/services/assignmentService'
import {
  createBrand,
  getBrandDetail,
  listBrands,
  setBrandStatus,
  updateBrand,
} from '../../src/services/brandService'
import {
  addEmployeesToPod,
  createPod,
  getPodDetail,
  listPodsWithStats,
  removeEmployeeFromPod,
  updatePod,
} from '../../src/services/podService'
import {
  createProcess,
  getProcessDetail,
  listProcesses,
  updateProcess,
} from '../../src/services/processService'
import type { Database } from '../../src/types'

function createMockRelationalSupabase(options?: {
  processBrandId?: string
}) {
  const processBrandId = options?.processBrandId ?? 'brand-1'
  const spies = {
    podInsert: vi.fn(),
    podUpdate: vi.fn(),
    employeePodUpdate: vi.fn(),
    brandInsert: vi.fn(),
    brandUpdate: vi.fn(),
    processInsert: vi.fn(),
    processUpdate: vi.fn(),
    assignmentInsert: vi.fn(),
    assignmentUpdate: vi.fn(),
  }

  const podRow = {
    id: 'pod-1',
    name: 'Beauty & Personal Care Pod',
    description: 'Skincare brands',
    lead_employee_id: 'emp-1',
    status: 'active',
    created_at: '2026-12-01T00:00:00.000Z',
    updated_at: '2026-12-01T00:00:00.000Z',
    lead: { id: 'emp-1', full_name: 'Ananya Rao' },
  }

  const brandRow = {
    id: 'brand-1',
    name: 'Velora Skincare',
    category: 'D2C Beauty',
    pod_id: 'pod-1',
    resource_mode: 'multi_resource',
    status: 'active',
    created_at: '2026-12-01T00:00:00.000Z',
    updated_at: '2026-12-01T00:00:00.000Z',
    pods: { id: 'pod-1', name: 'Beauty & Personal Care Pod' },
  }

  const processRow = {
    id: 'proc-1',
    brand_id: processBrandId,
    name: 'Order Support (CS)',
    process_type: 'CS',
    description: 'Customer inquiries',
    status: 'active',
    created_at: '2026-12-01T00:00:00.000Z',
    updated_at: '2026-12-01T00:00:00.000Z',
    brands: { id: 'brand-1', name: 'Velora Skincare' },
  }

  const assignmentRows = [
    {
      id: 'asg-1',
      employee_id: 'emp-1',
      brand_id: 'brand-1',
      process_id: 'proc-1',
      is_primary: true,
      allocation_weight: 0.6,
      effective_from: '2026-12-01',
      effective_to: null,
      status: 'active',
      created_at: '2026-12-01T00:00:00.000Z',
      updated_at: '2026-12-01T00:00:00.000Z',
      employees: { id: 'emp-1', employee_code: 'DS-101', full_name: 'Ananya Rao', role_title: 'Pod Lead' },
      brands: { id: 'brand-1', name: 'Velora Skincare', resource_mode: 'multi_resource' },
      processes: { id: 'proc-1', name: 'Order Support (CS)', process_type: 'CS' },
    },
    {
      id: 'asg-2',
      employee_id: 'emp-2',
      brand_id: 'brand-1',
      process_id: 'proc-1',
      is_primary: false,
      allocation_weight: 0.4,
      effective_from: '2026-12-01',
      effective_to: '2026-12-31',
      status: 'active',
      created_at: '2026-12-01T00:00:00.000Z',
      updated_at: '2026-12-01T00:00:00.000Z',
      employees: { id: 'emp-2', employee_code: 'DS-102', full_name: 'Rohan Mehta', role_title: 'CX Specialist' },
      brands: { id: 'brand-1', name: 'Velora Skincare', resource_mode: 'multi_resource' },
      processes: { id: 'proc-1', name: 'Order Support (CS)', process_type: 'CS' },
    },
    {
      id: 'asg-3',
      employee_id: 'emp-1',
      brand_id: 'brand-2',
      process_id: 'proc-2',
      is_primary: false,
      allocation_weight: 0.4,
      effective_from: '2026-12-01',
      effective_to: null,
      status: 'active',
      created_at: '2026-12-01T00:00:00.000Z',
      updated_at: '2026-12-01T00:00:00.000Z',
      employees: { id: 'emp-1', employee_code: 'DS-101', full_name: 'Ananya Rao', role_title: 'Pod Lead' },
      brands: { id: 'brand-2', name: 'Solis Nutrition', resource_mode: 'single_resource' },
      processes: { id: 'proc-2', name: 'Retention Desk', process_type: 'RETENTION' },
    },
  ]

  const client = {
    from: vi.fn((table: string) => {
      if (table === 'pods') {
        return {
          select: () => ({
            order: async () => ({ data: [podRow], error: null }),
            eq: () => ({
              maybeSingle: async () => ({ data: podRow, error: null }),
            }),
          }),
          insert: (payload: unknown) => {
            spies.podInsert(payload)
            return {
              select: () => ({
                single: async () => ({ data: podRow, error: null }),
              }),
            }
          },
          update: (payload: unknown) => {
            spies.podUpdate(payload)
            return {
              eq: () => ({
                select: () => ({
                  single: async () => ({ data: podRow, error: null }),
                }),
              }),
            }
          },
        }
      }

      if (table === 'employees') {
        return {
          select: () => ({
            data: [
              { id: 'emp-1', pod_id: 'pod-1' },
              { id: 'emp-2', pod_id: 'pod-1' },
            ],
            error: null,
            eq: () => ({
              order: async () => ({
                data: [
                  {
                    id: 'emp-1',
                    employee_code: 'DS-101',
                    full_name: 'Ananya Rao',
                    email: 'ananya@datasync.internal',
                    role_title: 'Pod Lead',
                    status: 'active',
                  },
                ],
                error: null,
              }),
            }),
          }),
          update: (payload: unknown) => {
            spies.employeePodUpdate(payload)
            return {
              in: () => ({
                select: async () => ({ data: [{ id: 'emp-2' }], error: null }),
              }),
              eq: async () => ({ data: null, error: null }),
            }
          },
        }
      }

      if (table === 'brands') {
        return {
          select: () => ({
            order: async () => ({ data: [brandRow], error: null }),
            eq: () => ({
              order: async () => ({ data: [brandRow], error: null }),
              maybeSingle: async () => ({ data: brandRow, error: null }),
            }),
          }),
          insert: (payload: unknown) => {
            spies.brandInsert(payload)
            return {
              select: () => ({
                single: async () => ({ data: brandRow, error: null }),
              }),
            }
          },
          update: (payload: unknown) => {
            spies.brandUpdate(payload)
            return {
              eq: () => ({
                select: () => ({
                  single: async () => ({ data: brandRow, error: null }),
                }),
              }),
            }
          },
        }
      }

      if (table === 'processes') {
        return {
          select: () => ({
            data: [processRow],
            error: null,
            order: async () => ({ data: [processRow], error: null }),
            eq: () => ({
              order: async () => ({ data: [processRow], error: null }),
              maybeSingle: async () => ({
                data: { id: 'proc-1', brand_id: processBrandId, ...processRow },
                error: null,
              }),
            }),
          }),
          insert: (payload: unknown) => {
            spies.processInsert(payload)
            return {
              select: () => ({
                single: async () => ({ data: processRow, error: null }),
              }),
            }
          },
          update: (payload: unknown) => {
            spies.processUpdate(payload)
            return {
              eq: () => ({
                select: () => ({
                  single: async () => ({ data: processRow, error: null }),
                }),
              }),
            }
          },
        }
      }

      // assignments
      return {
        select: () => ({
          data: assignmentRows,
          error: null,
          order: async () => ({ data: assignmentRows, error: null }),
          eq: () => ({
            order: async () => ({ data: assignmentRows, error: null }),
          }),
        }),
        insert: (payload: unknown) => {
          spies.assignmentInsert(payload)
          return {
            select: () => ({
              single: async () => ({ data: assignmentRows[0], error: null }),
            }),
          }
        },
        update: (payload: unknown) => {
          spies.assignmentUpdate(payload)
          return {
            eq: () => ({
              select: () => ({
                single: async () => ({ data: assignmentRows[0], error: null }),
              }),
            }),
          }
        },
      }
    }),
  }

  return {
    client: client as unknown as SupabaseClient<Database>,
    spies,
  }
}

describe('Pods CRUD & employee membership', () => {
  it('validates pod schema and performs create, edit, detail, and member operations', async () => {
    expect(
      podFormSchema.safeParse({
        name: 'Beauty Pod',
        description: '',
        leadEmployeeId: 'emp-1',
        status: 'active',
      }).success,
    ).toBe(true)

    const { client, spies } = createMockRelationalSupabase()

    const listRes = await listPodsWithStats(client)
    expect(listRes.error).toBeNull()
    expect(listRes.data?.[0]?.memberCount).toBe(2)

    const createRes = await createPod(
      {
        name: 'Beauty & Personal Care Pod',
        description: 'Skincare brands',
        leadEmployeeId: 'emp-1',
        status: 'active',
      },
      ['emp-2'],
      client,
    )
    expect(createRes.error).toBeNull()
    expect(spies.podInsert).toHaveBeenCalled()
    expect(spies.employeePodUpdate).toHaveBeenCalledWith({ pod_id: 'pod-1' })

    const updateRes = await updatePod(
      'pod-1',
      {
        name: 'Beauty Pod Updated',
        description: null,
        leadEmployeeId: 'emp-1',
        status: 'active',
      },
      client,
    )
    expect(updateRes.error).toBeNull()
    expect(spies.podUpdate).toHaveBeenCalled()

    await addEmployeesToPod('pod-1', ['emp-2'], client)
    await removeEmployeeFromPod('emp-2', client)
    expect(spies.employeePodUpdate).toHaveBeenCalledWith({ pod_id: null })

    const detailRes = await getPodDetail('pod-1', client)
    expect(detailRes.data?.members).toHaveLength(1)
    expect(detailRes.data?.brands).toHaveLength(1)
  })
})

describe('Brands CRUD, activation & relationship detail', () => {
  it('creates, edits, activates/deactivates brands and loads processes + assigned employees', async () => {
    expect(
      brandFormSchema.safeParse({
        name: 'Velora Skincare',
        category: 'Beauty',
        podId: 'pod-1',
        resourceMode: 'multi_resource',
        status: 'active',
      }).success,
    ).toBe(true)

    const { client, spies } = createMockRelationalSupabase()

    const listRes = await listBrands(client)
    expect(listRes.data?.[0]?.processCount).toBe(1)

    await createBrand(
      {
        name: 'Velora Skincare',
        category: 'D2C Beauty',
        podId: 'pod-1',
        resourceMode: 'multi_resource',
        status: 'active',
      },
      client,
    )
    expect(spies.brandInsert).toHaveBeenCalled()

    await updateBrand(
      'brand-1',
      {
        name: 'Velora Skincare',
        category: 'Skincare',
        podId: 'pod-1',
        resourceMode: 'single_resource',
        status: 'active',
      },
      client,
    )
    expect(spies.brandUpdate).toHaveBeenCalledWith(
      expect.objectContaining({ resource_mode: 'single_resource' }),
    )

    await setBrandStatus('brand-1', 'inactive', client)
    expect(spies.brandUpdate).toHaveBeenCalledWith({ status: 'inactive' })

    const detailRes = await getBrandDetail('brand-1', client)
    expect(detailRes.data?.processes).toHaveLength(1)
    expect(detailRes.data?.assignedEmployees).toHaveLength(3)
  })
})

describe('Processes CRUD & CS/ACC/NDR/RETENTION/CUSTOM support', () => {
  it('verifies process_type migration and supports all process types', async () => {
    const sql = readFileSync(
      resolve(process.cwd(), 'supabase/migrations/202612130004_process_types.sql'),
      'utf8',
    )
    for (const type of ['CS', 'ACC', 'NDR', 'RETENTION', 'CUSTOM'] as const) {
      expect(sql).toContain(`'${type}'`)
      expect(
        processFormSchema.safeParse({
          brandId: 'brand-1',
          processType: type,
          operatingCalendarMode: 'EXCEPT_HOLIDAYS',
          holidayCalendar: 'GLOBAL',
          name: `${type} Workflow`,
          description: '',
          status: 'active',
        }).success,
      ).toBe(true)
    }

    const { client, spies } = createMockRelationalSupabase()

    const listRes = await listProcesses(client)
    expect(listRes.data?.[0]?.processType).toBe('CS')

    await createProcess(
      {
        brandId: 'brand-1',
        processType: 'NDR',
        name: 'NDR Recovery',
        description: null,
        status: 'active',
      },
      client,
    )
    expect(spies.processInsert).toHaveBeenCalledWith(
      expect.objectContaining({ process_type: 'NDR' }),
    )

    await updateProcess(
      'proc-1',
      {
        brandId: 'brand-1',
        processType: 'RETENTION',
        name: 'Retention Desk',
        description: 'Subscription saves',
        status: 'active',
      },
      client,
    )
    expect(spies.processUpdate).toHaveBeenCalledWith(
      expect.objectContaining({ process_type: 'RETENTION' }),
    )

    const detailRes = await getProcessDetail('proc-1', client)
    expect(detailRes.data?.assignedEmployees).toHaveLength(3)
  })
})

describe('Assignments CRUD, multi-brand/shared-process & relationship integrity', () => {
  it('validates assignment start/end date ordering with Zod', () => {
    const invalidDates = assignmentFormSchema.safeParse({
      employeeId: 'emp-1',
      brandId: 'brand-1',
      processId: 'proc-1',
      isPrimary: true,
      allocationWeight: 1,
      effectiveFrom: '2026-12-20',
      effectiveTo: '2026-12-10',
      status: 'active',
    })
    expect(invalidDates.success).toBe(false)
  })

  it('rejects invalid brand-process relational mismatch before writing to Supabase', async () => {
    const { client, spies } = createMockRelationalSupabase({
      processBrandId: 'brand-2',
    })

    const res = await createAssignment(
      {
        employeeId: 'emp-1',
        brandId: 'brand-1',
        processId: 'proc-1',
        isPrimary: true,
        allocationWeight: 1,
        effectiveFrom: '2026-12-01',
        effectiveTo: null,
        status: 'active',
      },
      client,
    )

    expect(res.data).toBeNull()
    expect(res.error).toContain('does not belong to the selected brand')
    expect(spies.assignmentInsert).not.toHaveBeenCalled()
  })

  it('supports multi-brand assignments, shared processes, updates, and status toggles', async () => {
    const { client, spies } = createMockRelationalSupabase({
      processBrandId: 'brand-1',
    })

    const listRes = await listAssignments(client)
    expect(listRes.error).toBeNull()
    // emp-1 works across brand-1 and brand-2; proc-1 is shared by emp-1 and emp-2
    expect(listRes.data).toHaveLength(3)

    const createRes = await createAssignment(
      {
        employeeId: 'emp-1',
        brandId: 'brand-1',
        processId: 'proc-1',
        isPrimary: true,
        allocationWeight: 0.5,
        effectiveFrom: '2026-12-01',
        effectiveTo: '2026-12-31',
        status: 'active',
      },
      client,
    )
    expect(createRes.error).toBeNull()
    expect(spies.assignmentInsert).toHaveBeenCalled()

    const updateRes = await updateAssignment(
      'asg-1',
      {
        employeeId: 'emp-1',
        brandId: 'brand-1',
        processId: 'proc-1',
        isPrimary: false,
        allocationWeight: 0.75,
        effectiveFrom: '2026-12-05',
        effectiveTo: '2027-01-15',
        status: 'active',
      },
      client,
    )
    expect(updateRes.error).toBeNull()
    expect(spies.assignmentUpdate).toHaveBeenCalledWith(
      expect.objectContaining({
        allocation_weight: 0.75,
        effective_to: '2027-01-15',
      }),
    )

    await setAssignmentStatus('asg-1', 'inactive', client)
    expect(spies.assignmentUpdate).toHaveBeenCalledWith({ status: 'inactive' })
  })
})
