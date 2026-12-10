// Purpose: one Guild summary card (colour edge, name, category, members, optional reason).
// The whole card links to the Guild; the action slot (Join, Dismiss) sits above that link.
import Link from 'next/link'
import type { ReactNode } from 'react'
import { categories } from '@/config'
import { routes } from '@/routes'
import type { Guild } from '@/api/types'
import { TiltCard } from '@/components/shared/TiltCard'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'

type GuildCardProps = {
  guild: Guild
  memberCount: number
  reason?: string
  action?: ReactNode
}

export function GuildCard({ guild, memberCount, reason, action }: GuildCardProps) {
  const category = categories.find((c) => c.id === guild.category)
  const colour = `var(${category?.colorVar ?? '--g-primary'})`

  return (
    <TiltCard accentVar={category?.colorVar}>
      <Card interactive accent={colour} className="relative h-full">
        <CardHeader>
          <p className="text-xs font-medium uppercase tracking-wide" style={{ color: colour }}>
            {category?.label}
          </p>
          <CardTitle className="text-lg">
            {/* Stretched link: the card is one click target, but the action buttons stay separate. */}
            <Link href={routes.guild(guild.id).tab('overview')} className="after:absolute after:inset-0 focus-visible:outline-none">
              {guild.name}
            </Link>
          </CardTitle>
          <CardDescription>{guild.purpose}</CardDescription>
        </CardHeader>
        <CardContent className="mt-auto gap-2">
          {reason && <p className="rounded-md bg-elevated p-2 text-sm">{reason}</p>}
          <div className="flex items-center justify-between gap-2">
            <span className="text-sm text-muted-foreground">
              {memberCount} {memberCount === 1 ? 'member' : 'members'}
            </span>
            {action && <div className="relative z-10">{action}</div>}
          </div>
        </CardContent>
      </Card>
    </TiltCard>
  )
}
