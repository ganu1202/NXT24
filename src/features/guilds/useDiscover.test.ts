// Purpose: search and filters must narrow correctly and never hide Global Guilds by location.
import { describe, expect, it } from 'vitest'
import { emptyFilters, filterGuilds } from './useDiscover'
import { seedGuilds } from '@/api/seed'

const ids = (f: Partial<typeof emptyFilters>) => filterGuilds(seedGuilds, { ...emptyFilters, ...f }).map((g) => g.id)

describe('filterGuilds', () => {
  it('searches name, purpose and tags, case-insensitively', () => {
    expect(ids({ query: 'CHESS' })).toEqual(['guild-chess'])
    expect(ids({ query: 'photo walks' })).toEqual(['guild-photo'])
  })

  it('matches word starts, so "ai" does not find "sustainability"', () => {
    expect(ids({ query: 'ai' })).toEqual(['guild-ai'])
    expect(ids({ query: 'run' })).toContain('guild-running')
  })

  it('filters by category and interest', () => {
    expect(ids({ category: 'sports' })).toEqual(['guild-running', 'guild-badminton'])
    expect(ids({ interest: 'fitness', category: 'sports' })).toHaveLength(2)
  })

  it('keeps Global Guilds for any location but drops local-only ones elsewhere', () => {
    const pune = ids({ location: 'Pune' })
    expect(pune).toContain('guild-ai')
    expect(pune).toContain('guild-chess')
    expect(pune).not.toContain('guild-badminton')
    expect(ids({ location: 'Mumbai' })).toContain('guild-badminton')
  })
})
