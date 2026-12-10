// Purpose: the one loading look (skeleton rows) so every list and page waits the same way.
type LoadingStateProps = {
  label?: string
  rows?: number
}

export function LoadingState({ label = 'Loading', rows = 3 }: LoadingStateProps) {
  return (
    <div role="status" aria-busy="true" className="flex flex-col gap-3">
      <span className="sr-only">{label}…</span>
      {Array.from({ length: rows }, (_, i) => (
        // animate-pulse changes opacity only, which is cheap and reduced-motion safe enough to keep.
        <div key={i} aria-hidden="true" className="h-20 rounded-xl bg-surface motion-safe:animate-pulse" />
      ))}
    </div>
  )
}
