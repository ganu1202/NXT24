'use client'
// Purpose: route entry for the Achievements tab (members only). Placeholder until its page is approved and built.
import { useParams } from 'next/navigation'
import { EmptyState } from '@/components/shared/EmptyState'
import { MembersOnly } from '@/features/guilds/MembersOnly'

export default function Page() {
  const { guildId } = useParams<{ guildId: string }>()
  return (
    <MembersOnly guildId={guildId}>
      <EmptyState title="Achievements is coming" message="XP, reward points and the leaderboard for this Guild arrive in the next build step." />
    </MembersOnly>
  )
}
