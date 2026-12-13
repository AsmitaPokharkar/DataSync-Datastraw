import type { ReactNode } from 'react'
import type { LucideIcon } from 'lucide-react'
import { StatusBadge } from '../ui/StatusBadge'

interface FeaturePlaceholderProps {
  title: string
  description: string
  icon: LucideIcon
  plannedCapabilities: readonly string[]
  children?: ReactNode
}

/** Reusable placeholder card for feature modules awaiting full implementation. */
export function FeaturePlaceholder({
  title,
  description,
  icon: Icon,
  plannedCapabilities,
  children,
}: FeaturePlaceholderProps) {
  return (
    <section className="space-y-6">
      <header className="flex flex-wrap items-start justify-between gap-4 rounded-xl border border-slate-200 bg-white p-6 shadow-xs">
        <div className="flex items-start gap-4">
          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg bg-indigo-50 text-indigo-600">
            <Icon className="h-5 w-5" aria-hidden="true" />
          </div>
          <div>
            <div className="flex items-center gap-2.5">
              <h1 className="text-xl font-semibold text-slate-900">{title}</h1>
              <StatusBadge label="Module Ready" tone="info" />
            </div>
            <p className="mt-1 text-sm text-slate-600">{description}</p>
          </div>
        </div>
      </header>

      <div className="rounded-xl border border-dashed border-slate-300 bg-white p-6">
        <h2 className="text-sm font-semibold tracking-wide text-slate-700 uppercase">
          Planned Scope
        </h2>
        <ul className="mt-3 grid gap-2 text-sm text-slate-600 sm:grid-cols-2">
          {plannedCapabilities.map((item) => (
            <li key={item} className="flex items-center gap-2">
              <span
                className="h-1.5 w-1.5 rounded-full bg-indigo-500"
                aria-hidden="true"
              />
              <span>{item}</span>
            </li>
          ))}
        </ul>
      </div>

      {children}
    </section>
  )
}
