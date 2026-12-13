import { useEffect, useState } from 'react'
import { supabase } from '../lib/supabase'
import {
  inspectDatabaseTables,
  type TableIntegrationCheck,
} from '../services/databaseService'

type TestStatus = 'checking' | 'connected' | 'error'

interface CheckResult {
  status: TestStatus
  envConfigured: boolean
  authCheck: string
  apiCheck: string
  schemaSummary: string
  errorMessage?: string
}

function sanitizeMessage(message: string): string {
  return message
    .replace(/https?:\/\/[^\s)]+/gi, '[redacted-url]')
    .replace(/sb_[a-zA-Z0-9_-]+/g, '[redacted-key]')
    .replace(/eyJ[a-zA-Z0-9_-]+\.[a-zA-Z0-9_-]+\.[a-zA-Z0-9_-]+/g, '[redacted-token]')
}

function summarizeTables(tables: readonly TableIntegrationCheck[]): string {
  const accessible = tables.filter((t) => t.state === 'accessible').length
  const missing = tables.filter((t) => t.state === 'missing_migration').length
  if (accessible === tables.length) {
    return `All ${tables.length} tables migrated & accessible`
  }
  if (missing === tables.length) {
    return `Pending migration (${tables.length} tables awaiting SQL apply)`
  }
  return `${accessible}/${tables.length} tables accessible, ${missing} pending migration`
}

/**
 * Verifies Supabase client initialization, auth session access, API reachability,
 * and schema migration readiness without exposing credentials.
 */
export function SupabaseConnectionTest() {
  const [result, setResult] = useState<CheckResult>({
    status: 'checking',
    envConfigured: Boolean(
      import.meta.env.VITE_SUPABASE_URL &&
        import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY,
    ),
    authCheck: 'Pending',
    apiCheck: 'Pending',
    schemaSummary: 'Pending',
  })

  useEffect(() => {
    let active = true

    async function runConnectionTest() {
      try {
        const [{ error: sessionError }, { error: storageError }, schemaRes] =
          await Promise.all([
            supabase.auth.getSession(),
            supabase.storage.listBuckets(),
            inspectDatabaseTables(),
          ])

        if (!active) return

        const schemaSummary = schemaRes.data
          ? summarizeTables(schemaRes.data)
          : 'Unable to inspect schema'

        if (sessionError || storageError) {
          const rawReason =
            sessionError?.message || storageError?.message || 'Unknown error'
          setResult({
            status: 'error',
            envConfigured: true,
            authCheck: sessionError ? 'Failed' : 'Passed',
            apiCheck: storageError ? 'Failed' : 'Passed',
            schemaSummary,
            errorMessage: sanitizeMessage(rawReason),
          })
          return
        }

        setResult({
          status: 'connected',
          envConfigured: true,
          authCheck: 'Passed (session check OK)',
          apiCheck: 'Passed (Supabase API reachable & key accepted)',
          schemaSummary,
        })
      } catch (err) {
        if (!active) return
        const message =
          err instanceof Error ? err.message : 'Unexpected connection error'
        setResult({
          status: 'error',
          envConfigured: false,
          authCheck: 'Failed',
          apiCheck: 'Failed',
          schemaSummary: 'Check failed',
          errorMessage: sanitizeMessage(message),
        })
      }
    }

    void runConnectionTest()

    return () => {
      active = false
    }
  }, [])

  return (
    <aside
      aria-label="Supabase connection and schema check"
      className="rounded-lg border border-slate-200 bg-slate-50/70 p-4 text-left text-sm text-slate-800"
    >
      <div className="mb-2 flex items-center justify-between gap-2">
        <strong className="text-xs font-semibold text-slate-900">
          Supabase Client &amp; Schema Check
        </strong>
        <span
          className={
            result.status === 'connected'
              ? 'rounded bg-emerald-100 px-2 py-0.5 text-xs font-medium text-emerald-800'
              : result.status === 'error'
                ? 'rounded bg-red-100 px-2 py-0.5 text-xs font-medium text-red-800'
                : 'rounded bg-amber-100 px-2 py-0.5 text-xs font-medium text-amber-800'
          }
        >
          {result.status === 'connected'
            ? 'Connected'
            : result.status === 'error'
              ? 'Error'
              : 'Checking...'}
        </span>
      </div>
      <ul className="space-y-1 text-xs text-slate-600">
        <li>
          Env variables loaded:{' '}
          <strong className="text-slate-900">
            {result.envConfigured ? 'Yes' : 'No'}
          </strong>
        </li>
        <li>
          Auth check:{' '}
          <strong className="text-slate-900">{result.authCheck}</strong>
        </li>
        <li>
          API check:{' '}
          <strong className="text-slate-900">{result.apiCheck}</strong>
        </li>
        <li>
          Schema status:{' '}
          <strong className="text-slate-900">{result.schemaSummary}</strong>
        </li>
      </ul>
      {result.errorMessage && (
        <p className="mt-2 text-xs text-red-600">
          Details: {result.errorMessage}
        </p>
      )}
    </aside>
  )
}
