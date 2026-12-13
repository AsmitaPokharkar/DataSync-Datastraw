import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { describe, expect, it } from 'vitest'
import { getCurrentSession, signInWithEmail } from '../../src/services/authService'
import {
  CORE_SCHEMA_TABLES,
  inspectDatabaseTables,
} from '../../src/services/databaseService'

const REQUIRED_TABLES = [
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
] as const

const REQUIRED_ROSTER_STATUSES = [
  'WORKING',
  'WEEKLY_OFF',
  'LEAVE',
  'COMP_OFF',
  'PUBLIC_HOLIDAY',
  'NOT_REQUIRED',
] as const

describe('Supabase schema migrations & TypeScript types', () => {
  const schemaSql = readFileSync(
    resolve(process.cwd(), 'supabase/migrations/202612130001_initial_schema.sql'),
    'utf8',
  )
  const rlsSql = readFileSync(
    resolve(process.cwd(), 'supabase/migrations/202612130002_rls_policies.sql'),
    'utf8',
  )

  it('defines all 12 core tables with UUID primary keys and timestamps', () => {
    expect(CORE_SCHEMA_TABLES).toHaveLength(12)
    for (const table of REQUIRED_TABLES) {
      expect(CORE_SCHEMA_TABLES).toContain(table)
      expect(schemaSql).toContain(`CREATE TABLE IF NOT EXISTS public.${table}`)
    }

    const uuidPkMatches = schemaSql.match(
      /id uuid PRIMARY KEY DEFAULT gen_random_uuid\(\)/g,
    )
    expect(uuidPkMatches).toHaveLength(12)

    const updatedAtMatches = schemaSql.match(/updated_at timestamptz NOT NULL DEFAULT now\(\)/g)
    expect(updatedAtMatches).toHaveLength(12)
  })

  it('supports all required roster entry statuses', () => {
    for (const status of REQUIRED_ROSTER_STATUSES) {
      expect(schemaSql).toContain(`'${status}'`)
    }
  })

  it('enables RLS and authenticated-only policies for all 12 tables', () => {
    for (const table of REQUIRED_TABLES) {
      expect(rlsSql).toContain(`'${table}'`)
    }
    expect(rlsSql).toContain('ENABLE ROW LEVEL SECURITY')
    expect(rlsSql).toContain('REVOKE ALL ON TABLE public.%I FROM anon')
    expect(rlsSql).toContain('TO authenticated')
    expect(rlsSql).toContain('(SELECT auth.uid()) IS NOT NULL')
  })
})

describe('Live Supabase client & database integration', () => {
  it('initializes the typed Supabase client and checks session cleanly', async () => {
    const sessionResult = await getCurrentSession()
    expect(sessionResult.error).toBeNull()
    expect(sessionResult.data?.session).toBeNull()
  })

  it('reaches live Supabase Auth and rejects invalid credentials cleanly', async () => {
    const signInResult = await signInWithEmail(
      'invalid-integration-check@datasync.example',
      'wrong-password-123',
    )
    expect(signInResult.data).toBeNull()
    expect(typeof signInResult.error).toBe('string')
    expect((signInResult.error ?? '').length).toBeGreaterThan(0)
  })

  it('inspects all 12 tables against live Supabase PostgREST without crashing', async () => {
    const inspection = await inspectDatabaseTables()
    expect(inspection.error).toBeNull()
    expect(inspection.data).toHaveLength(12)

    for (const tableCheck of inspection.data ?? []) {
      expect([
        'accessible',
        'missing_migration',
        'rls_denied',
      ]).toContain(tableCheck.state)
    }
  })
})
