import { supabase } from '../lib/supabase'
import type { ServiceResult, TableName } from '../types'

export const CORE_SCHEMA_TABLES: readonly TableName[] = [
  'employees',
  'pods',
  'brands',
  'processes',
  'assignments',
  'process_rules',
  'employee_availability',
  'leave_requests',
  'public_holidays',
  'roster_months',
  'roster_entries',
  'conflict_reports',
]

export type TableReadinessState =
  | 'accessible'
  | 'missing_migration'
  | 'rls_denied'
  | 'error'

export interface TableIntegrationCheck {
  table: TableName
  state: TableReadinessState
  rowCount: number | null
  message?: string
}

function classifyPostgrestError(
  code?: string,
  message?: string,
): TableReadinessState {
  const normalized = (message ?? '').toLowerCase()
  if (
    code === 'PGRST205' ||
    code === '42P01' ||
    normalized.includes('schema cache') ||
    normalized.includes('does not exist')
  ) {
    return 'missing_migration'
  }
  if (
    code === '42501' ||
    normalized.includes('permission denied') ||
    normalized.includes('row-level security')
  ) {
    return 'rls_denied'
  }
  return 'error'
}

/**
 * Inspect live Supabase table availability and RLS behavior across the 12 core tables
 * using typed HEAD count queries without inventing writes.
 */
export async function inspectDatabaseTables(): Promise<
  ServiceResult<TableIntegrationCheck[]>
> {
  const checks = await Promise.all(
    CORE_SCHEMA_TABLES.map(async (table): Promise<TableIntegrationCheck> => {
      const { count, error } = await supabase
        .from(table)
        .select('id', { count: 'exact', head: true })

      if (error) {
        return {
          table,
          state: classifyPostgrestError(error.code, error.message),
          rowCount: null,
          message: error.message,
        }
      }

      return {
        table,
        state: 'accessible',
        rowCount: count ?? 0,
      }
    }),
  )

  return { data: checks, error: null }
}
