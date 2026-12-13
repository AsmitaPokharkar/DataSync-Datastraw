import type { CoverageGap, ISODateString } from '../../types'
import type { HolidayRuleSpec, ProcessRuleSpec } from './rules'
import { evaluateProcessOperatingDay } from './rules'
import type {
  BrandCoverageSummary,
  CoverageReport,
  DailyProcessCoverage,
  EngineBrand,
  EngineProcess,
  EngineRosterEntry,
  ProcessCoverageSummary,
} from './schedulingTypes'

export interface CalculateCoverageInput {
  dates: readonly ISODateString[]
  brands: readonly EngineBrand[]
  processes: readonly EngineProcess[]
  processRules: readonly ProcessRuleSpec[]
  holidays: readonly HolidayRuleSpec[]
  entries: readonly EngineRosterEntry[]
}

function roundCoveragePercent(assigned: number, required: number): number {
  if (required <= 0) return 100
  return Math.min(100, Math.round((assigned / required) * 1000) / 10)
}

/**
 * Compute daily, per-process, and per-brand staffing coverage across the month.
 */
export function calculateCoverage(
  input: CalculateCoverageInput,
): CoverageReport {
  const daily: DailyProcessCoverage[] = []
  const dailyGaps: CoverageGap[] = []

  const workingCountByProcessDate = new Map<string, number>()
  for (const entry of input.entries) {
    if (entry.rosterStatus !== 'WORKING' || !entry.processId) continue
    const key = `${entry.processId}::${entry.date}`
    workingCountByProcessDate.set(
      key,
      (workingCountByProcessDate.get(key) ?? 0) + 1,
    )
  }

  const activeProcesses = [...input.processes]
    .filter((p) => p.status === 'active')
    .sort((a, b) => a.id.localeCompare(b.id))

  const brandMap = new Map(input.brands.map((b) => [b.id, b]))
  const processTotals = new Map<
    string,
    {
      process: EngineProcess
      operatingDays: number
      required: number
      assigned: number
      gap: number
    }
  >()

  for (const proc of activeProcesses) {
    const parentBrand = brandMap.get(proc.brandId)
    if (parentBrand && parentBrand.status !== 'active') {
      continue
    }

    const totals = {
      process: proc,
      operatingDays: 0,
      required: 0,
      assigned: 0,
      gap: 0,
    }
    processTotals.set(proc.id, totals)

    for (const date of input.dates) {
      const evaluation = evaluateProcessOperatingDay(
        {
          processId: proc.id,
          brandId: proc.brandId,
          operatingCalendarMode: proc.operatingCalendarMode,
          holidayCalendar: proc.holidayCalendar,
        },
        input.processRules,
        input.holidays,
        date,
      )

      const assignedCount =
        workingCountByProcessDate.get(`${proc.id}::${date}`) ?? 0
      const requiredCount = evaluation.isOperating
        ? evaluation.minimumStaffing
        : 0
      const gapCount = Math.max(0, requiredCount - assignedCount)

      if (evaluation.isOperating) {
        totals.operatingDays += 1
      }
      totals.required += requiredCount
      totals.assigned += Math.min(assignedCount, requiredCount)
      totals.gap += gapCount

      daily.push({
        date,
        brandId: proc.brandId,
        processId: proc.id,
        processName: proc.name,
        isOperating: evaluation.isOperating,
        requiredCount,
        assignedCount,
        gapCount,
        operatingReason: evaluation.reason,
      })

      if (gapCount > 0) {
        dailyGaps.push({
          date,
          brandId: proc.brandId,
          processId: proc.id,
          requiredCount,
          assignedCount,
        })
      }
    }
  }

  const byProcess: ProcessCoverageSummary[] = Array.from(
    processTotals.values(),
  ).map((t) => ({
    processId: t.process.id,
    brandId: t.process.brandId,
    processName: t.process.name,
    operatingDays: t.operatingDays,
    totalRequiredStaffShifts: t.required,
    totalAssignedStaffShifts: t.assigned,
    totalGapShifts: t.gap,
    coveragePercent: roundCoveragePercent(t.assigned, t.required),
  }))

  const brandAgg = new Map<
    string,
    { name: string; required: number; assigned: number; gap: number }
  >()
  for (const brand of input.brands) {
    if (brand.status !== 'active') continue
    brandAgg.set(brand.id, {
      name: brand.name,
      required: 0,
      assigned: 0,
      gap: 0,
    })
  }

  for (const procSummary of byProcess) {
    const agg = brandAgg.get(procSummary.brandId)
    if (!agg) continue
    agg.required += procSummary.totalRequiredStaffShifts
    agg.assigned += procSummary.totalAssignedStaffShifts
    agg.gap += procSummary.totalGapShifts
  }

  const byBrand: BrandCoverageSummary[] = Array.from(brandAgg.entries())
    .map(([brandId, agg]) => ({
      brandId,
      brandName: agg.name,
      totalRequiredStaffShifts: agg.required,
      totalAssignedStaffShifts: agg.assigned,
      totalGapShifts: agg.gap,
      coveragePercent: roundCoveragePercent(agg.assigned, agg.required),
    }))
    .sort((a, b) => a.brandName.localeCompare(b.brandName))

  return {
    daily,
    byProcess,
    byBrand,
    dailyGaps,
  }
}
