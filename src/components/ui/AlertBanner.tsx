import { AlertCircle, CheckCircle2, Info } from 'lucide-react'
import { Button } from './Button'
import { cn } from '../../utils/cn'

export type AlertTone = 'success' | 'error' | 'info'

interface AlertBannerProps {
  tone: AlertTone
  message: string
  onDismiss?: () => void
  onRetry?: () => void
  className?: string
}

const TONE_CLASSES: Record<AlertTone, string> = {
  success: 'border-emerald-200 bg-emerald-50 text-emerald-900',
  error: 'border-rose-200 bg-rose-50 text-rose-800',
  info: 'border-sky-200 bg-sky-50 text-sky-900',
}

export function AlertBanner({
  tone,
  message,
  onDismiss,
  onRetry,
  className,
}: AlertBannerProps) {
  const Icon =
    tone === 'success'
      ? CheckCircle2
      : tone === 'error'
        ? AlertCircle
        : Info

  return (
    <div
      role={tone === 'error' ? 'alert' : 'status'}
      className={cn(
        'flex flex-wrap items-center justify-between gap-3 rounded-lg border px-4 py-3 text-xs',
        TONE_CLASSES[tone],
        className,
      )}
    >
      <span className="flex items-center gap-2">
        <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
        <span>{message}</span>
      </span>
      <div className="flex items-center gap-2">
        {onRetry && (
          <Button variant="outline" size="sm" onClick={onRetry}>
            Retry
          </Button>
        )}
        {onDismiss && (
          <button
            type="button"
            onClick={onDismiss}
            className="cursor-pointer font-medium underline-offset-2 hover:underline"
          >
            Dismiss
          </button>
        )}
      </div>
    </div>
  )
}
