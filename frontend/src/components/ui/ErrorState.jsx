
import { AlertCircle, RefreshCw } from 'lucide-react'

export default function ErrorState({
  message,
  onRetry,
}) {
  return (
    <div className="flex min-h-64 flex-col items-center justify-center gap-3 rounded-xl border border-border bg-surface p-6 text-center">
      <AlertCircle
        size={32}
        className="text-danger"
      />

      <h3 className="font-semibold">
        Unable to load data
      </h3>

      <p className="text-sm text-muted">
        {message || 'Check the backend connection.'}
      </p>

      {onRetry && (
        <button
          onClick={onRetry}
          className="mt-2 flex items-center gap-2 rounded-lg bg-primary px-4 py-2 text-sm font-medium text-white"
        >
          <RefreshCw size={15} />
          Try Again
        </button>
      )}
    </div>
  )
}
