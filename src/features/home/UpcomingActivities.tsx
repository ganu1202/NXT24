// Purpose: the next events across my Guilds, each time shown in my own time zone with its label.
import Link from 'next/link'
import type { GuildEvent } from '@/api/types'
import { routes } from '@/routes'
import { formatTime } from '@/lib/formatTime'
import { EmptyState } from '@/components/shared/EmptyState'
import { ErrorState } from '@/components/shared/ErrorState'
import { LoadingState } from '@/components/shared/LoadingState'

type UpcomingActivitiesProps = {
  items: { event: GuildEvent; guildName: string }[]
  viewerTimeZone: string
  isLoading: boolean
  error: unknown
  onRetry: () => void
}

export function UpcomingActivities({ items, viewerTimeZone, isLoading, error, onRetry }: UpcomingActivitiesProps) {
  return (
    <section aria-labelledby="upcoming-heading" className="flex flex-col gap-4">
      <h2 id="upcoming-heading" className="text-xl font-semibold">Upcoming in my Guilds</h2>
      {isLoading ? (
        <LoadingState label="Loading events" rows={2} />
      ) : error ? (
        <ErrorState message="Events could not load." onRetry={onRetry} />
      ) : items.length === 0 ? (
        <EmptyState
          title="Nothing scheduled yet"
          message="Join a Guild to see its meetups, talks and challenges here."
          action={{ label: 'Discover Guilds', href: routes.discover }}
        />
      ) : (
        <ul className="flex flex-col divide-y divide-border rounded-xl bg-surface ring-1 ring-border">
          {items.map(({ event, guildName }) => (
            <li key={event.id}>
              <Link
                href={routes.guild(event.guildId).tab('activities')}
                className="flex flex-col gap-1 p-4 hover:bg-elevated sm:flex-row sm:items-center sm:justify-between"
              >
                <span>
                  <span className="block font-medium">{event.title}</span>
                  <span className="text-sm text-muted-foreground">
                    {guildName} · <span className="capitalize">{event.mode}</span>
                  </span>
                </span>
                <time dateTime={event.startsAt} className="text-sm text-muted-foreground sm:text-right">
                  {formatTime(event.startsAt, viewerTimeZone)}
                </time>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}
