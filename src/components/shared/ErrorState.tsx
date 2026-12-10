// Purpose: the one failure look, with a retry so a flaky mock call never strands the user.
import { WarningAlt } from '@carbon/icons-react'
import { Button } from '@/components/ui/button'

type ErrorStateProps = {
  message?: string
  onRetry?: () => void
}

export function ErrorState({ message = 'Something went wrong.', onRetry }: ErrorStateProps) {
  return (
    <div role="alert" className="flex flex-col items-start gap-3 rounded-xl border border-destructive bg-surface p-5">
      <div className="flex items-center gap-2 text-destructive">
        <WarningAlt size={20} aria-hidden="true" />
        <p className="font-medium">{message}</p>
      </div>
      {onRetry && (
        <Button variant="outline" onClick={onRetry}>
          Try again
        </Button>
      )}
    </div>
  )
}
