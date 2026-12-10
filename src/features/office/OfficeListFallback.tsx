// Purpose: the office without 3D: the same rooms grouped by category row, in the same order, as
// keyboard-friendly Guild cards with the same Join button. Used for no WebGL, reduced motion or low-end devices.
import type { Guild } from '@/api/types'
import { layoutRooms } from '@/three/layoutRooms'
import { GuildCard } from '@/features/guilds/GuildCard'
import { JoinButton } from '@/features/guilds/JoinButton'

type OfficeListFallbackProps = { guilds: Guild[]; memberCount: (guildId: string) => number }

export function OfficeListFallback({ guilds, memberCount }: OfficeListFallbackProps) {
  const { rows, rooms } = layoutRooms(guilds)
  const byId = new Map(guilds.map((g) => [g.id, g]))

  return (
    <div className="flex flex-col gap-8">
      {rows.map((row, i) => {
        const inRow = rooms.filter((r) => r.row === i)
        if (inRow.length === 0) return null
        const headingId = `office-row-${i}`
        return (
          <section key={row.label} aria-labelledby={headingId}>
            <h2 id={headingId} className="mb-3 text-lg font-semibold" style={{ color: `var(${row.colorVar})` }}>
              {row.label}
            </h2>
            <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {inRow.map((room) => {
                const guild = byId.get(room.guildId)!
                return (
                  <li key={room.guildId}>
                    <GuildCard guild={guild} memberCount={memberCount(guild.id)} action={<JoinButton guildId={guild.id} guildName={guild.name} />} />
                  </li>
                )
              })}
            </ul>
          </section>
        )
      })}
    </div>
  )
}
