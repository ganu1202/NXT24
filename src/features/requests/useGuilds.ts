// Purpose: the one source of Guilds for the app: seed Guilds plus APPROVED requests, re-polled so a
// hand approval in data/guild-requests.json appears within a few seconds.
import { useQuery } from '@tanstack/react-query'
import { requestPollMs } from '@/config'
import { listGuildRequests, listSeedGuilds } from '@/api/client'
import type { Guild, GuildRequest } from '@/api/types'

/**
 * Approved requests become Guilds with id "guild-<requestId>", so a repeated approval or retry
 * can never create a second Guild. They are appended after the seed in decision order, which
 * keeps every existing Guild's `order` (and its 3D room) fixed.
 */
export function mergeGuilds(seed: Guild[], requests: GuildRequest[]): Guild[] {
  const approved = requests
    .filter((r) => r.status === 'APPROVED')
    .sort((a, b) => (a.decidedAt ?? '').localeCompare(b.decidedAt ?? '') || a.id.localeCompare(b.id))

  const seen = new Set(seed.map((g) => g.id))
  const added: Guild[] = []
  for (const r of approved) {
    const id = `guild-${r.id}`
    if (seen.has(id)) continue
    seen.add(id)
    added.push({
      id,
      name: r.name,
      category: r.category,
      purpose: r.purpose,
      tags: r.focus ? [r.focus.toLowerCase()] : [],
      chapters: ['Global'],
      captainId: r.captain,
      coCaptainId: r.coCaptain,
      createdAt: r.decidedAt ?? r.submittedAt,
      source: 'request',
      order: seed.length + added.length,
    })
  }
  return [...seed, ...added]
}

export function useGuilds() {
  const seed = useQuery({ queryKey: ['guilds', 'seed'], queryFn: listSeedGuilds, staleTime: Infinity })
  const requests = useQuery({
    queryKey: ['guild-requests'],
    queryFn: listGuildRequests,
    refetchInterval: requestPollMs,
  })

  // A failed poll should not hide the seed Guilds; it only delays newly approved ones.
  const guilds = seed.data ? mergeGuilds(seed.data, requests.data ?? []) : undefined
  return {
    guilds,
    isLoading: seed.isLoading,
    error: seed.error,
    refetch: () => void seed.refetch(),
  }
}
