// Purpose: the hand-edited requests file must load reliably and fail loudly when a hand edit breaks it.
import { describe, expect, it } from 'vitest'
import { handleGetGuildRequests } from './guildRequestsApi'

const approved = {
  id: 'req-1',
  proposerId: 'emp-remote-member',
  name: 'Data Engineering Guild',
  category: 'tech',
  purpose: 'Share pipelines, tooling and data quality practices across teams.',
  activities: ['Monthly show-and-tell'],
  status: 'APPROVED',
  captain: 'emp-remote-captain',
  submittedAt: '2026-12-01T10:00:00Z',
  decidedAt: '2026-12-02T10:00:00Z',
  revision: 1,
}

const read = (text: string | null) => () => Promise.resolve(text)

describe('handleGetGuildRequests', () => {
  it('treats a missing or empty file as no requests', async () => {
    expect(await handleGetGuildRequests(read(null))).toEqual({ status: 200, body: [] })
    expect(await handleGetGuildRequests(read('  '))).toEqual({ status: 200, body: [] })
  })

  it('returns valid requests as stored', async () => {
    const result = await handleGetGuildRequests(read(JSON.stringify([approved])))
    expect(result.status).toBe(200)
    expect(result.body).toEqual([approved])
  })

  it('reports broken JSON instead of hiding it', async () => {
    const result = await handleGetGuildRequests(read('[{"id": '))
    expect(result.status).toBe(500)
  })

  it('rejects an entry with an unknown status', async () => {
    const result = await handleGetGuildRequests(read(JSON.stringify([{ ...approved, status: 'MAYBE' }])))
    expect(result.status).toBe(500)
  })
})
