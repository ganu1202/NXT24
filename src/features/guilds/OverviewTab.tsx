// Purpose: public Guild details anyone can see before joining: purpose, leaders, chapters, upcoming activities.
import type { Guild, GuildEvent } from '@/api/types'
import { formatTime } from '@/lib/formatTime'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { ErrorState } from '@/components/shared/ErrorState'
import { LoadingState } from '@/components/shared/LoadingState'

type OverviewTabProps = {
  guild: Guild
  leaders: { role: string; name?: string }[]
  events: GuildEvent[]
  eventsLoading: boolean
  eventsError: unknown
  viewerTimeZone: string
}

export function OverviewTab({ guild, leaders, events, eventsLoading, eventsError, viewerTimeZone }: OverviewTabProps) {
  return (
    <div className="grid gap-4 lg:grid-cols-3">
      <Card className="lg:col-span-2">
        <CardHeader><CardTitle>Purpose</CardTitle></CardHeader>
        <CardContent>
          <p>{guild.purpose}</p>
          <p className="text-muted-foreground">Chapters: {guild.chapters.join(', ')}</p>
        </CardContent>
      </Card>
      <Card>
        <CardHeader><CardTitle>Leaders</CardTitle></CardHeader>
        <CardContent>
          <dl className="grid grid-cols-[auto_1fr] gap-x-3 gap-y-1">
            {leaders.map((l) => (
              <div key={l.role} className="contents">
                <dt className="text-muted-foreground">{l.role}</dt>
                <dd>{l.name ?? 'To be appointed'}</dd>
              </div>
            ))}
          </dl>
        </CardContent>
      </Card>
      <section aria-labelledby="public-activities" className="flex flex-col gap-3 lg:col-span-3">
        <h2 id="public-activities" className="text-lg font-semibold">Upcoming public activities</h2>
        {eventsLoading ? (
          <LoadingState label="Loading activities" rows={1} />
        ) : eventsError ? (
          <ErrorState message="Activities could not load." />
        ) : events.length === 0 ? (
          <p className="text-muted-foreground">No activities scheduled yet. Members can publish low-risk activities any time.</p>
        ) : (
          <ul className="flex flex-col divide-y divide-border rounded-xl bg-surface ring-1 ring-border">
            {events.map((e) => (
              <li key={e.id} className="flex flex-col gap-1 p-4 sm:flex-row sm:justify-between">
                <span className="font-medium">{e.title}</span>
                <time dateTime={e.startsAt} className="text-sm text-muted-foreground">{formatTime(e.startsAt, viewerTimeZone)}</time>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  )
}
