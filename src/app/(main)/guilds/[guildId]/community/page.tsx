'use client'
// Purpose: route entry for the Community tab (members only). Placeholder until its page is approved and built.
import { useParams } from 'next/navigation'
import { EmptyState } from '@/components/shared/EmptyState'
import { MembersOnly } from '@/features/guilds/MembersOnly'

export default function Page() {
  const { guildId } = useParams<{ guildId: string }>()
  return (
    <MembersOnly guildId={guildId}>
      <EmptyState title="Community is coming" message="Q&A, members and polls arrive in the next build step." />
    </MembersOnly>
  )
}
