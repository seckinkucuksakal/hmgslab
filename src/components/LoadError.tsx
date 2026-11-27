type LoadErrorProps = {
  message?: string
  onRetry?: () => void
  className?: string
}

/** Shown when data could not be loaded, so a failure never looks like an empty list. */
export function LoadError({
  message = 'Veriler yüklenemedi. Bağlantınızı kontrol edip tekrar deneyin.',
  onRetry,
  className = '',
}: LoadErrorProps) {
  return (
    <div
      role="alert"
      className={`flex flex-wrap items-center gap-3 rounded-md bg-red-50 px-3 py-2 text-sm text-red-700 ${className}`}
    >
      <span>{message}</span>
      {onRetry && (
        <button type="button" onClick={onRetry} className="font-medium underline">
          Yeniden dene
        </button>
      )}
    </div>
  )
}
