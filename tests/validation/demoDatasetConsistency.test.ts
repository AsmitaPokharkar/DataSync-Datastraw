import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import type { SupabaseClient } from '@supabase/supabase-js'
import { describe, expect, it, vi } from 'vitest'
import {
  buildDemoDataset,
  buildDemoSeedSql,
} from '../../src/services/demoDataset'
import { seedDemoDataset } from '../../src/services/demoSeed'
import {
  evaluateProcessOperatingDay,
  generateMonthlyRoster,
  simulateRosterChange,
} from '../../src/services/scheduling'
import type { Database } from '../../src/types'

describe('Demo Dataset Scale, Diversity & Internal Consistency', () => {
  const dataset = buildDemoDataset()

  it('meets all scale, pod lead, brand mode (~80% single-resource), calendar, leave, and staffing requirements', () => {
    expect(dataset.employees.length).toBeGreaterThanOrEqual(30)
    expect(dataset.pods.length).toBeGreaterThanOrEqual(8)
    expect(dataset.brands.length).toBeGreaterThanOrEqual(10)

    const uniqueLeads = new Set(
      dataset.pods.map((p) => p.lead_employee_id).filter(Boolean),
    )
    expect(uniqueLeads.size).toBeGreaterThanOrEqual(8)

    const singleResourceCount = dataset.brands.filter(
      (b) => b.resource_mode === 'single_resource',
    ).length
    const singleResourceRatio = singleResourceCount / dataset.brands.length
    expect(singleResourceRatio).toBeCloseTo(0.8, 2)

    // Multi-resource brands each have 2 or 3 primary/core employees
    const multiResourceBrands = dataset.brands.filter(
      (b) => b.resource_mode === 'multi_resource',
    )
    expect(multiResourceBrands.length).toBeGreaterThanOrEqual(3)
    for (const brand of multiResourceBrands) {
      const assignedEmpIds = new Set(
        dataset.assignments
          .filter((a) => a.brand_id === brand.id)
          .map((a) => a.employee_id),
      )
      expect(assignedEmpIds.size).toBeGreaterThanOrEqual(2)
    }

    // Shared process assignments (at least one process with 2+ employees)
    const empsPerProcess = new Map<string, Set<string>>()
    const brandsPerEmployee = new Map<string, Set<string>>()
    for (const asg of dataset.assignments) {
      const pSet = empsPerProcess.get(asg.process_id) ?? new Set<string>()
      pSet.add(asg.employee_id)
      empsPerProcess.set(asg.process_id, pSet)

      const bSet = brandsPerEmployee.get(asg.employee_id) ?? new Set<string>()
      bSet.add(asg.brand_id)
      brandsPerEmployee.set(asg.employee_id, bSet)
    }
    expect(
      Array.from(empsPerProcess.values()).some((s) => s.size >= 2),
    ).toBe(true)
    expect(
      Array.from(brandsPerEmployee.values()).some((s) => s.size >= 2),
    ).toBe(true)

    // Process types, calendar modes, weekly-off patterns, holidays, leaves, comp-offs, min staffing
    const procTypes = new Set(dataset.processes.map((p) => p.process_type))
    expect(procTypes).toEqual(
      new Set(['CS', 'ACC', 'NDR', 'RETENTION', 'CUSTOM']),
    )

    const calModes = new Set(
      dataset.processes.map((p) => p.operating_calendar_mode),
    )
    expect(calModes).toEqual(
      new Set([
        'OPERATE_365',
        'EXCEPT_HOLIDAYS',
        'SUNDAYS_AND_HOLIDAYS_OFF',
      ]),
    )

    const weeklyOffWeekdays = new Set(
      dataset.availability
        .filter((a) => a.availability_type === 'WEEKLY_OFF')
        .map((a) => a.day_of_week),
    )
    expect(weeklyOffWeekdays.size).toBeGreaterThanOrEqual(5)

    expect(dataset.holidays.length).toBeGreaterThanOrEqual(3)
    expect(
      dataset.leaves.some((l) => l.status === 'pending'),
    ).toBe(true)
    expect(
      dataset.leaves.some(
        (l) => l.leave_type === 'COMP_OFF' && l.status === 'approved',
      ),
    ).toBe(true)

    const minStaffValues = new Set(
      dataset.processRules.map((r) => r.minimum_staffing),
    )
    expect(minStaffValues).toContain(1)
    expect(minStaffValues).toContain(2)
    expect(minStaffValues).toContain(3)
  })

  it('maintains 100% foreign-key and unique-constraint internal consistency', () => {
    const podIds = new Set(dataset.pods.map((p) => p.id))
    const empIds = new Set(dataset.employees.map((e) => e.id))
    const brandIds = new Set(dataset.brands.map((b) => b.id))
    const processMap = new Map(dataset.processes.map((p) => [p.id, p]))

    // Unique employee codes & emails
    expect(new Set(dataset.employees.map((e) => e.employee_code)).size).toBe(
      dataset.employees.length,
    )
    expect(new Set(dataset.employees.map((e) => e.email)).size).toBe(
      dataset.employees.length,
    )

    // Referential integrity checks
    for (const pod of dataset.pods) {
      if (pod.lead_employee_id) {
        expect(empIds.has(pod.lead_employee_id)).toBe(true)
      }
    }
    for (const emp of dataset.employees) {
      if (emp.pod_id) expect(podIds.has(emp.pod_id)).toBe(true)
    }
    for (const brand of dataset.brands) {
      if (brand.pod_id) expect(podIds.has(brand.pod_id)).toBe(true)
    }
    for (const proc of dataset.processes) {
      expect(brandIds.has(proc.brand_id)).toBe(true)
    }
    for (const asg of dataset.assignments) {
      expect(empIds.has(asg.employee_id)).toBe(true)
      expect(brandIds.has(asg.brand_id)).toBe(true)
      const proc = processMap.get(asg.process_id)
      expect(proc).toBeDefined()
      expect(proc?.brand_id).toBe(asg.brand_id)
    }

    // No duplicate (employee_id, process_id, effective_from) assignments
    const asgKeys = new Set(
      dataset.assignments.map(
        (a) => `${a.employee_id}::${a.process_id}::${a.effective_from}`,
      ),
    )
    expect(asgKeys.size).toBe(dataset.assignments.length)

    // No duplicate availability keys
    const weekdayAvKeys = new Set(
      dataset.availability
        .filter((a) => a.day_of_week !== null)
        .map((a) => `${a.employee_id}::${a.day_of_week}::${a.effective_from}`),
    )
    const expectedWeekdayCount = dataset.availability.filter(
      (a) => a.day_of_week !== null,
    ).length
    expect(weekdayAvKeys.size).toBe(expectedWeekdayCount)
  })
})

