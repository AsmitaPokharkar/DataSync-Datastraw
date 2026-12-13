import { useState } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import {
  AlertTriangle,
  CalendarRange,
  LogOut,
  Menu,
} from 'lucide-react'
import { useAuth } from '../../hooks/useAuth'
import { Button } from '../ui/Button'
import { findActiveNavItem } from './navigation'

interface HeaderProps {
  onOpenMobileMenu: () => void
}

const CURRENT_MONTH_LABEL = new Intl.DateTimeFormat('en-US', {
  month: 'short',
  year: 'numeric',
}).format(new Date())

function getUserInitials(email?: string): string {
  if (!email) return 'DS'
  const local = email.split('@')[0] ?? ''
  const parts = local.split(/[._-]/).filter(Boolean)
  if (parts.length >= 2) {
    return `${parts[0][0]}${parts[1][0]}`.toUpperCase()
  }
  return local.slice(0, 2).toUpperCase() || 'DS'
}

export function Header({ onOpenMobileMenu }: HeaderProps) {
  const { pathname } = useLocation()
  const navigate = useNavigate()
  const { user, signOut } = useAuth()
  const [signingOut, setSigningOut] = useState(false)
  const activeItem = findActiveNavItem(pathname)

  const displayName =
    (typeof user?.user_metadata?.full_name === 'string' &&
      user.user_metadata.full_name) ||
    user?.email ||
    'Authenticated User'

  async function handleSignOut() {
    setSigningOut(true)
    await signOut()
    setSigningOut(false)
    navigate('/login', { replace: true })
  }

  return (
    <header className="sticky top-0 z-30 flex h-16 shrink-0 items-center justify-between gap-4 border-b border-slate-200 bg-white/95 px-4 backdrop-blur-xs sm:px-6">
      <div className="flex min-w-0 items-center gap-3">
        <button
          type="button"
          onClick={onOpenMobileMenu}
          aria-label="Open navigation menu"
          className="cursor-pointer rounded-lg border border-slate-200 p-2 text-slate-600 hover:bg-slate-100 hover:text-slate-900 lg:hidden"
        >
          <Menu className="h-4 w-4" aria-hidden="true" />
        </button>
        <div className="min-w-0">
          <div className="flex items-center gap-2 text-xs text-slate-500">
            <span className="font-medium text-slate-700">DataSync</span>
            <span aria-hidden="true">/</span>
            <span className="truncate">{activeItem.label}</span>
          </div>
          <p className="hidden truncate text-xs text-slate-400 sm:block">
            {activeItem.subtitle}
          </p>
        </div>
      </div>

      <div className="flex items-center gap-2.5 sm:gap-3">
        <div className="hidden items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 sm:flex">
          <CalendarRange
            className="h-3.5 w-3.5 text-indigo-600"
            aria-hidden="true"
          />
          <span>{CURRENT_MONTH_LABEL}</span>
        </div>

        <Link
          to="/conflicts"
          className="inline-flex items-center gap-1.5 rounded-lg border border-amber-200 bg-amber-50 px-2.5 py-1.5 text-xs font-medium text-amber-800 transition-colors hover:bg-amber-100"
        >
          <AlertTriangle className="h-3.5 w-3.5" aria-hidden="true" />
          <span className="hidden sm:inline">Conflict Monitor</span>
          <span className="sm:hidden">Conflicts</span>
        </Link>

        <div className="flex items-center gap-2.5 border-l border-slate-200 pl-2.5 sm:pl-3">
          <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-slate-900 text-xs font-semibold text-white">
            {getUserInitials(user?.email)}
          </div>
          <div className="hidden max-w-40 text-left md:block">
            <p className="truncate text-xs font-medium text-slate-800">
              {displayName}
            </p>
            <p className="truncate text-[11px] text-slate-400">
              {user?.email ?? 'Signed in'}
            </p>
          </div>
          <Button
            variant="ghost"
            size="sm"
            leftIcon={LogOut}
            isLoading={signingOut}
            onClick={() => void handleSignOut()}
            aria-label="Sign out"
          >
            <span className="hidden sm:inline">Sign Out</span>
          </Button>
        </div>
      </div>
    </header>
  )
}
