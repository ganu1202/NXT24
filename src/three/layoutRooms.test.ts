// Purpose: rooms keep their place when Guilds are approved later, and rows follow the fixed category order.
import { describe, expect, it } from 'vitest'
import { seedGuilds } from '@/api/seed'
import { mergeGuilds } from '@/features/requests/useGuilds'
import type { GuildRequest } from '@/api/types'
import { categories } from '@/config'
import { layoutRooms } from './layoutRooms'

const approved = (id: string, category: GuildRequest['category'], decidedAt: string): GuildRequest => ({
  id, proposerId: 'emp-remote-member', name: `Guild ${id}`, category, purpose: 'A synthetic test Guild.',
  activities: [], status: 'APPROVED', submittedAt: '2026-12-01T09:00:00Z', decidedAt, revision: 1,
})

const positions = (guilds = seedGuilds) => new Map(layoutRooms(guilds).rooms.map((r) => [r.guildId, r.position]))

describe('layoutRooms', () => {
  it('puts each category on its own row in config order', () => {
    const { rooms, rows } = layoutRooms(seedGuilds)
    expect(rows.map((r) => r.label)).toEqual(categories.map((c) => c.label))
    for (const room of rooms) expect(room.row).toBe(categories.findIndex((c) => c.id === room.category))
  })

  it('never moves existing rooms when new Guilds are approved', () => {
    const before = positions()
    const later = mergeGuilds(seedGuilds, [approved('r2', 'tech', '2026-12-05T10:00:00Z'), approved('r1', 'gaming', '2026-12-04T10:00:00Z')])
    const after = positions(later)

    for (const [id, pos] of before) expect(after.get(id)).toEqual(pos)
    // New rooms go after the existing ones in their own row.
    expect(after.get('guild-r2')?.[0]).toBeGreaterThan(after.get('guild-cyber')![0])
    expect(after.get('guild-r1')?.[2]).toBe(after.get('guild-chess')![2])
  })

  it('places a room the same way whatever order the Guild list arrives in', () => {
    expect(positions([...seedGuilds].reverse())).toEqual(positions())
  })
})
