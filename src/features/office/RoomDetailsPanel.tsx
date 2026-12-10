'use client'
// Purpose: details for the selected room: category, purpose, leaders, members and the same Join
// button as Discover. BottomSheet makes it a bottom sheet on phones and a side panel on desktop.
import Link from 'next/link'
import { useQuery } from '@tanstack/react-query'
import { listEmployeesPublic } from '@/api/client'
import type { Guild } from '@/api/types'
import { categories } from '@/config'
import { routes } from '@/routes'
import { Button } from '@/components/ui/button'
import { BottomSheet } from '@/components/layout/BottomSheet'
import { JoinButton } from '@/features/guilds/JoinButton'

type RoomDetailsPanelProps = { guild?: Guild; memberCount: number; onClose: () => void }

export function RoomDetailsPanel({ guild, memberCount, onClose }: RoomDetailsPanelProps) {
  const category = categories.find((c) => c.id === guild?.category)
  const leaderIds = [guild?.captainId, guild?.coCaptainId].filter((id): id is string => Boolean(id))
  const leaders = useQuery({
    queryKey: ['employees-public', leaderIds],
    queryFn: () => listEmployeesPublic(leaderIds),
    enabled: leaderIds.length > 0,
  })
  const name = (id?: string) => leaders.data?.find((l) => l.id === id)?.displayName ?? 'To be appointed'

  return (
    <BottomSheet open={Boolean(guild)} title={guild?.name ?? ''} onClose={onClose}>
      {guild && (
        <div className="flex flex-col gap-4">
          <p className="text-xs font-medium uppercase tracking-wide" style={{ color: `var(${category?.colorVar ?? '--g-primary'})` }}>
            {category?.label}
          </p>
          <p>{guild.purpose}</p>
          <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1 text-sm">
            <dt className="text-muted-foreground">Captain</dt>
            <dd>{name(guild.captainId)}</dd>
            <dt className="text-muted-foreground">Co-Captain</dt>
            <dd>{name(guild.coCaptainId)}</dd>
            <dt className="text-muted-foreground">Members</dt>
            <dd>{memberCount}</dd>
          </dl>
          <div className="flex flex-wrap items-center gap-2">
            <JoinButton guildId={guild.id} guildName={guild.name} />
            <Button size="sm" variant="outline" nativeButton={false} render={<Link href={routes.guild(guild.id).tab('overview')} />}>
              Open Guild
            </Button>
          </div>
        </div>
      )}
    </BottomSheet>
  )
}
