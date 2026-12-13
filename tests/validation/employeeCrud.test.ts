import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import type { SupabaseClient } from '@supabase/supabase-js'
import { describe, expect, it, vi } from 'vitest'
import { DEV_SAMPLE_EMPLOYEES } from '../../src/features/employees/devSampleEmployees'
import {
  employeeFormSchema,
  toEmployeeMutationInput,
} from '../../src/features/employees/employeeSchema'
import {
  createEmployee,
  deactivateEmployee,
  getEmployeeProfile,
  listEmployees,
  listPods,
  updateEmployee,
} from '../../src/services/employeeService'
import type { Database } from '../../src/types'

function createMockSupabaseForEmployees(overrides?: {
  listData?: unknown[]
  singleData?: unknown
  assignmentsData?: unknown[]
  availabilityData?: unknown[]
  error?: { code?: string; message: string } | null
}) {
  const err = overrides?.error ?? null
  const singleRow = overrides?.singleData ?? {
    id: 'emp-1',
    employee_code: 'DS-101',
    full_name: 'Ananya Rao',
    email: 'ananya.rao@datasync.internal',
    phone: '+1-555-0101',
    pod_id: 'pod-1',
    role_title: 'Pod Lead',
    status: 'active',
    created_at: '2026-12-01T00:00:00.000Z',
    updated_at: '2026-12-01T00:00:00.000Z',
    pods: { id: 'pod-1', name: 'Beauty & Personal Care Pod' },
  }

  const insertSpy = vi.fn()
  const updateSpy = vi.fn()

  const client = {
    from: vi.fn((table: string) => {
      if (table === 'pods') {
        return {
          select: () => ({
            order: async () => ({
              data: [
                {
                  id: 'pod-1',
                  name: 'Beauty & Personal Care Pod',
                  status: 'active',
                },
              ],
              error: err,
            }),
          }),
        }
      }

      if (table === 'assignments') {
        return {
          select: () => ({
            eq: () => ({
              order: async () => ({
                data: overrides?.assignmentsData ?? [
                  {
                    id: 'asg-1',
                    brand_id: 'brand-1',
                    process_id: 'proc-1',
                    is_primary: true,
                    allocation_weight: 1,
                    effective_from: '2026-01-01',
                    effective_to: null,
                    status: 'active',
                    brands: {
                      id: 'brand-1',
                      name: 'Velora Skincare',
                      resource_mode: 'multi_resource',
                    },
                    processes: { id: 'proc-1', name: 'Order & CX Support' },
                  },
                ],
                error: err,
              }),
            }),
          }),
        }
      }

      if (table === 'employee_availability') {
        return {
          select: () => ({
            eq: () => ({
              order: async () => ({
                data: overrides?.availabilityData ?? [
                  {
                    id: 'av-1',
                    day_of_week: 0,
                    availability_type: 'WEEKLY_OFF',
                    is_mandatory: true,
                    preferred_start: null,
                    preferred_end: null,
                    effective_from: '2026-01-01',
                    effective_to: null,
                    notes: 'Sunday off',
                  },
                  {
                    id: 'av-2',
                    day_of_week: 1,
                    availability_type: 'PREFERRED',
                    is_mandatory: false,
                    preferred_start: '09:00:00',
                    preferred_end: '18:00:00',
                    effective_from: '2026-01-01',
                    effective_to: null,
                    notes: 'Morning preference',
                  },
                ],
                error: err,
              }),
            }),
          }),
        }
      }

      // employees table
      const queryBuilder = {
        eq: vi.fn(() => queryBuilder),
        is: vi.fn(() => queryBuilder),
        order: vi.fn(async () => ({
          data: overrides?.listData ?? [singleRow],
          error: err,
        })),
        maybeSingle: vi.fn(async () => ({
          data: singleRow,
          error: err,
        })),
      }

      return {
        select: () => queryBuilder,
        insert: (payload: unknown) => {
          insertSpy(payload)
          return {
            select: () => ({
              single: async () => ({ data: singleRow, error: err }),
            }),
          }
        },
        update: (payload: unknown) => {
          updateSpy(payload)
          return {
            eq: () => ({
              select: () => ({
                single: async () => ({ data: singleRow, error: err }),
              }),
            }),
          }
        },
      }
    }),
  }

  return {
    client: client as unknown as SupabaseClient<Database>,
    insertSpy,
    updateSpy,
  }
}

