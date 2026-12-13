import type { SupabaseClient } from '@supabase/supabase-js'
import { supabase } from '../lib/supabase'
import type { Database, ServiceResult } from '../types'
import { formatDatabaseError } from './supabaseErrors'

export interface ProcessRuleRecord {
  id: string
  processId: string
  dayOfWeek: number | null
  specificDate: string | null
  isOperating: boolean
  minimumStaffing: number
  shiftStart: string | null
  shiftEnd: string | null
  effectiveFrom: string
  effectiveTo: string | null
  createdAt: string
  updatedAt: string
}

export interface ProcessRuleMutationInput {
  processId: string
  dayOfWeek: number | null
  specificDate: string | null
  isOperating: boolean
  minimumStaffing: number
  shiftStart: string | null
  shiftEnd: string | null
  effectiveFrom: string
  effectiveTo: string | null
}

function mapRuleRow(
  row: Database['public']['Tables']['process_rules']['Row'],
): ProcessRuleRecord {
  return {
    id: row.id,
    processId: row.process_id,
    dayOfWeek: row.day_of_week,
    specificDate: row.specific_date,
    isOperating: row.is_operating,
    minimumStaffing: row.minimum_staffing,
    shiftStart: row.shift_start,
    shiftEnd: row.shift_end,
    effectiveFrom: row.effective_from,
    effectiveTo: row.effective_to,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  }
}

/** List operating & minimum staffing rules for a process (weekday or specific date). */
export async function listProcessRules(
  processId: string,
  client: SupabaseClient<Database> = supabase,
): Promise<ServiceResult<ProcessRuleRecord[]>> {
  const { data, error } = await client
    .from('process_rules')
    .select('*')
    .eq('process_id', processId)
    .order('day_of_week', { ascending: true })

  if (error) {
    return {
      data: null,
      error: formatDatabaseError(error, 'Failed to load process rules.'),
    }
  }

  return {
    data: (data ?? []).map(mapRuleRow),
    error: null,
  }
}

/** Create a weekday or date-specific minimum staffing rule for a process. */
export async function createProcessRule(
  input: ProcessRuleMutationInput,
  client: SupabaseClient<Database> = supabase,
): Promise<ServiceResult<ProcessRuleRecord>> {
  const { data, error } = await client
    .from('process_rules')
    .insert({
      process_id: input.processId,
      day_of_week: input.dayOfWeek,
      specific_date: input.specificDate,
      is_operating: input.isOperating,
      minimum_staffing: input.minimumStaffing,
      shift_start: input.shiftStart,
      shift_end: input.shiftEnd,
      effective_from: input.effectiveFrom,
      effective_to: input.effectiveTo,
    })
    .select('*')
    .single()

  if (error || !data) {
    return {
      data: null,
      error: formatDatabaseError(error, 'Failed to create process rule.', {
        process_rules_unique_day_effective:
          'A rule for this weekday and start date already exists on this process.',
        idx_process_rules_specific_date:
          'A date-specific staffing rule for this date already exists on this process.',
      }),
    }
  }

  return { data: mapRuleRow(data), error: null }
}

/** Update an existing process rule. */
export async function updateProcessRule(
  ruleId: string,
  input: ProcessRuleMutationInput,
  client: SupabaseClient<Database> = supabase,
): Promise<ServiceResult<ProcessRuleRecord>> {
  const { data, error } = await client
    .from('process_rules')
    .update({
      process_id: input.processId,
      day_of_week: input.dayOfWeek,
      specific_date: input.specificDate,
      is_operating: input.isOperating,
      minimum_staffing: input.minimumStaffing,
      shift_start: input.shiftStart,
      shift_end: input.shiftEnd,
      effective_from: input.effectiveFrom,
      effective_to: input.effectiveTo,
    })
    .eq('id', ruleId)
    .select('*')
    .single()

  if (error || !data) {
    return {
      data: null,
      error: formatDatabaseError(error, 'Failed to update process rule.'),
    }
  }

  return { data: mapRuleRow(data), error: null }
}
