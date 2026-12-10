'use client'
// Purpose: route entry for the Overview tab; composes the welcome checklist (members) and public details.
import { useParams } from 'next/navigation'
import { useGuildWorkspace } from '@/features/guilds/useGuildWorkspace'
import { OverviewTab } from '@/features/guilds/OverviewTab'
import { WelcomeChecklist } from '@/features/guilds/WelcomeChecklist'

export default function Page() {
  const { guildId } = useParams<{ guildId: string }>()
  const w = useGuildWorkspace(guildId)
  // The layout shell already handles loading, errors and unknown Guilds.
  if (!w.guild) return null

  return (
    <div className="flex flex-col gap-6">
      {w.joined && <WelcomeChecklist steps={w.welcomeSteps} />}
      <OverviewTab
        guild={w.guild}
        leaders={w.leaders}
        events={w.events}
        eventsLoading={w.eventsLoading}
        eventsError={w.eventsError}
        viewerTimeZone={w.viewerTimeZone}
      />
    </div>
  )
}
