
import { LoaderCircle } from 'lucide-react'

export default function LoadingState({
  message = 'Loading intelligence data...',
}) {
  return (
    <div className="flex min-h-64 flex-col items-center justify-center gap-4 rounded-xl border border-border bg-surface">
      <LoaderCircle
        size={32}
        className="animate-spin text-primary"
      />

      <p className="text-sm text-muted">
        {message}
      </p>
    </div>
  )
}