describe('Demo Dataset Operational Scenarios Verification', () => {
  const dataset = buildDemoDataset()
  const { engineInput } = dataset
  const monthlyRoster = generateMonthlyRoster(engineInput)

  it('Scenario 1: Single-resource brand (KesarGlow Organics) exhibits a coverage gap when its dedicated employee is on approved leave', () => {
    const kesarBrand = engineInput.brands.find(
      (b) => b.name === 'KesarGlow Organics',
    )!
    expect(kesarBrand.resourceMode).toBe('single_resource')

    const kesarCov = monthlyRoster.coverage.byBrand.find(
      (b) => b.brandId === kesarBrand.id,
    )!
    expect(kesarCov.totalGapShifts).toBeGreaterThanOrEqual(2)

    const kesarDec18Gap = monthlyRoster.coverage.dailyGaps.find(
      (g) => g.brandId === kesarBrand.id && g.date === '2026-12-18',
    )
    expect(kesarDec18Gap).toBeDefined()
  })

  it('Scenario 2: Multi-resource brand (VedicVibe Botanics) maintains 100% coverage when one employee becomes unavailable', () => {
    const vedicBrand = engineInput.brands.find(
      (b) => b.name === 'VedicVibe Botanics',
    )!
    const vedicProcesses = engineInput.processes.filter(
      (p) => p.brandId === vedicBrand.id,
    )
    const vedicProcessIds = new Set(vedicProcesses.map((p) => p.id))

    const vedicBefore = monthlyRoster.coverage.byBrand.find(
      (b) => b.brandId === vedicBrand.id,
    )!
    expect(vedicBefore.coveragePercent).toBe(100)

    // Filter down to VedicVibe sub-problem to test isolated brand resilience cleanly
    const vedicInput = {
      ...engineInput,
      brands: [vedicBrand],
      processes: vedicProcesses,
      processRules: engineInput.processRules.filter((r) =>
        vedicProcessIds.has(r.processId),
      ),
      assignments: engineInput.assignments.filter(
        (a) => a.brandId === vedicBrand.id,
      ),
    }

    const ananya = engineInput.employees.find((e) => e.employeeCode === 'DS-102')!
    const simReport = simulateRosterChange(vedicInput, {
      employeeId: ananya.id,
      unavailableDates: ['2026-12-16'],
      reason: 'Demo unavailability check',
    })

    expect(simReport.canMaintainCoverage).toBe(true)
    expect(simReport.afterStatus).toBe('VALID')
    expect(simReport.affectedBrands[0]?.afterCoveragePercent).toBe(100)
  })

  it('Scenario 3: Multi-resource brand (ShaktiFit Gear) still has a staffing problem on peak date', () => {
    const shaktiBrand = engineInput.brands.find(
      (b) => b.name === 'ShaktiFit Gear',
    )!
    expect(shaktiBrand.resourceMode).toBe('multi_resource')

    const shaktiCov = monthlyRoster.coverage.byBrand.find(
      (b) => b.brandId === shaktiBrand.id,
    )!
    expect(shaktiCov.totalGapShifts).toBeGreaterThanOrEqual(1)

    const peakGap = monthlyRoster.coverage.dailyGaps.find(
      (g) => g.brandId === shaktiBrand.id && g.date === '2026-12-20',
    )
    expect(peakGap).toBeDefined()
  })

  it('Scenario 4: Different process operating calendars exist under the same brand (AetherHome Living)', () => {
    const aetherBrand = engineInput.brands.find(
      (b) => b.name === 'AetherHome Living',
    )!
    const aetherProcs = engineInput.processes.filter(
      (p) => p.brandId === aetherBrand.id,
    )

    const cs365 = aetherProcs.find((p) => p.operatingCalendarMode === 'OPERATE_365')!
    const accExHol = aetherProcs.find(
      (p) => p.operatingCalendarMode === 'EXCEPT_HOLIDAYS',
    )!
    const retSunOff = aetherProcs.find(
      (p) => p.operatingCalendarMode === 'SUNDAYS_AND_HOLIDAYS_OFF',
    )!

    expect(cs365).toBeDefined()
    expect(accExHol).toBeDefined()
    expect(retSunOff).toBeDefined()

    // On Sunday 2026-12-20: CS and ACC operate, Retention is closed
    expect(
      evaluateProcessOperatingDay(
        {
          processId: cs365.id,
          brandId: aetherBrand.id,
          operatingCalendarMode: cs365.operatingCalendarMode,
          holidayCalendar: cs365.holidayCalendar,
        },
        engineInput.processRules,
        engineInput.holidays,
        '2026-12-20',
      ).isOperating,
    ).toBe(true)

    expect(
      evaluateProcessOperatingDay(
        {
          processId: accExHol.id,
          brandId: aetherBrand.id,
          operatingCalendarMode: accExHol.operatingCalendarMode,
          holidayCalendar: accExHol.holidayCalendar,
        },
        engineInput.processRules,
        engineInput.holidays,
        '2026-12-20',
      ).isOperating,
    ).toBe(true)

    expect(
      evaluateProcessOperatingDay(
        {
          processId: retSunOff.id,
          brandId: aetherBrand.id,
          operatingCalendarMode: retSunOff.operatingCalendarMode,
          holidayCalendar: retSunOff.holidayCalendar,
        },
        engineInput.processRules,
        engineInput.holidays,
        '2026-12-20',
      ).isOperating,
    ).toBe(false)

    // On Christmas 2026-12-25: only CS (365-day) operates; ACC and Retention are closed
    expect(
      evaluateProcessOperatingDay(
        {
          processId: cs365.id,
          brandId: aetherBrand.id,
          operatingCalendarMode: cs365.operatingCalendarMode,
          holidayCalendar: cs365.holidayCalendar,
        },
        engineInput.processRules,
        engineInput.holidays,
        '2026-12-25',
      ).isOperating,
    ).toBe(true)

    expect(
      evaluateProcessOperatingDay(
        {
          processId: accExHol.id,
          brandId: aetherBrand.id,
          operatingCalendarMode: accExHol.operatingCalendarMode,
          holidayCalendar: accExHol.holidayCalendar,
        },
        engineInput.processRules,
        engineInput.holidays,
        '2026-12-25',
      ).isOperating,
    ).toBe(false)
  })
})

