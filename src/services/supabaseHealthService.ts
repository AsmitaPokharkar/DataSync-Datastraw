import { supabase } from '../lib/supabase'
import type { ServiceResult } from '../types'

export interface SupabaseConnectivityStatus {
  authReachable: boolean
  apiReachable: boolean
}

/**
 * Repository/service check for verifying Supabase client readiness without
 * querying unmigrated application tables.
 */
export async function checkSupabaseConnectivity(): Promise<
  ServiceResult<SupabaseConnectivityStatus>
> {
  const [{ error: sessionError }, { error: storageError }] = await Promise.all([
    supabase.auth.getSession(),
    supabase.storage.listBuckets(),
  ])

  if (sessionError || storageError) {
    return {
      data: {
        authReachable: !sessionError,
        apiReachable: !storageError,
      },
      error: sessionError?.message ?? storageError?.message ?? 'Unknown error',
    }
  }

  return {
    data: {
      authReachable: true,
      apiReachable: true,
    },
    error: null,
  }
}
