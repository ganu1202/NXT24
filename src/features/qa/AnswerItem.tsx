// Purpose: one answer with votes; the question's author can accept it (which awards the answerer once).
import { CheckmarkFilled } from '@carbon/icons-react'
import { cn } from 'cn'
import { Button } from '@/components/ui/button'
import { formatTime } from '@/lib/formatTime'
import { VoteButtons } from './VoteButtons'

type AnswerItemProps = {
  body: string
  authorName: string
  createdAt: string
  viewerTimeZone: string
  score: number
  myVote: number
  isOwn: boolean
  accepted: boolean
  canAccept: boolean
  pending: boolean
  onVote: (value: 1 | -1 | 0) => void
  onAccept: () => void
}

export function AnswerItem(p: AnswerItemProps) {
  return (
    <article className={cn('flex gap-4 rounded-xl bg-surface p-4 ring-1 ring-border', p.accepted && 'ring-2 ring-success')}>
      <VoteButtons score={p.score} myVote={p.myVote} disabled={p.isOwn || p.pending} disabledReason="You cannot vote on your own answer" label={`answer by ${p.authorName}`} onVote={p.onVote} />
      <div className="flex min-w-0 flex-1 flex-col gap-3">
        {p.accepted && (
          <p className="flex items-center gap-1 text-sm font-medium text-success">
            <CheckmarkFilled aria-hidden="true" /> Accepted answer
          </p>
        )}
        <p className="whitespace-pre-line">{p.body}</p>
        <div className="flex flex-wrap items-center justify-between gap-2 text-sm text-muted-foreground">
          <span>
            {p.authorName} · <time dateTime={p.createdAt}>{formatTime(p.createdAt, p.viewerTimeZone)}</time>
          </span>
          {p.canAccept && !p.accepted && (
            <Button size="sm" variant="outline" disabled={p.pending} onClick={p.onAccept}>Accept this answer</Button>
          )}
        </div>
      </div>
    </article>
  )
}
