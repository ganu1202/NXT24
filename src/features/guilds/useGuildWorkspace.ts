// Purpose: data for one Guild's workspace: the Guild, its leaders' public names, its upcoming public
// events, and the welcome steps for a new member.
import { useQuery } from '@tanstack/react-query'
import { countMyPosts, listEmployeesPublic, listEvents } from '@/api/client'
import { routes } from '@/routes'
import { usePersonaId } from '@/session/sessionStore'
import { useGuilds } from '@/features/requests/useGuilds'
import { useProfile } from '@/features/home/useHome'
import { useMembership } from './useMembership'
import { useMyAttempts } from '@/features/learning/useLearning'

export type WelcomeStep = { label: string; href: string; done: boolean; optional?: boolean }

/** Every step has an asynchronous route, so nobody needs a live event to finish onboarding (spec GLD-04-FR-004). */
export function buildWelcomeSteps(guildId: string, progress: { moduleDone: boolean; posted: boolean }): WelcomeStep[] {
  const g = routes.guild(guildId)
  return [
    { label: 'Join the Guild', href: g.tab('overview'), done: true },
    { label: 'Complete the first learning module (self-paced)', href: g.tab('learning'), done: progress.moduleDone },
    { label: 'Ask or answer a question', href: g.tab('community'), done: progress.posted },
    { label: 'RSVP to an upcoming event', href: g.tab('activities'), done: false, optional: true },
  ]
}

export function useGuildWorkspace(guildId: string) {
  const { guilds, isLoading, error, refetch } = useGuilds()
  const guild = guilds?.find((g) => g.id === guildId)
  const membership = useMembership(guildId)
  const employeeId = usePersonaId()
  const profile = useProfile(employeeId)
  const { completed } = useMyAttempts(guildId)
  const posts = useQuery({
    queryKey: ['my-posts', employeeId, guildId],
    queryFn: () => countMyPosts(employeeId, guildId),
  })

  const leaderIds = [guild?.captainId, guild?.coCaptainId].filter((id): id is string => Boolean(id))
  const leaders = useQuery({
    queryKey: ['employees-public', leaderIds],
    queryFn: () => listEmployeesPublic(leaderIds),
    enabled: leaderIds.length > 0,
  })
  const events = useQuery({
    queryKey: ['events'],
    queryFn: listEvents,
    select: (all) => all.filter((e) => Date.parse(e.startsAt) > Date.now()).sort((a, b) => a.startsAt.localeCompare(b.startsAt)),
  })

  const name = (id?: string) => leaders.data?.find((l) => l.id === id)?.displayName
  return {
    guild,
    // Guild list loaded but this id is not in it.
    notFound: !isLoading && !error && guilds !== undefined && !guild,
    isLoading,
    error,
    retry: refetch,
    joined: membership.joined,
    leaders: [
      { role: 'Captain', name: name(guild?.captainId) },
      { role: 'Co-Captain', name: name(guild?.coCaptainId) },
    ],
    events: (events.data ?? []).filter((e) => e.guildId === guildId),
    eventsLoading: events.isLoading,
    eventsError: events.error,
    viewerTimeZone: profile.data?.timeZone ?? 'UTC',
    welcomeSteps: buildWelcomeSteps(guildId, { moduleDone: completed.size > 0, posted: (posts.data ?? 0) > 0 }),
  }
}
