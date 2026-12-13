import { BarChart3 } from 'lucide-react'

interface ChartPlaceholderProps {
  title: string
  subtitle?: string
}

/** Placeholder frame for Recharts-powered operational and coverage charts. */
export function ChartPlaceholder({ title, subtitle }: ChartPlaceholderProps) {
  return (
    <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs">
      <div className="mb-4 flex items-center justify-between">
        <div>
          <h3 className="text-sm font-semibold text-slate-900">{title}</h3>
          {subtitle && <p className="text-xs text-slate-500">{subtitle}</p>}
        </div>
        <BarChart3 className="h-4 w-4 text-slate-400" aria-hidden="true" />
      </div>
      <div className="flex h-40 items-center justify-center rounded-lg border border-dashed border-slate-200 bg-slate-50 text-xs text-slate-500">
        Chart visualization will render here once data services are connected
      </div>
    </div>
  )
}
