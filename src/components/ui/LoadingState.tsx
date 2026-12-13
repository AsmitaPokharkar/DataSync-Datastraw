import { Loader2 } from 'lucide-react'
import { cn } from '../../utils/cn'

interface LoadingStateProps {
  label?: string
  className?: string
}

export function LoadingState({
  label = 'Loading workspace preview...',
  className,
}: LoadingStateProps) {
  return (
    <div
      role="status"
      aria-live="polite"
      className={cn(
        'flex flex-col items-center justify-center gap-2.5 rounded-xl border border-slate-200 bg-white px-6 py-12 text-center',
        className,
      )}
    >
      <Loader2
        className="h-6 w-6 animate-spin text-indigo-600"
        aria-hidden="true"
      />
      <p className="text-xs font-medium text-slate-600">{label}</p>
    </div>
  )
}

interface TableSkeletonProps {
  rows?: number
  columns?: number
}

export function TableSkeleton({ rows = 5, columns = 5 }: TableSkeletonProps) {
  return (
    <div
      role="status"
      aria-label="Loading table rows"
      className="divide-y divide-slate-100 rounded-xl border border-slate-200 bg-white"
    >
      <div className="grid grid-cols-5 gap-4 bg-slate-50 px-4 py-3">
        {Array.from({ length: columns }).map((_, index) => (
          <div
            key={`head-${index}`}
            className="h-3 animate-pulse rounded bg-slate-200"
          />
        ))}
      </div>
      {Array.from({ length: rows }).map((_, rowIndex) => (
        <div key={`row-${rowIndex}`} className="grid grid-cols-5 gap-4 px-4 py-3.5">
          {Array.from({ length: columns }).map((_, colIndex) => (
            <div
              key={`cell-${rowIndex}-${colIndex}`}
              className="h-3.5 animate-pulse rounded bg-slate-100"
            />
          ))}
        </div>
      ))}
    </div>
  )
}
