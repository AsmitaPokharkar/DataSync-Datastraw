import type { AuthChangeEvent, Session, User } from '@supabase/auth-js'
import { supabase } from '../lib/supabase'
import type { ServiceResult } from '../types'

export interface AuthSessionData {
  session: Session | null
  user: User | null
}

/** Retrieve the active Supabase auth session. */
export async function getCurrentSession(): Promise<
  ServiceResult<AuthSessionData>
> {
  const { data, error } = await supabase.auth.getSession()
  if (error) {
    return { data: null, error: error.message }
  }
  return {
    data: {
      session: data.session,
      user: data.session?.user ?? null,
    },
    error: null,
  }
}

/** Sign in with email and password via Supabase Auth. */
export async function signInWithEmail(
  email: string,
  password: string,
): Promise<ServiceResult<AuthSessionData>> {
  const { data, error } = await supabase.auth.signInWithPassword({
    email: email.trim(),
    password,
  })

  if (error) {
    return { data: null, error: error.message }
  }

  return {
    data: {
      session: data.session,
      user: data.user,
    },
    error: null,
  }
}

/** Register a new operations user via Supabase Auth. */
export async function signUpWithEmail(
  email: string,
  password: string,
  fullName?: string,
): Promise<ServiceResult<AuthSessionData>> {
  const { data, error } = await supabase.auth.signUp({
    email: email.trim(),
    password,
    options: fullName
      ? {
          data: {
            full_name: fullName.trim(),
          },
        }
      : undefined,
  })

  if (error) {
    return { data: null, error: error.message }
  }

  return {
    data: {
      session: data.session,
      user: data.user,
    },
    error: null,
  }
}

/** Sign out the currently authenticated user. */
export async function signOutUser(): Promise<ServiceResult<boolean>> {
  const { error } = await supabase.auth.signOut()
  if (error) {
    return { data: false, error: error.message }
  }
  return { data: true, error: null }
}

/** Subscribe to Supabase auth state changes. */
export function subscribeToAuthChanges(
  callback: (event: AuthChangeEvent, session: Session | null) => void,
): () => void {
  const {
    data: { subscription },
  } = supabase.auth.onAuthStateChange(callback)

  return () => {
    subscription.unsubscribe()
  }
}
