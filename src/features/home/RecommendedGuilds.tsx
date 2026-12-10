// Purpose: "For you" Guild suggestions with the reason shown and a Dismiss; suggestions never auto-join.
import type { Guild } from '@/api/types'
import { routes } from '@/routes'
import { Button } from '@/components/ui/button'
import { EmptyState } from '@/components/shared/EmptyState'
import { ErrorState } from '@/components/shared/ErrorState'
import { LoadingState } from '@/components/shared/LoadingState'
import { StatusBadge } from '@/components/shared/StatusBadge'
import { GuildCard } from '@/features/guilds/GuildCard'

type RecommendedGuildsProps = {
  items: { guild: Guild; reason: string; memberCount: number }[]
  isLoading: boolean
  error: unknown
  onDismiss: (guildId: string) => void
  onRetry: () => void
}

export function RecommendedGuilds({ items, isLoading, error, onDismiss, onRetry }: RecommendedGuildsProps) {
  return (
    <section aria-labelledby="for-you-heading" className="flex flex-col gap-4">
      <div className="flex items-center gap-2">
        <h2 id="for-you-heading" className="text-xl font-semibold">For you</h2>
        <StatusBadge status="SIMULATED" />
      </div>
      {isLoading ? (
        <LoadingState label="Loading suggestions" rows={2} />
      ) : error ? (
        <ErrorState message="Suggestions could not load." onRetry={onRetry} />
      ) : items.length === 0 ? (
        <EmptyState
          title="No suggestions right now"
          message="Add interests to your profile or browse every Guild."
          action={{ label: 'Discover Guilds', href: routes.discover }}
        />
      ) : (
        <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {items.map(({ guild, reason, memberCount }) => (
            <li key={guild.id}>
              <GuildCard
                guild={guild}
                memberCount={memberCount}
                reason={reason}
                action={
                  <Button variant="ghost" size="sm" aria-label={`Dismiss ${guild.name}`} onClick={() => onDismiss(guild.id)}>
                    Dismiss
                  </Button>
                }
              />
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}
