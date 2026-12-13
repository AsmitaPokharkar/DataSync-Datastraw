import { Info } from 'lucide-react'

interface PreviewBannerProps {
  message?: string
}

export function PreviewBanner({
  message = 'Preview mode: Displaying realistic sample D2C operations data. Changes are local visual previews only and are not saved to Supabase.',
}: PreviewBannerProps) {
  return (
    <div className="flex items-start gap-2.5 rounded-lg border border-sky-200 bg-sky-50/70 px-3.5 py-2.5 text-xs text-sky-900">
      <Info className="mt-0.5 h-4 w-4 shrink-0 text-sky-600" aria-hidden="true" />
      <p>{message}</p>
    </div>
  )
}
