'use client'
// Purpose: member-only tabs show their content to members; non-members see public info elsewhere and
// a Join prompt here (spec GLD-01-FR-002). Membership is open, so this is a prompt, not a barrier.
import type { ReactNode } from 'react'
import { Locked } from '@carbon/icons-react'
import { LoadingState } from '@/components/shared/LoadingState'
import { useGuilds } from '@/features/requests/useGuilds'
import { JoinButton } from './JoinButton'
import { useMembership } from './useMembership'

type MembersOnlyProps = { guildId: string; children: ReactNode }

export function MembersOnly({ guildId, children }: MembersOnlyProps) {
  const { joined, isLoading } = useMembership(guildId)
  const { guilds } = useGuilds()
  const name = guilds?.find((g) => g.id === guildId)?.name ?? 'this Guild'

  if (isLoading) return <LoadingState rows={1} />
  if (joined) return <>{children}</>

  return (
    <section className="flex flex-col items-center gap-3 rounded-xl border border-dashed border-border bg-surface px-6 py-10 text-center">
      <Locked size={32} aria-hidden="true" className="text-muted-foreground" />
      <h2 className="text-lg font-semibold">For members of {name}</h2>
      <p className="max-w-prose text-muted-foreground">Joining is open to everyone and takes one click. You can leave any time.</p>
      <JoinButton guildId={guildId} guildName={name} />
    </section>
  )
}
