// Purpose: accessible progress bar ("2 of 3 modules"). The fill animates with transform only.
type ProgressBarProps = { value: number; max: number; label: string }

export function ProgressBar({ value, max, label }: ProgressBarProps) {
  const ratio = max > 0 ? Math.min(value / max, 1) : 0
  return (
    <div className="flex flex-col gap-1">
      <div className="flex justify-between text-sm">
        <span>{label}</span>
        <span className="text-muted-foreground">{value} of {max}</span>
      </div>
      <div
        role="progressbar"
        aria-label={label}
        aria-valuemin={0}
        aria-valuemax={max}
        aria-valuenow={value}
        aria-valuetext={`${value} of ${max}`}
        className="h-2 overflow-hidden rounded-full bg-elevated ring-1 ring-border"
      >
        <div
          className="h-full origin-left rounded-full bg-success motion-safe:transition-transform motion-safe:duration-500"
          style={{ transform: `scaleX(${ratio})` }}
        />
      </div>
    </div>
  )
}
