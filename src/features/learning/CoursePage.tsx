'use client'
// Purpose: Learning tab: course list, then a course's modules with progress, then the open module and its quiz.
import Link from 'next/link'
import { useParams } from 'next/navigation'
import { CheckmarkFilled, CircleDash } from '@carbon/icons-react'
import { routes } from '@/routes'
import { EmptyState } from '@/components/shared/EmptyState'
import { ErrorState } from '@/components/shared/ErrorState'
import { LoadingState } from '@/components/shared/LoadingState'
import { MembersOnly } from '@/features/guilds/MembersOnly'
import { ModulePlayer } from './ModulePlayer'
import { ProgressBar } from './ProgressBar'
import { QuizCard } from './QuizCard'
import { useLearning } from './useLearning'

export function CoursePage() {
  const { guildId, courseId, moduleId } = useParams<{ guildId: string; courseId?: string; moduleId?: string }>()
  const l = useLearning(guildId)
  const g = routes.guild(guildId)
  const course = l.courses.find((c) => c.id === courseId)
  const current = course?.modules.find((m) => m.id === moduleId)

  const body = l.isLoading ? <LoadingState label="Loading courses" />
    : l.error ? <ErrorState message="Courses could not load." onRetry={l.retry} />
    : !courseId ? (
      l.courses.length === 0 ? <EmptyState title="No courses yet" message="This Guild has not published a course yet. Check the Community tab for shared resources." />
      : <ul className="grid gap-4 sm:grid-cols-2">
          {l.courses.map((c) => (
            <li key={c.id}>
              <Link href={g.course(c.id)} className="flex h-full flex-col gap-3 rounded-xl bg-surface p-5 ring-1 ring-border hover:bg-elevated">
                <span className="text-lg font-semibold">{c.title}</span>
                <span className="text-muted-foreground">{c.summary}</span>
                <ProgressBar label="Modules completed" value={c.modules.filter((m) => l.completed.has(m.id)).length} max={c.modules.length} />
              </Link>
            </li>
          ))}
        </ul>
    ) : !course ? <EmptyState title="Course not found" message="It may have been removed." action={{ label: 'All courses', href: g.tab('learning') }} />
    : (
      <div className="grid gap-6 lg:grid-cols-[18rem_1fr]">
        <nav aria-label="Modules" className="flex flex-col gap-3">
          <h2 className="text-lg font-semibold">{course.title}</h2>
          <ProgressBar label="Modules completed" value={course.modules.filter((m) => l.completed.has(m.id)).length} max={course.modules.length} />
          <ol className="flex flex-col gap-1">
            {course.modules.map((m) => (
              <li key={m.id}>
                <Link href={g.module(course.id, m.id)} aria-current={m.id === moduleId ? 'page' : undefined}
                  className="flex min-h-11 items-center gap-2 rounded-md px-2 hover:bg-elevated aria-[current=page]:bg-elevated">
                  {l.completed.has(m.id) ? <CheckmarkFilled className="shrink-0 text-success" aria-label="Completed" /> : <CircleDash className="shrink-0 text-muted-foreground" aria-label="Not completed" />}
                  {m.title}
                </Link>
              </li>
            ))}
          </ol>
        </nav>
        {current ? (
          <ModulePlayer key={current.id} module={current} completed={l.completed.has(current.id)}>
            <QuizCard
              questions={current.quiz}
              passScore={current.passScore}
              attemptCount={l.attemptsFor(current.id).length}
              pending={l.submitting}
              error={l.submitError?.message}
              result={l.resultFor(current.id)}
              onSubmit={(answers) => l.submit({ courseId: course.id, moduleId: current.id, answers })}
              onTryAgain={l.resetResult}
            />
          </ModulePlayer>
        ) : (
          <EmptyState title="Pick a module" message="Modules are self-paced; do them in any order, at any time." />
        )}
      </div>
    )

  return <MembersOnly guildId={guildId}>{body}</MembersOnly>
}
