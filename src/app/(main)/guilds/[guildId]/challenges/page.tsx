'use client'
// Purpose: route entry for the Challenges tab (members only). Placeholder until its page is approved and built.
import { useParams } from 'next/navigation'
import { EmptyState } from '@/components/shared/EmptyState'
import { MembersOnly } from '@/features/guilds/MembersOnly'

export default function Page() {
  const { guildId } = useParams<{ guildId: string }>()
  return (
    <MembersOnly guildId={guildId}>
      <EmptyState title="Challenges is coming" message="Challenges with visible rules and evaluation arrive in the next build step." />
    </MembersOnly>
  )
}
