// Purpose: recommendations must be explainable, skip joined Guilds and respect dismissals.
import { describe, expect, it } from 'vitest'
import { recommendGuilds } from './recommend'
import { seedEmployees, seedGuilds, seedMemberships } from '@/api/seed'

const avery = seedEmployees.find((e) => e.id === 'emp-remote-member')!

describe('recommendGuilds', () => {
  it('ranks interest matches first and explains why', () => {
    const [top] = recommendGuilds({ employee: avery, guilds: seedGuilds, memberships: seedMemberships, dismissedGuildIds: [] })
    expect(top.guild.id).toBe('guild-ai')
    expect(top.reason).toContain('ai, data')
    expect(top.reason).toContain('remotely')
  })

  it('never suggests a Guild the employee already joined', () => {
    const ids = recommendGuilds({ employee: avery, guilds: seedGuilds, memberships: seedMemberships, dismissedGuildIds: [] }).map((r) => r.guild.id)
    expect(ids).not.toContain('guild-running')
  })

  it('drops dismissed Guilds from future suggestions', () => {
    const ids = recommendGuilds({ employee: avery, guilds: seedGuilds, memberships: seedMemberships, dismissedGuildIds: ['guild-ai'] }).map((r) => r.guild.id)
    expect(ids).not.toContain('guild-ai')
  })
})
