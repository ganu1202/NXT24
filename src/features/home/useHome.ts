// Purpose: data for Home: "for you" Guild suggestions (with dismiss) and upcoming events in my Guilds.
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { dismissRecommendation, getProfile, listAllMemberships, listDismissedGuildIds, listEvents } from '@/api/client'
import { usePersonaId } from '@/session/sessionStore'
import { useGuilds } from '@/features/requests/useGuilds'
import { recommendGuilds } from '@/features/companion/recommend'

export function useProfile(employeeId: string) {
  return useQuery({ queryKey: ['profile', employeeId], queryFn: () => getProfile(employeeId) })
}

export function useMemberships() {
  return useQuery({ queryKey: ['memberships'], queryFn: listAllMemberships })
}

export function useRecommendations() {
  const employeeId = usePersonaId()
  const queryClient = useQueryClient()
  const { guilds, isLoading: guildsLoading, error: guildsError, refetch } = useGuilds()
  const profile = useProfile(employeeId)
  const memberships = useMemberships()
  const dismissed = useQuery({ queryKey: ['dismissals', employeeId], queryFn: () => listDismissedGuildIds(employeeId) })

  const dismiss = useMutation({
    mutationFn: (guildId: string) => dismissRecommendation(employeeId, guildId),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['dismissals', employeeId] }),
  })

  const ready = guilds && profile.data && memberships.data && dismissed.data
  const items = ready
    ? recommendGuilds({ employee: profile.data!, guilds, memberships: memberships.data!, dismissedGuildIds: dismissed.data! }).map((r) => ({
        ...r,
        memberCount: memberships.data!.filter((m) => m.guildId === r.guild.id).length,
      }))
    : []

  return {
    items,
    isLoading: guildsLoading || profile.isLoading || memberships.isLoading || dismissed.isLoading,
    error: guildsError ?? profile.error ?? memberships.error ?? dismissed.error,
    retry: () => {
      refetch()
      void profile.refetch()
      void memberships.refetch()
      void dismissed.refetch()
    },
    dismiss: (guildId: string) => dismiss.mutate(guildId),
  }
}

export function useUpcomingEvents(limit = 4) {
  const employeeId = usePersonaId()
  const { guilds } = useGuilds()
  const profile = useProfile(employeeId)
  const memberships = useMemberships()
  const events = useQuery({
    queryKey: ['events'],
    queryFn: listEvents,
    // "Upcoming" is decided when data arrives (not during render) so rendering stays pure.
    select: (all) => all.filter((e) => Date.parse(e.startsAt) > Date.now()).sort((a, b) => a.startsAt.localeCompare(b.startsAt)),
  })

  const mine = new Set(memberships.data?.filter((m) => m.employeeId === employeeId).map((m) => m.guildId))
  const items = (events.data ?? [])
    .filter((e) => mine.has(e.guildId))
    .slice(0, limit)
    .map((event) => ({ event, guildName: guilds?.find((g) => g.id === event.guildId)?.name ?? 'Guild' }))

  return {
    items,
    // Show each time in the viewer's own zone; fall back to UTC until the profile loads.
    viewerTimeZone: profile.data?.timeZone ?? 'UTC',
    isLoading: events.isLoading || memberships.isLoading,
    error: events.error ?? memberships.error,
    retry: () => {
      void events.refetch()
      void memberships.refetch()
    },
  }
}
