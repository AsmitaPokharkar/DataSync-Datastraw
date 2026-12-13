import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import type { SupabaseClient } from '@supabase/supabase-js'
import { describe, expect, it, vi } from 'vitest'
import { availabilityFormSchema } from '../../src/features/availability/availabilitySchema'
import { holidayFormSchema } from '../../src/features/holidays/holidaySchema'
import { leaveFormSchema } from '../../src/features/leaves/leaveSchema'
import { processRuleFormSchema } from '../../src/features/processes/processSchema'
import {
  applyWeeklyOffPattern,
  createAvailabilityRule,
  updateAvailabilityRule,
} from '../../src/services/availabilityService'
import {
  createPublicHoliday,
  updatePublicHoliday,
} from '../../src/services/holidayService'
import {
  cancelLeaveRequest,
  createLeaveRequest,
  reviewLeaveRequest,
} from '../../src/services/leaveService'
import {
  createProcessRule,
  listProcessRules,
  updateProcessRule,
} from '../../src/services/processRulesService'
import type { Database } from '../../src/types'

function createMockSupabase() {
  const spies = {
    availabilityInsert: vi.fn(),
    availabilityUpdate: vi.fn(),
    leaveInsert: vi.fn(),
    leaveUpdate: vi.fn(),
    holidayInsert: vi.fn(),
    holidayUpdate: vi.fn(),
    ruleInsert: vi.fn(),
    ruleUpdate: vi.fn(),
  }

  const availabilityRow = {
    id: 'av-1',
    employee_id: 'emp-1',
    day_of_week: 0,
    specific_date: null,
    availability_type: 'WEEKLY_OFF',
    is_mandatory: true,
    preferred_start: null,
    preferred_end: null,
    effective_from: '2026-12-01',
    effective_to: null,
    notes: 'Sunday off',
    created_at: '2026-12-01T00:00:00.000Z',
    updated_at: '2026-12-01T00:00:00.000Z',
    employees: { id: 'emp-1', employee_code: 'DS-101', full_name: 'Ananya Rao' },
  }

  const leaveRow = {
    id: 'lv-1',
    employee_id: 'emp-1',
    leave_type: 'COMP_OFF',
    start_date: '2026-12-22',
    end_date: '2026-12-22',
    status: 'pending',
    reason: 'Worked Sunday peak',
    reviewed_by: null,
    reviewed_at: null,
    created_at: '2026-12-01T00:00:00.000Z',
    updated_at: '2026-12-01T00:00:00.000Z',
    employees: { id: 'emp-1', employee_code: 'DS-101', full_name: 'Ananya Rao' },
  }

  const holidayRow = {
    id: 'hol-1',
    name: 'Republic Day',
    holiday_date: '2027-01-26',
    calendar_name: 'INDIA',
    brand_id: null,
    is_mandatory_off: true,
    notes: 'National holiday',
    created_at: '2026-12-01T00:00:00.000Z',
    updated_at: '2026-12-01T00:00:00.000Z',
    brands: null,
  }

  const ruleRow = {
    id: 'rule-1',
    process_id: 'proc-1',
    day_of_week: null,
    specific_date: '2026-12-25',
    is_operating: true,
    minimum_staffing: 4,
    shift_start: '09:00:00',
    shift_end: '18:00:00',
    effective_from: '2026-12-25',
    effective_to: null,
    created_at: '2026-12-01T00:00:00.000Z',
    updated_at: '2026-12-01T00:00:00.000Z',
  }

  const client = {
    from: vi.fn((table: string) => {
      if (table === 'employee_availability') {
        return {
          insert: (payload: unknown) => {
            spies.availabilityInsert(payload)
            return {
              select: () => ({
                single: async () => ({ data: availabilityRow, error: null }),
                then: undefined,
                ...Promise.resolve({ data: [availabilityRow], error: null }),
              }),
            }
          },
          update: (payload: unknown) => {
            spies.availabilityUpdate(payload)
            return {
              eq: () => ({
                select: () => ({
                  single: async () => ({ data: availabilityRow, error: null }),
                }),
              }),
            }
          },
        }
      }

      if (table === 'leave_requests') {
        return {
          insert: (payload: unknown) => {
            spies.leaveInsert(payload)
            return {
              select: () => ({
                single: async () => ({ data: leaveRow, error: null }),
              }),
            }
          },
          update: (payload: unknown) => {
            spies.leaveUpdate(payload)
            return {
              eq: () => ({
                select: () => ({
                  single: async () => ({
                    data: { ...leaveRow, status: 'approved' },
                    error: null,
                  }),
                }),
              }),
            }
          },
        }
      }

      if (table === 'public_holidays') {
        return {
          insert: (payload: unknown) => {
            spies.holidayInsert(payload)
            return {
              select: () => ({
                single: async () => ({ data: holidayRow, error: null }),
              }),
            }
          },
          update: (payload: unknown) => {
            spies.holidayUpdate(payload)
            return {
              eq: () => ({
                select: () => ({
                  single: async () => ({ data: holidayRow, error: null }),
                }),
              }),
            }
          },
        }
      }

      // process_rules
      return {
        select: () => ({
          eq: () => ({
            order: async () => ({ data: [ruleRow], error: null }),
          }),
        }),
        insert: (payload: unknown) => {
          spies.ruleInsert(payload)
          return {
            select: () => ({
              single: async () => ({ data: ruleRow, error: null }),
            }),
          }
        },
        update: (payload: unknown) => {
          spies.ruleUpdate(payload)
          return {
            eq: () => ({
              select: () => ({
                single: async () => ({ data: ruleRow, error: null }),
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

describe('Availability, Leave, Holiday & Process Rules migrations and CRUD', () => {
  it('verifies schema migration 0005 adds date-specific availability, holiday calendars, and process calendar modes', () => {
    const sql = readFileSync(
      resolve(
        process.cwd(),
        'supabase/migrations/202612130005_availability_holiday_process_rules.sql',
      ),
      'utf8',
    )
    expect(sql).toContain('ADD COLUMN IF NOT EXISTS specific_date date')
    expect(sql).toContain('ADD COLUMN IF NOT EXISTS calendar_name text')
    expect(sql).toContain("'OPERATE_365'")
    expect(sql).toContain("'EXCEPT_HOLIDAYS'")
    expect(sql).toContain("'SUNDAYS_AND_HOLIDAYS_OFF'")
  })

  it('validates availability, leave, holiday, and process rule Zod schemas', () => {
    expect(
      availabilityFormSchema.safeParse({
        employeeId: 'emp-1',
        scope: 'date',
        dayOfWeek: null,
        specificDate: '2026-12-18',
        availabilityType: 'UNAVAILABLE',
        isMandatory: true,
        preferredStart: '',
        preferredEnd: '',
        effectiveFrom: '2026-12-18',
        effectiveTo: '',
        notes: 'Medical leave',
      }).success,
    ).toBe(true)

    expect(
      leaveFormSchema.safeParse({
        employeeId: 'emp-1',
        leaveType: 'COMP_OFF',
        startDate: '2026-12-22',
        endDate: '2026-12-21', // invalid end < start
        reason: '',
      }).success,
    ).toBe(false)

    expect(
      holidayFormSchema.safeParse({
        name: 'Republic Day',
        holidayDate: '2027-01-26',
        calendarName: 'INDIA',
        brandId: '',
        isMandatoryOff: true,
        notes: '',
      }).success,
    ).toBe(true)

    expect(
      processRuleFormSchema.safeParse({
        scope: 'date',
        dayOfWeek: null,
        specificDate: '2026-12-25',
        isOperating: true,
        minimumStaffing: 4,
        shiftStart: '09:00',
        shiftEnd: '18:00',
        effectiveFrom: '2026-12-25',
        effectiveTo: '',
      }).success,
    ).toBe(true)
  })

  it('executes Availability, Leave, Holiday, and Process Rules CRUD against Supabase client', async () => {
    const { client, spies } = createMockSupabase()

    await createAvailabilityRule(
      {
        employeeId: 'emp-1',
        dayOfWeek: null,
        specificDate: '2026-12-18',
        availabilityType: 'UNAVAILABLE',
        isMandatory: true,
        preferredStart: null,
        preferredEnd: null,
        effectiveFrom: '2026-12-18',
        effectiveTo: null,
        notes: 'Appointment',
      },
      client,
    )
    expect(spies.availabilityInsert).toHaveBeenCalled()

    await updateAvailabilityRule(
      'av-1',
      {
        employeeId: 'emp-1',
        dayOfWeek: 0,
        specificDate: null,
        availabilityType: 'WEEKLY_OFF',
        isMandatory: true,
        preferredStart: null,
        preferredEnd: null,
        effectiveFrom: '2026-12-01',
        effectiveTo: null,
        notes: 'Sunday off',
      },
      client,
    )
    expect(spies.availabilityUpdate).toHaveBeenCalled()

    await createLeaveRequest(
      {
        employeeId: 'emp-1',
        leaveType: 'COMP_OFF',
        startDate: '2026-12-22',
        endDate: '2026-12-22',
        reason: 'Worked Sunday peak',
      },
      client,
    )
    expect(spies.leaveInsert).toHaveBeenCalled()

    await reviewLeaveRequest('lv-1', 'approved', 'user-1', client)
    expect(spies.leaveUpdate).toHaveBeenCalledWith(
      expect.objectContaining({ status: 'approved', reviewed_by: 'user-1' }),
    )

    await cancelLeaveRequest('lv-1', client)
    expect(spies.leaveUpdate).toHaveBeenCalledWith({ status: 'cancelled' })

    await createPublicHoliday(
      {
        name: 'Republic Day',
        holidayDate: '2027-01-26',
        calendarName: 'INDIA',
        brandId: null,
        isMandatoryOff: true,
        notes: null,
      },
      client,
    )
    expect(spies.holidayInsert).toHaveBeenCalled()

    await updatePublicHoliday(
      'hol-1',
      {
        name: 'Republic Day',
        holidayDate: '2027-01-26',
        calendarName: 'INDIA',
        brandId: null,
        isMandatoryOff: false,
        notes: 'Skeleton crew',
      },
      client,
    )
    expect(spies.holidayUpdate).toHaveBeenCalled()

    const listRulesRes = await listProcessRules('proc-1', client)
    expect(listRulesRes.data).toHaveLength(1)

    await createProcessRule(
      {
        processId: 'proc-1',
        dayOfWeek: null,
        specificDate: '2026-12-25',
        isOperating: true,
        minimumStaffing: 4,
        shiftStart: '09:00',
        shiftEnd: '18:00',
        effectiveFrom: '2026-12-25',
        effectiveTo: null,
      },
      client,
    )
    expect(spies.ruleInsert).toHaveBeenCalled()

    await updateProcessRule(
      'rule-1',
      {
        processId: 'proc-1',
        dayOfWeek: null,
        specificDate: '2026-12-25',
        isOperating: true,
        minimumStaffing: 6,
        shiftStart: '08:00',
        shiftEnd: '20:00',
        effectiveFrom: '2026-12-25',
        effectiveTo: null,
      },
      client,
    )
    expect(spies.ruleUpdate).toHaveBeenCalled()

    // Ensure applyWeeklyOffPattern builds multi-day rows cleanly
    const mockBatchClient = {
      from: () => ({
        insert: (rows: unknown) => {
          spies.availabilityInsert(rows)
          return {
            select: async () => ({ data: [], error: null }),
          }
        },
      }),
    } as unknown as SupabaseClient<Database>
    await applyWeeklyOffPattern(
      'emp-1',
      [2, 3],
      '2026-12-01',
      null,
      'Tue/Wed rotational off',
      mockBatchClient,
    )
    expect(spies.availabilityInsert).toHaveBeenLastCalledWith(
      expect.arrayContaining([
        expect.objectContaining({ day_of_week: 2, availability_type: 'WEEKLY_OFF' }),
        expect.objectContaining({ day_of_week: 3, availability_type: 'WEEKLY_OFF' }),
      ]),
    )
  })
})
