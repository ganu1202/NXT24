'use client'
// Purpose: one question with its answers (accepted first), voting, acceptance, and an answer form.
import { useState } from 'react'
import Link from 'next/link'
import { useParams } from 'next/navigation'
import { ArrowLeft } from '@carbon/icons-react'
import { answerInputSchema } from '@/api/schemas'
import { routes } from '@/routes'
import { formatTime } from '@/lib/formatTime'
import { Button } from '@/components/ui/button'
import { Textarea } from '@/components/ui/input'
import { ErrorState } from '@/components/shared/ErrorState'
import { LoadingState } from '@/components/shared/LoadingState'
import { MembersOnly } from '@/features/guilds/MembersOnly'
import { useProfile } from '@/features/home/useHome'
import { AnswerItem } from './AnswerItem'
import { VoteButtons } from './VoteButtons'
import { useQuestionDetail } from './useQuestions'

export function QuestionDetailPage() {
  const { guildId, questionId } = useParams<{ guildId: string; questionId: string }>()
  const { employeeId, detail, answer, vote, accept } = useQuestionDetail(guildId, questionId)
  const tz = useProfile(employeeId).data?.timeZone ?? 'UTC'
  const [draft, setDraft] = useState('')
  const [draftError, setDraftError] = useState<string>()
  const d = detail.data
  const busy = vote.isPending || accept.isPending
  const actionError = vote.error?.message ?? accept.error?.message ?? answer.error?.message

  return (
    <MembersOnly guildId={guildId}>
      <Link href={routes.guild(guildId).tab('community')} className="mb-4 inline-flex min-h-11 items-center gap-1 text-sm text-muted-foreground hover:text-foreground">
        <ArrowLeft aria-hidden="true" /> All questions
      </Link>
      {detail.isLoading ? <LoadingState label="Loading question" /> : detail.error || !d ? (
        <ErrorState message={detail.error?.message ?? 'Question not found.'} onRetry={() => void detail.refetch()} />
      ) : (
        <div className="flex flex-col gap-6">
          <article className="flex gap-4">
            <VoteButtons score={d.score} myVote={d.myVote} disabled={d.question.authorId === employeeId || busy} disabledReason="You cannot vote on your own question"
              label="this question" onVote={(value) => vote.mutate({ targetId: d.question.id, value })} />
            <div className="flex min-w-0 flex-col gap-2">
              <h2 className="text-xl font-semibold">{d.question.title}</h2>
              <p className="whitespace-pre-line">{d.question.body}</p>
              <p className="text-sm text-muted-foreground">Asked by {d.authorName} · <time dateTime={d.question.createdAt}>{formatTime(d.question.createdAt, tz)}</time></p>
            </div>
          </article>
          {actionError && <p role="alert" className="text-sm text-destructive">{actionError}</p>}
          <section aria-labelledby="answers-heading" className="flex flex-col gap-3">
            <h3 id="answers-heading" className="font-semibold">{d.answers.length} {d.answers.length === 1 ? 'answer' : 'answers'}</h3>
            {d.answers.map((a) => (
              <AnswerItem key={a.answer.id} body={a.answer.body} authorName={a.authorName} createdAt={a.answer.createdAt} viewerTimeZone={tz}
                score={a.score} myVote={a.myVote} isOwn={a.answer.authorId === employeeId} accepted={a.answer.id === d.question.acceptedAnswerId}
                canAccept={d.question.authorId === employeeId && a.answer.authorId !== employeeId} pending={busy}
                onVote={(value) => vote.mutate({ targetId: a.answer.id, value })} onAccept={() => accept.mutate(a.answer.id)} />
            ))}
          </section>
          <form noValidate className="flex flex-col gap-3" onSubmit={(e) => {
            e.preventDefault()
            const parsed = answerInputSchema.safeParse({ body: draft })
            if (!parsed.success) return setDraftError(parsed.error.issues[0].message)
            setDraftError(undefined)
            answer.mutate(parsed.data, { onSuccess: () => setDraft('') })
          }}>
            <Textarea label="Your answer" value={draft} error={draftError} onChange={(e) => setDraft(e.target.value)} />
            <Button type="submit" className="self-start" disabled={answer.isPending}>{answer.isPending ? 'Posting…' : 'Post answer'}</Button>
          </form>
        </div>
      )}
    </MembersOnly>
  )
}
