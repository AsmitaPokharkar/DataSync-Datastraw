import type { ReactNode } from 'react'
import { StatusBadge } from '../ui/StatusBadge'

interface PageHeaderProps {
  title: string
  description: string
  badgeLabel?: string
  actions?: ReactNode
}

export function PageHeader({
  title,
  description,
  badgeLabel = 'Visual Preview',
  actions,
}: PageHeaderProps) {
  return (
    <div className="flex flex-col gap-4 border-b border-slate-200 pb-5 sm:flex-row sm:items-center sm:justify-between">
      <div>
        <div className="flex flex-wrap items-center gap-2.5">
          <h1 className="text-xl font-semibold tracking-tight text-slate-900">
            {title}
          </h1>
          {badgeLabel && <StatusBadge label={badgeLabel} tone="info" />}
        </div>
        <p className="mt-1 text-sm text-slate-500">{description}</p>
      </div>
      {actions && (
        <div className="flex flex-wrap items-center gap-2.5">{actions}</div>
      )}
    </div>
  )
}
