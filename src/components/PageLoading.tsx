type PageLoadingProps = {
  /** Fill the whole screen (route guards, first paint) or just the content area. */
  fullScreen?: boolean
  label?: string
}

/** One consistent loading indicator; it appears only after a short delay so fast loads do not flash. */
export function PageLoading({ fullScreen = false, label = 'Yükleniyor…' }: PageLoadingProps) {
  return (
    <div
      role="status"
      aria-live="polite"
      className={`flex items-center justify-center gap-2 text-sm text-gray-500 opacity-0 [animation:page-loading-in_0.2s_ease-out_0.3s_forwards] ${
        fullScreen ? 'min-h-screen' : 'py-16'
      }`}
    >
      <span
        aria-hidden
        className="h-4 w-4 animate-spin rounded-full border-2 border-gray-300 border-t-blue-600 dark:border-slate-700 dark:border-t-blue-400"
      />
      {label}
    </div>
  )
}
