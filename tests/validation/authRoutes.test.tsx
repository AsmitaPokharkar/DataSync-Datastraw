// @vitest-environment jsdom
import '@testing-library/jest-dom/vitest'
import { render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { describe, expect, it } from 'vitest'
import { AuthContext, type AuthContextValue } from '../../src/features/auth/authContext'
import { AppRoutes } from '../../src/routes/AppRoutes'

function renderWithAuth(authValue: AuthContextValue, initialPath: string) {
  return render(
    <AuthContext.Provider value={authValue}>
      <MemoryRouter initialEntries={[initialPath]}>
        <AppRoutes />
      </MemoryRouter>
    </AuthContext.Provider>,
  )
}

describe('Supabase authentication route protection', () => {
  it('redirects unauthenticated users from protected routes to /login', () => {
    renderWithAuth(
      {
        user: null,
        session: null,
        isLoading: false,
        isAuthenticated: false,
        signOut: async () => null,
      },
      '/employees',
    )

    expect(
      screen.getByRole('button', { name: /sign in to datasync/i }),
    ).toBeInTheDocument()
  })

  it('renders protected workspace routes when authenticated', () => {
    renderWithAuth(
      {
        user: {
          id: 'user-1',
          email: 'ops@datasync.internal',
          app_metadata: {},
          user_metadata: { full_name: 'Ops Lead' },
          aud: 'authenticated',
          created_at: '2026-12-01T00:00:00.000Z',
        },
        session: null,
        isLoading: false,
        isAuthenticated: true,
        signOut: async () => null,
      },
      '/brands',
    )

    expect(
      screen.getByRole('heading', { name: /d2c brands/i }),
    ).toBeInTheDocument()
    expect(
      screen.getByRole('button', { name: /sign out/i }),
    ).toBeInTheDocument()
  })
})
