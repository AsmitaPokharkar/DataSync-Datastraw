import { useEffect, useState } from 'react'
import { supabase } from '../lib/supabase'

type TestStatus = 'checking' | 'connected' | 'error'

interface CheckResult {
  status: TestStatus
  envConfigured: boolean
  authCheck: string
  apiCheck: string
  errorMessage?: string
}

function sanitizeMessage(message: string): string {
  return message
    .replace(/https?:\/\/[^\s)]+/gi, '[redacted-url]')
    .replace(/sb_[a-zA-Z0-9_-]+/g, '[redacted-key]')
    .replace(/eyJ[a-zA-Z0-9_-]+\.[a-zA-Z0-9_-]+\.[a-zA-Z0-9_-]+/g, '[redacted-token]')
}

/**
 * Temporary Supabase connectivity check.
 * Verifies client initialization, auth state access, and API gateway reachability
 * without creating database tables or exposing credentials.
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
  })

  useEffect(() => {
    let active = true

    async function runConnectionTest() {
      try {
        const [{ error: sessionError }, { error: storageError }] =
          await Promise.all([
            supabase.auth.getSession(),
            supabase.storage.listBuckets(),
          ])

        if (!active) return

        if (sessionError || storageError) {
          const rawReason =
            sessionError?.message || storageError?.message || 'Unknown error'
          setResult({
            status: 'error',
            envConfigured: true,
            authCheck: sessionError ? 'Failed' : 'Passed',
            apiCheck: storageError ? 'Failed' : 'Passed',
            errorMessage: sanitizeMessage(rawReason),
          })
          return
        }

        setResult({
          status: 'connected',
          envConfigured: true,
          authCheck: 'Passed (session check OK)',
          apiCheck: 'Passed (Supabase API reachable & key accepted)',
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
      aria-label="Temporary Supabase connection test"
      className="mx-auto my-6 max-w-md rounded-lg border border-slate-300 bg-white p-4 text-left text-sm text-slate-800 shadow-sm dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
    >
      <div className="mb-2 flex items-center justify-between">
        <strong className="font-semibold">
          Supabase Connection Test (Temporary)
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
      <ul className="space-y-1 text-xs">
        <li>
          Env variables loaded:{' '}
          <strong>{result.envConfigured ? 'Yes' : 'No'}</strong>
        </li>
        <li>
          Auth check: <strong>{result.authCheck}</strong>
        </li>
        <li>
          API check: <strong>{result.apiCheck}</strong>
        </li>
      </ul>
      {result.errorMessage && (
        <p className="mt-2 text-xs text-red-600 dark:text-red-400">
          Details: {result.errorMessage}
        </p>
      )}
    </aside>
  )
}
