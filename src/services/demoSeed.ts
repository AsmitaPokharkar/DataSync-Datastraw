import type { SupabaseClient } from '@supabase/supabase-js'
import { supabase } from '../lib/supabase'
import type { Database, ServiceResult } from '../types'
import { buildDemoDataset, buildDemoSeedSql } from './demoDataset'
import { formatDatabaseError } from './supabaseErrors'

export { buildDemoSeedSql }

export interface DemoSeedSummary {
  podsCount: number
  employeesCount: number
  brandsCount: number
  processesCount: number
  assignmentsCount: number
  leavesCount: number
  holidaysCount: number
}

/**
 * Safely and idempotently seed the realistic fictional Indian D2C demo dataset
 * into Supabase using upserts without deleting or truncating any existing data.
 */
export async function seedDemoDataset(
  client: SupabaseClient<Database> = supabase,
): Promise<ServiceResult<DemoSeedSummary>> {
  const dataset = buildDemoDataset()

  // 1. Insert pods without lead_employee_id first (employees reference pods)
  const initialPods = dataset.pods.map((pod) => ({
    ...pod,
    lead_employee_id: null,
  }))

  const podsRes = await client
    .from('pods')
    .upsert(initialPods, { onConflict: 'id' })
  if (podsRes.error) {
    return {
      data: null,
      error: formatDatabaseError(podsRes.error, 'Failed to seed pods.'),
    }
  }

  // 2. Upsert employees
  const empRes = await client
    .from('employees')
    .upsert(dataset.employees, { onConflict: 'id' })
  if (empRes.error) {
    return {
      data: null,
      error: formatDatabaseError(empRes.error, 'Failed to seed employees.'),
    }
  }

  // 3. Link pod leads now that employees exist
  const podLeadRes = await client
    .from('pods')
    .upsert(dataset.pods, { onConflict: 'id' })
  if (podLeadRes.error) {
    return {
      data: null,
      error: formatDatabaseError(podLeadRes.error, 'Failed to assign pod leads.'),
    }
  }

  // 4. Upsert brands, processes, rules, assignments, availability, leaves, holidays
  const steps = [
    () => client.from('brands').upsert(dataset.brands, { onConflict: 'id' }),
    () =>
      client.from('processes').upsert(dataset.processes, { onConflict: 'id' }),
    () =>
      client
        .from('process_rules')
        .upsert(dataset.processRules, { onConflict: 'id' }),
    () =>
      client
        .from('assignments')
        .upsert(dataset.assignments, { onConflict: 'id' }),
    () =>
      client
        .from('employee_availability')
        .upsert(dataset.availability, { onConflict: 'id' }),
    () =>
      client
        .from('leave_requests')
        .upsert(dataset.leaves, { onConflict: 'id' }),
    () =>
      client
        .from('public_holidays')
        .upsert(dataset.holidays, { onConflict: 'id' }),
  ]

  for (const runStep of steps) {
    const res = await runStep()
    if (res.error) {
      return {
        data: null,
        error: formatDatabaseError(
          res.error,
          'Failed during demo dataset seeding.',
        ),
      }
    }
  }

  return {
    data: {
      podsCount: dataset.pods.length,
      employeesCount: dataset.employees.length,
      brandsCount: dataset.brands.length,
      processesCount: dataset.processes.length,
      assignmentsCount: dataset.assignments.length,
      leavesCount: dataset.leaves.length,
      holidaysCount: dataset.holidays.length,
    },
    error: null,
  }
}
