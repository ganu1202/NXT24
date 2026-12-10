// Purpose: approved requests must become exactly one Guild each and never move existing Guilds.
import { describe, expect, it } from 'vitest'
import { mergeGuilds } from './useGuilds'
import { seedGuilds } from '@/api/seed'
import type { GuildRequest } from '@/api/types'

function request(id: string, status: GuildRequest['status'], decidedAt?: string): GuildRequest {
  return {
    id,
    proposerId: 'emp-remote-member',
    name: `Guild ${id}`,
    category: 'creative',
    purpose: 'A synthetic purpose long enough for validation.',
    activities: ['Meetup'],
    status,
    submittedAt: '2026-12-01T00:00:00Z',
    decidedAt,
    revision: 1,
  }
}

describe('mergeGuilds', () => {
  it('adds only APPROVED requests, with an id derived from the request id', () => {
    const merged = mergeGuilds(seedGuilds, [request('a', 'APPROVED', '2026-12-02'), request('b', 'PROPOSED'), request('c', 'REJECTED')])
    expect(merged.map((g) => g.id).slice(seedGuilds.length)).toEqual(['guild-a'])
  })

  it('never duplicates a Guild when the same request appears twice', () => {
    const r = request('a', 'APPROVED', '2026-12-02')
    expect(mergeGuilds(seedGuilds, [r, r])).toHaveLength(seedGuilds.length + 1)
  })

  it('appends in decision order and keeps earlier positions fixed', () => {
    const first = mergeGuilds(seedGuilds, [request('x', 'APPROVED', '2026-12-02')])
    const later = mergeGuilds(seedGuilds, [request('y', 'APPROVED', '2026-12-05'), request('x', 'APPROVED', '2026-12-02')])
    expect(later.find((g) => g.id === 'guild-x')?.order).toBe(first.find((g) => g.id === 'guild-x')?.order)
    expect(later.find((g) => g.id === 'guild-y')?.order).toBe(seedGuilds.length + 1)
  })
})
