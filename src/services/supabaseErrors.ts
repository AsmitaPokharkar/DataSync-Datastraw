export interface PostgrestErrorLike {
  code?: string
  message: string
}

/**
 * Translate Postgres/PostgREST error codes into actionable domain messages.
 */
export function formatDatabaseError(
  error: PostgrestErrorLike | null | undefined,
  fallback: string,
  uniqueMessages?: Record<string, string>,
): string {
  if (!error) return fallback

  if (error.code === '23505') {
    if (uniqueMessages) {
      for (const [needle, customMessage] of Object.entries(uniqueMessages)) {
        if (error.message.includes(needle)) {
          return customMessage
        }
      }
    }
    return 'A duplicate record with these unique fields already exists.'
  }

  if (error.code === '23503') {
    return 'Referenced record does not exist or violates a relational constraint.'
  }

  if (error.code === '23514') {
    return 'Input violates a database validation constraint. Check your values and dates.'
  }

  if (
    error.code === 'PGRST205' ||
    error.code === '42P01' ||
    error.message.toLowerCase().includes('schema cache')
  ) {
    return 'Database tables are not migrated yet. Apply the SQL migrations in supabase/migrations/ first.'
  }

  return error.message || fallback
}

export function unwrapSingleRelation<T>(
  value: T | T[] | null | undefined,
): T | null {
  if (!value) return null
  return Array.isArray(value) ? (value[0] ?? null) : value
}