describe('Safe, Repeatable Seed Process', () => {
  it('supabase/seed.sql matches buildDemoSeedSql() and uses non-destructive ON CONFLICT DO NOTHING', () => {
    const fileSql = readFileSync(
      resolve(process.cwd(), 'supabase/seed.sql'),
      'utf8',
    )
    expect(fileSql).toBe(buildDemoSeedSql())
    expect(fileSql).toContain('ON CONFLICT (id) DO NOTHING')
    expect(fileSql).not.toMatch(/\b(DROP|TRUNCATE|DELETE)\b/i)
  })

  it('seedDemoDataset uses idempotent upserts and can be called repeatedly without deleting data', async () => {
    const upsertCalls: string[] = []
    const mockClient = {
      from: vi.fn((table: string) => ({
        upsert: vi.fn(async () => {
          upsertCalls.push(table)
          return { data: null, error: null }
        }),
      })),
    } as unknown as SupabaseClient<Database>

    const firstRun = await seedDemoDataset(mockClient)
    const secondRun = await seedDemoDataset(mockClient)

    expect(firstRun.error).toBeNull()
    expect(secondRun.error).toBeNull()
    expect(firstRun.data).toEqual(secondRun.data)
    expect(firstRun.data?.employeesCount).toBe(34)
    expect(firstRun.data?.podsCount).toBe(8)
    expect(firstRun.data?.brandsCount).toBe(15)
    expect(upsertCalls).toHaveLength(20) // 10 upsert calls per run × 2 runs
  })
})
