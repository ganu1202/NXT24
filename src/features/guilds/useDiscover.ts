// Purpose: Discover's filter state and results. The filter rule is a pure function so it can be tested.
import { useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { listAllMemberships } from '@/api/client'
import type { CategoryId, Guild } from '@/api/types'
import { usePersonaId } from '@/session/sessionStore'
import { useGuilds } from '@/features/requests/useGuilds'

export type GuildFilterValues = { query: string; category: CategoryId | 'all'; interest: string; location: string }

export const emptyFilters: GuildFilterValues = { query: '', category: 'all', interest: 'all', location: 'all' }

/**
 * Matches word starts ("ai" finds "AI Guild", not "sustainability"); a multi-word query matches as a phrase.
 */
function matchesQuery(g: Guild, q: string) {
  const text = [g.name, g.purpose, ...g.tags].join(' ').toLowerCase()
  if (q.includes(' ')) return text.includes(q)
  return text.split(/[^a-z0-9]+/).some((word) => word.startsWith(q))
}

/** Global Guilds match every location, so a remote employee is never filtered out of them. */
export function filterGuilds(guilds: Guild[], f: GuildFilterValues): Guild[] {
  const q = f.query.trim().toLowerCase()
  return guilds.filter(
    (g) =>
      (!q || matchesQuery(g, q)) &&
      (f.category === 'all' || g.category === f.category) &&
      (f.interest === 'all' || g.tags.includes(f.interest)) &&
      (f.location === 'all' || g.chapters.includes('Global') || g.chapters.includes(f.location)),
  )
}

export function useDiscover(scope: 'all' | 'mine') {
  const employeeId = usePersonaId()
  const [filters, setFilters] = useState(emptyFilters)
  const { guilds, isLoading, error, refetch } = useGuilds()
  const memberships = useQuery({ queryKey: ['memberships'], queryFn: listAllMemberships })

  const all = guilds ?? []
  const joined = new Set(memberships.data?.filter((m) => m.employeeId === employeeId).map((m) => m.guildId))
  const inScope = scope === 'mine' ? all.filter((g) => joined.has(g.id)) : all
  const items = filterGuilds(inScope, filters).map((guild) => ({
    guild,
    memberCount: memberships.data?.filter((m) => m.guildId === guild.id).length ?? 0,
  }))

  return {
    filters,
    setFilters,
    clearFilters: () => setFilters(emptyFilters),
    options: {
      interests: [...new Set(all.flatMap((g) => g.tags))].sort(),
      locations: [...new Set(all.flatMap((g) => g.chapters))].filter((c) => c !== 'Global').sort(),
    },
    items,
    isFiltered: JSON.stringify(filters) !== JSON.stringify(emptyFilters),
    isLoading: isLoading || memberships.isLoading,
    error: error ?? memberships.error,
    retry: () => {
      refetch()
      void memberships.refetch()
    },
  }
}
