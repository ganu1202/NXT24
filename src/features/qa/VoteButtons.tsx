// Purpose: up/down vote on a question or answer. Pressing your current vote again removes it;
// buttons are disabled on your own posts (no self-votes).
import { CaretDown, CaretUp } from '@carbon/icons-react'
import { Button } from '@/components/ui/button'

type VoteButtonsProps = {
  score: number
  myVote: number
  disabled: boolean
  disabledReason?: string
  label: string
  onVote: (value: 1 | -1 | 0) => void
}

export function VoteButtons({ score, myVote, disabled, disabledReason, label, onVote }: VoteButtonsProps) {
  return (
    <div role="group" aria-label={`Votes for ${label}`} className="flex flex-col items-center gap-0.5" title={disabled ? disabledReason : undefined}>
      <Button variant="ghost" size="icon-sm" aria-label="Upvote" aria-pressed={myVote === 1} disabled={disabled}
        className="aria-pressed:text-primary" onClick={() => onVote(myVote === 1 ? 0 : 1)}>
        <CaretUp size={20} aria-hidden="true" />
      </Button>
      <span className="text-sm font-semibold tabular-nums" aria-label={`Score ${score}`}>{score}</span>
      <Button variant="ghost" size="icon-sm" aria-label="Downvote" aria-pressed={myVote === -1} disabled={disabled}
        className="aria-pressed:text-primary" onClick={() => onVote(myVote === -1 ? 0 : -1)}>
        <CaretDown size={20} aria-hidden="true" />
      </Button>
    </div>
  )
}
