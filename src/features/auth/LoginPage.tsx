import { useState, type FormEvent } from 'react'
import { Navigate, useLocation, useNavigate } from 'react-router-dom'
import { CalendarClock, Lock, LogIn, ShieldCheck, UserPlus } from 'lucide-react'
import { z } from 'zod'
import { Button } from '../../components/ui/Button'
import { Card, CardContent } from '../../components/ui/Card'
import { FormField, TextInput } from '../../components/ui/FormFields'
import { useAuth } from '../../hooks/useAuth'
import { useDocumentTitle } from '../../hooks/useDocumentTitle'
import { signInWithEmail, signUpWithEmail } from '../../services/authService'

const authSchema = z.object({
  email: z.email('Please enter a valid work email address.'),
  password: z
    .string()
    .min(6, 'Password must be at least 6 characters long.'),
  fullName: z.string().optional(),
})

type AuthMode = 'signin' | 'signup'

interface RedirectLocationState {
  from?: { pathname?: string }
}

export function LoginPage() {
  useDocumentTitle('Sign In')
  const { isAuthenticated, isLoading } = useAuth()
  const navigate = useNavigate()
  const location = useLocation()
  const redirectState = location.state as RedirectLocationState | null
  const redirectTarget = redirectState?.from?.pathname || '/'

  const [mode, setMode] = useState<AuthMode>('signin')
  const [fullName, setFullName] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [errorMessage, setErrorMessage] = useState<string | null>(null)
  const [infoMessage, setInfoMessage] = useState<string | null>(null)

  if (!isLoading && isAuthenticated) {
    return <Navigate to={redirectTarget} replace />
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setErrorMessage(null)
    setInfoMessage(null)

    const parsed = authSchema.safeParse({
      email,
      password,
      fullName: mode === 'signup' ? fullName : undefined,
    })

    if (!parsed.success) {
      const firstIssue = parsed.error.issues[0]
      setErrorMessage(firstIssue?.message ?? 'Invalid credentials input.')
      return
    }

    setSubmitting(true)
    try {
      if (mode === 'signin') {
        const result = await signInWithEmail(
          parsed.data.email,
          parsed.data.password,
        )
        if (result.error) {
          setErrorMessage(result.error)
          return
        }
        navigate(redirectTarget, { replace: true })
        return
      }

      const result = await signUpWithEmail(
        parsed.data.email,
        parsed.data.password,
        fullName,
      )
      if (result.error) {
        setErrorMessage(result.error)
        return
      }

      if (result.data?.session) {
        navigate(redirectTarget, { replace: true })
      } else {
        setInfoMessage(
          'Account created. If email confirmation is enabled in Supabase Auth, verify your inbox before signing in.',
        )
        setMode('signin')
      }
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <div className="flex min-h-screen flex-col justify-center bg-slate-50 px-4 py-12 sm:px-6 lg:px-8">
      <div className="mx-auto w-full max-w-md space-y-6">
        <div className="flex flex-col items-center text-center">
          <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-slate-900 text-white shadow-sm">
            <CalendarClock className="h-6 w-6" aria-hidden="true" />
          </div>
          <h1 className="mt-4 text-2xl font-semibold tracking-tight text-slate-900">
            DataSync
          </h1>
          <p className="mt-1 text-sm text-slate-500">
            Smart Roster Management for D2C Operations
          </p>
        </div>

        <Card className="shadow-sm">
          <CardContent className="space-y-5 p-6">
            <div className="flex rounded-lg bg-slate-100 p-1">
              <button
                type="button"
                onClick={() => {
                  setMode('signin')
                  setErrorMessage(null)
                  setInfoMessage(null)
                }}
                className={`flex-1 cursor-pointer rounded-md px-3 py-1.5 text-xs font-medium transition-colors ${
                  mode === 'signin'
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Sign In
              </button>
              <button
                type="button"
                onClick={() => {
                  setMode('signup')
                  setErrorMessage(null)
                  setInfoMessage(null)
                }}
                className={`flex-1 cursor-pointer rounded-md px-3 py-1.5 text-xs font-medium transition-colors ${
                  mode === 'signup'
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Create Account
              </button>
            </div>

            {errorMessage && (
              <div
                role="alert"
                className="rounded-lg border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs text-rose-800"
              >
                {errorMessage}
              </div>
            )}

            {infoMessage && (
              <div
                role="status"
                className="rounded-lg border border-emerald-200 bg-emerald-50 px-3.5 py-2.5 text-xs text-emerald-800"
              >
                {infoMessage}
              </div>
            )}

            <form className="space-y-4" onSubmit={(e) => void handleSubmit(e)}>
              {mode === 'signup' && (
                <FormField label="Full Name" htmlFor="auth-full-name">
                  <TextInput
                    id="auth-full-name"
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    placeholder="Operations Manager"
                    autoComplete="name"
                  />
                </FormField>
              )}

              <FormField label="Work Email" htmlFor="auth-email" required>
                <TextInput
                  id="auth-email"
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="ops@company.com"
                  autoComplete="email"
                  required
                />
              </FormField>

              <FormField
                label="Password"
                htmlFor="auth-password"
                hint="Minimum 6 characters"
                required
              >
                <TextInput
                  id="auth-password"
                  type="password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••"
                  autoComplete={
                    mode === 'signin' ? 'current-password' : 'new-password'
                  }
                  required
                />
              </FormField>

              <Button
                type="submit"
                variant="primary"
                className="w-full"
                isLoading={submitting}
                leftIcon={mode === 'signin' ? LogIn : UserPlus}
              >
                {mode === 'signin'
                  ? 'Sign In to DataSync'
                  : 'Create Operations Account'}
              </Button>
            </form>

            <div className="flex items-center gap-2 border-t border-slate-100 pt-4 text-xs text-slate-500">
              <ShieldCheck
                className="h-4 w-4 shrink-0 text-emerald-600"
                aria-hidden="true"
              />
              <span>
                Protected by Supabase Authentication &amp; Row Level Security.
              </span>
            </div>
          </CardContent>
        </Card>

        <p className="flex items-center justify-center gap-1.5 text-center text-xs text-slate-400">
          <Lock className="h-3.5 w-3.5" aria-hidden="true" />
          <span>Authenticated workspace routes require an active session.</span>
        </p>
      </div>
    </div>
  )
}
