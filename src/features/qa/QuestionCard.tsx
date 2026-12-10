// Purpose: one question in the list: title, tags, author, score, answer count and whether one is accepted.
import Link from 'next/link'
import { StatusBadge } from '@/components/shared/StatusBadge'

type QuestionCardProps = {
  href: string
  title: string
  tags: string[]
  authorName: string
  score: number
  answerCount: number
  accepted: boolean
}

export function QuestionCard({ href, title, tags, authorName, score, answerCount, accepted }: QuestionCardProps) {
  return (
    <article className="relative flex gap-4 rounded-xl bg-surface p-4 ring-1 ring-border focus-within:ring-ring hover:bg-elevated">
      <dl className="flex w-16 shrink-0 flex-col items-center gap-1 text-center text-xs text-muted-foreground">
        <div><dt className="sr-only">Score</dt><dd className="text-base font-semibold text-foreground">{score}</dd>votes</div>
        <div><dt className="sr-only">Answers</dt><dd className="text-base font-semibold text-foreground">{answerCount}</dd>answers</div>
      </dl>
      <div className="flex min-w-0 flex-col gap-2">
        <h3 className="font-medium">
          <Link href={href} className="after:absolute after:inset-0 focus-visible:outline-none">{title}</Link>
        </h3>
        <div className="flex flex-wrap items-center gap-2 text-xs">
          {accepted && <StatusBadge status="ACCEPTED" tone="success" />}
          {tags.map((tag) => <span key={tag} className="rounded-full bg-elevated px-2 py-0.5 text-muted-foreground">#{tag}</span>)}
          <span className="text-muted-foreground">asked by {authorName}</span>
        </div>
      </div>
    </article>
  )
}
