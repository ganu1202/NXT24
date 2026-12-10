'use client'
// Purpose: Community tab: ask form, questions, and the privacy-aware member list (members only).
import { useParams } from 'next/navigation'
import { routes } from '@/routes'
import { EmptyState } from '@/components/shared/EmptyState'
import { ErrorState } from '@/components/shared/ErrorState'
import { LoadingState } from '@/components/shared/LoadingState'
import { MembersOnly } from '@/features/guilds/MembersOnly'
import { MemberList } from '@/features/community/MemberList'
import { AskQuestionForm } from './AskQuestionForm'
import { QuestionCard } from './QuestionCard'
import { useMembers, useQuestionList } from './useQuestions'

export function QuestionListPage() {
  const { guildId } = useParams<{ guildId: string }>()
  const g = routes.guild(guildId)
  const { list, ask, similarTo } = useQuestionList(guildId)
  const members = useMembers(guildId)

  return (
    <MembersOnly guildId={guildId}>
      <div className="flex flex-col gap-8">
        <section aria-labelledby="qa-heading" className="flex flex-col gap-4">
          <h2 id="qa-heading" className="text-lg font-semibold">Questions &amp; answers</h2>
          <AskQuestionForm
            similarTo={(title) => similarTo(title).map((s) => ({ href: g.question(s.question.id), title: s.question.title }))}
            pending={ask.isPending}
            error={ask.error?.message}
            onSubmit={(input, done) => ask.mutate(input, { onSuccess: done })}
          />
          {list.isLoading ? (
            <LoadingState label="Loading questions" />
          ) : list.error ? (
            <ErrorState message="Questions could not load." onRetry={() => void list.refetch()} />
          ) : list.data?.length === 0 ? (
            <EmptyState title="No questions yet" message="Be the first to ask. Answers that get accepted earn points in this Guild." />
          ) : (
            <ul className="flex flex-col gap-3">
              {list.data?.map((s) => (
                <li key={s.question.id}>
                  <QuestionCard href={g.question(s.question.id)} title={s.question.title} tags={s.question.tags} authorName={s.authorName}
                    score={s.score} answerCount={s.answerCount} accepted={Boolean(s.question.acceptedAnswerId)} />
                </li>
              ))}
            </ul>
          )}
        </section>
        <MemberList members={members.data ?? []} isLoading={members.isLoading} error={members.error} onRetry={() => void members.refetch()} />
      </div>
    </MembersOnly>
  )
}
