'use client'
// Purpose: Discover (all Guilds) and My Guilds (joined only) compose search, filters and Guild cards.
import Link from 'next/link'
import { Cube } from '@carbon/icons-react'
import { routes } from '@/routes'
import { Button } from '@/components/ui/button'
import { PageHeader } from '@/components/shared/PageHeader'
import { EmptyState } from '@/components/shared/EmptyState'
import { ErrorState } from '@/components/shared/ErrorState'
import { LoadingState } from '@/components/shared/LoadingState'
import { GuildCard } from './GuildCard'
import { GuildFilters } from './GuildFilters'
import { GuildSearchBar } from './GuildSearchBar'
import { JoinButton } from './JoinButton'
import { useDiscover } from './useDiscover'

const copy = {
  all: { title: 'Discover Guilds', description: 'Every Guild is open to everyone, wherever you work. Joining is instant.' },
  mine: { title: 'My Guilds', description: 'Guilds you have joined. Progress and rewards stay separate in each one.' },
}

export function DiscoverPage({ scope = 'all' }: { scope?: 'all' | 'mine' }) {
  const d = useDiscover(scope)

  return (
    <>
      <PageHeader
        title={copy[scope].title}
        description={copy[scope].description}
        action={
          <Button variant="outline" nativeButton={false} render={<Link href={routes.office} />}>
            <Cube aria-hidden="true" /> View in 3D office
          </Button>
        }
      />
      <div className="mb-6 flex flex-col gap-4">
        <GuildSearchBar value={d.filters.query} onChange={(query) => d.setFilters({ ...d.filters, query })} />
        <GuildFilters filters={d.filters} options={d.options} isFiltered={d.isFiltered} onChange={d.setFilters} onClear={d.clearFilters} />
      </div>
      {d.isLoading ? (
        <LoadingState label="Loading Guilds" rows={3} />
      ) : d.error ? (
        <ErrorState message="Guilds could not load." onRetry={d.retry} />
      ) : d.items.length === 0 ? (
        scope === 'mine' && !d.isFiltered ? (
          <EmptyState title="You have not joined a Guild yet" message="Find a community that fits your interests." action={{ label: 'Discover Guilds', href: routes.discover }} />
        ) : (
          <EmptyState title="No Guilds match" message="Try other filters, or propose a new Guild if yours is missing." action={{ label: 'Clear filters', onClick: d.clearFilters }} />
        )
      ) : (
        <>
          <p role="status" className="mb-3 text-sm text-muted-foreground">
            {d.items.length} {d.items.length === 1 ? 'Guild' : 'Guilds'}
          </p>
          <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {d.items.map(({ guild, memberCount }) => (
              <li key={guild.id}>
                <GuildCard guild={guild} memberCount={memberCount} action={<JoinButton guildId={guild.id} guildName={guild.name} />} />
              </li>
            ))}
          </ul>
        </>
      )}
    </>
  )
}
