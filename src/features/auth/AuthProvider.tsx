import { useCallback, useEffect, useMemo, useState } from 'react'
import type { ReactNode } from 'react'
import type { Session } from '@supabase/auth-js'
import {
  getCurrentSession,
  signOutUser,
  subscribeToAuthChanges,
} from '../../services/authService'
import { AuthContext, type AuthContextValue } from './authContext'

interface AuthProviderProps {
  children: ReactNode
}

export function AuthProvider({ children }: AuthProviderProps) {
  const [session, setSession] = useState<Session | null>(null)
  const [isLoading, setIsLoading] = useState(true)

  useEffect(() => {
    let active = true

    async function loadInitialSession() {
      const result = await getCurrentSession()
      if (!active) return
      setSession(result.data?.session ?? null)
      setIsLoading(false)
    }

    void loadInitialSession()

    const unsubscribe = subscribeToAuthChanges((_event, nextSession) => {
      if (!active) return
      setSession(nextSession)
      setIsLoading(false)
    })

    return () => {
      active = false
      unsubscribe()
    }
  }, [])

  const signOut = useCallback(async (): Promise<string | null> => {
    const result = await signOutUser()
    if (result.error) {
      return result.error
    }
    setSession(null)
    return null
  }, [])

  const value = useMemo<AuthContextValue>(
    () => ({
      user: session?.user ?? null,
      session,
      isLoading,
      isAuthenticated: Boolean(session?.user),
      signOut,
    }),
    [session, isLoading, signOut],
  )

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}
