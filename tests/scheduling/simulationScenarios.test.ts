import { describe, expect, it } from 'vitest'
import {
  buildScenarioASingleResource,
  buildScenarioBMultiResource,
  simulateRosterChange,
} from '../../src/services/scheduling'

describe('Roster Change Simulation — Scenario A (Single-Resource Brand)', () => {
  it('detects unsolvable gaps across all processes when dedicated employee is unavailable and excludes unassigned staff', () => {
    const { input, request } = buildScenarioASingleResource()
    const report = simulateRosterChange(input, request)

    // Published / original roster remains valid and untouched
    expect(report.publishedRosterUntouched).toBe(true)
    expect(report.beforeStatus).toBe('VALID')
    expect(report.beforeRoster.isValid).toBe(true)

    // Simulated roster fails cleanly with explicit gaps and conflicts
    expect(report.afterStatus).toBe('INVALID_UNSOLVABLE')
    expect(report.canMaintainCoverage).toBe(false)
    expect(report.unavailableEmployee.fullName).toBe('Ananya Rao')
    expect(report.unavailableDates).toEqual(['2026-12-15'])

    // Both Solis Nutrition processes are affected with 0/1 coverage after simulation
    expect(report.affectedProcesses).toHaveLength(2)
    for (const proc of report.affectedProcesses) {
      expect(proc.brandName).toBe('Solis Nutrition')
      expect(proc.beforeAssigned).toBe(1)
      expect(proc.afterAssigned).toBe(0)
      expect(proc.gapCount).toBe(1)
      expect(proc.hasAlternateAssignedResource).toBe(false)
      expect(proc.validAlternateEmployees).toHaveLength(0)
      expect(proc.status).toBe('UNSOLVABLE_GAP')
    }

    // Never recommends Marcus Chen (emp-other, unassigned to Solis Nutrition)
    const combinedResolutionText = report.possibleResolutions.join(' ')
    expect(combinedResolutionText).not.toContain('Marcus Chen')
    expect(combinedResolutionText).toContain('No alternate assigned resource')

    // Brand comparison shows before 100% -> after 0%
    const solisBrand = report.affectedBrands.find(
      (b) => b.brandName === 'Solis Nutrition',
    )
    expect(solisBrand).toMatchObject({
      beforeCoveragePercent: 100,
      afterCoveragePercent: 0,
      deltaGapShifts: 2,
    })

    // Unresolved mandatory conflicts reported
    expect(report.unresolvedMandatoryConflicts.length).toBe(2)
  })
})

describe('Roster Change Simulation — Scenario B (Multi-Resource Brand)', () => {
  it('maintains 100% coverage using valid shared-process reallocations when one of three employees is unavailable', () => {
    const { input, request } = buildScenarioBMultiResource()
    const report = simulateRosterChange(input, request)

    expect(report.publishedRosterUntouched).toBe(true)
    expect(report.beforeStatus).toBe('VALID')
    expect(report.afterStatus).toBe('VALID')
    expect(report.canMaintainCoverage).toBe(true)
    expect(report.unresolvedMandatoryConflicts).toHaveLength(0)

    const veloraBrand = report.affectedBrands.find(
      (b) => b.brandName === 'Velora Skincare',
    )
    expect(veloraBrand).toMatchObject({
      resourceMode: 'multi_resource',
      beforeCoveragePercent: 100,
      afterCoveragePercent: 100,
      deltaGapShifts: 0,
    })

    // Rohan's shared Order Support (CS) shift on 2026-12-15 was validly covered
    expect(report.reallocatedShifts.length).toBeGreaterThanOrEqual(1)
    const csReallocation = report.reallocatedShifts.find(
      (r) => r.processName === 'Order Support (CS)',
    )
    expect(csReallocation).toBeDefined()
    expect(csReallocation?.replacementEmployeeName).toBe('Elena Vance')

    // Only validly assigned employees exist in the simulated roster
    const dec15Working = report.afterRoster.entries.filter(
      (e) => e.date === '2026-12-15' && e.rosterStatus === 'WORKING',
    )
    expect(dec15Working).toHaveLength(3)
    expect(dec15Working.some((e) => e.employeeId === 'emp-b1')).toBe(false)
  })

  it('never recommends an employee whose assignment is expired or incompatible', () => {
    const { input, request } = buildScenarioBMultiResource()
    // Expire Elena's Order Support (CS) assignment and Priya's NDR assignment before 2026-12-15
    input.assignments = input.assignments.map((asg) =>
      asg.id === 'asg-b2'
        ? { ...asg, effectiveTo: '2026-12-10' }
        : asg,
    )

    const report = simulateRosterChange(input, request)

    expect(report.afterStatus).toBe('INVALID_UNSOLVABLE')
    expect(report.canMaintainCoverage).toBe(false)

    const csAffected = report.affectedProcesses.find(
      (p) => p.processName === 'Order Support (CS)',
    )
    expect(csAffected?.hasAlternateAssignedResource).toBe(false)
    expect(csAffected?.validAlternateEmployees).toHaveLength(0)
  })
})
