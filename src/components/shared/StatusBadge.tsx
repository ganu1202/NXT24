// Purpose: coloured status label used by requests, redemptions, plans and submissions.
// Always shows the word, so colour is never the only signal (WCAG 1.4.1).
import { cn } from 'cn'

export type BadgeTone = 'neutral' | 'info' | 'success' | 'danger' | 'primary'

// Known statuses get a default tone; anything else falls back to neutral.
const toneByStatus: Record<string, BadgeTone> = {
  PROPOSED: 'neutral',
  UNDER_REVIEW: 'info',
  APPROVED: 'success',
  REJECTED: 'danger',
  RESERVED: 'info',
  FULFILLED: 'success',
  RELEASED: 'danger',
  AWAIT_APPROVAL: 'info',
  EXECUTING: 'info',
  SUCCEEDED: 'success',
  PARTIAL: 'danger',
  FAILED: 'danger',
  EXPIRED: 'neutral',
  SUBMITTED: 'info',
  EVALUATED: 'success',
  SIMULATED: 'primary',
}

const toneClass: Record<BadgeTone, string> = {
  neutral: 'border-border text-muted-foreground',
  info: 'border-[var(--g-secondary)] text-[var(--g-secondary)]',
  success: 'border-success text-success',
  danger: 'border-danger text-danger',
  primary: 'border-primary text-primary',
}

type StatusBadgeProps = { status: string; tone?: BadgeTone }

export function StatusBadge({ status, tone }: StatusBadgeProps) {
  const label = status.replaceAll('_', ' ').toLowerCase()
  return (
    <span
      className={cn(
        'inline-flex items-center rounded-full border px-2 py-0.5 text-xs font-medium capitalize',
        toneClass[tone ?? toneByStatus[status] ?? 'neutral'],
      )}
    >
      {label}
    </span>
  )
}