describe('Employee Zod schema & development sample data', () => {
  it('validates valid employee form values and normalizes payload', () => {
    const parsed = employeeFormSchema.safeParse({
      employeeCode: 'ds-201',
      fullName: '  Kavya Joshi  ',
      email: 'KAVYA@DATASYNC.INTERNAL',
      phone: '+1 (555) 234-5678',
      roleTitle: 'Senior Associate',
      podId: '',
      status: 'active',
    })

    expect(parsed.success).toBe(true)
    if (parsed.success) {
      const normalized = toEmployeeMutationInput(parsed.data)
      expect(normalized).toEqual({
        employeeCode: 'DS-201',
        fullName: 'Kavya Joshi',
        email: 'kavya@datasync.internal',
        phone: '+1 (555) 234-5678',
        roleTitle: 'Senior Associate',
        podId: null,
        status: 'active',
      })
    }
  })

  it('rejects invalid email and malformed phone inputs', () => {
    const parsed = employeeFormSchema.safeParse({
      employeeCode: '!',
      fullName: 'A',
      email: 'not-an-email',
      phone: 'abc',
      roleTitle: 'R',
      podId: '',
      status: 'active',
    })

    expect(parsed.success).toBe(false)
    if (!parsed.success) {
      const fields = parsed.error.issues.map((i) => i.path[0])
      expect(fields).toContain('employeeCode')
      expect(fields).toContain('email')
      expect(fields).toContain('phone')
    }
  })

  it('includes phone column migration and valid development sample employees', () => {
    const phoneSql = readFileSync(
      resolve(process.cwd(), 'supabase/migrations/202612130003_employee_phone.sql'),
      'utf8',
    )
    expect(phoneSql).toContain('ADD COLUMN IF NOT EXISTS phone text')
    expect(DEV_SAMPLE_EMPLOYEES.length).toBeGreaterThanOrEqual(5)
    for (const emp of DEV_SAMPLE_EMPLOYEES) {
      expect(emp.email).toContain('@')
      expect(emp.phone).toBeTruthy()
    }
  })
})

describe('Employee Supabase CRUD service operations', () => {
  it('lists pods and employees with search filtering', async () => {
    const { client } = createMockSupabaseForEmployees()

    const podsRes = await listPods(client)
    expect(podsRes.error).toBeNull()
    expect(podsRes.data).toHaveLength(1)

    const listRes = await listEmployees({ search: 'ananya' }, client)
    expect(listRes.error).toBeNull()
    expect(listRes.data).toHaveLength(1)
    expect(listRes.data?.[0]?.podName).toBe('Beauty & Personal Care Pod')

    const emptySearch = await listEmployees({ search: 'nonexistent' }, client)
    expect(emptySearch.data).toHaveLength(0)
  })

  it('creates, updates, and deactivates an employee in Supabase', async () => {
    const { client, insertSpy, updateSpy } = createMockSupabaseForEmployees()

    const createRes = await createEmployee(
      {
        employeeCode: 'DS-101',
        fullName: 'Ananya Rao',
        email: 'ananya.rao@datasync.internal',
        phone: '+1-555-0101',
        podId: 'pod-1',
        roleTitle: 'Pod Lead',
        status: 'active',
      },
      client,
    )
    expect(createRes.error).toBeNull()
    expect(insertSpy).toHaveBeenCalledWith(
      expect.objectContaining({
        employee_code: 'DS-101',
        phone: '+1-555-0101',
        pod_id: 'pod-1',
      }),
    )

    const updateRes = await updateEmployee(
      'emp-1',
      {
        employeeCode: 'DS-101',
        fullName: 'Ananya Rao',
        email: 'ananya.rao@datasync.internal',
        phone: '+1-555-0199',
        podId: 'pod-1',
        roleTitle: 'Senior Pod Lead',
        status: 'active',
      },
      client,
    )
    expect(updateRes.error).toBeNull()
    expect(updateSpy).toHaveBeenCalledWith(
      expect.objectContaining({
        phone: '+1-555-0199',
        role_title: 'Senior Pod Lead',
      }),
    )

    const deactivateRes = await deactivateEmployee('emp-1', client)
    expect(deactivateRes.error).toBeNull()
    expect(updateSpy).toHaveBeenCalledWith({ status: 'inactive' })
  })

  it('loads full employee profile with brands, processes, weekly offs, and availability', async () => {
    const { client } = createMockSupabaseForEmployees()

    const profileRes = await getEmployeeProfile('emp-1', client)
    expect(profileRes.error).toBeNull()
    expect(profileRes.data?.employee.fullName).toBe('Ananya Rao')
    expect(profileRes.data?.assignments).toHaveLength(1)
    expect(profileRes.data?.assignments[0]?.brandName).toBe('Velora Skincare')
    expect(profileRes.data?.assignments[0]?.processName).toBe(
      'Order & CX Support',
    )
    expect(profileRes.data?.weeklyOffs).toHaveLength(1)
    expect(profileRes.data?.availability).toHaveLength(2)
  })

  it('maps duplicate email/code Postgres errors cleanly', async () => {
    const { client } = createMockSupabaseForEmployees({
      error: {
        code: '23505',
        message: 'duplicate key value violates unique constraint "employees_email_key"',
      },
    })

    const res = await createEmployee(
      {
        employeeCode: 'DS-101',
        fullName: 'Ananya Rao',
        email: 'ananya.rao@datasync.internal',
        phone: null,
        podId: null,
        roleTitle: 'Lead',
        status: 'active',
      },
      client,
    )

    expect(res.data).toBeNull()
    expect(res.error).toContain('email address already exists')
  })
})
