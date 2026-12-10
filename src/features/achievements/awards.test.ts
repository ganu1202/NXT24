// Purpose: REQUIRED TEST 1. One verified event awards at most once per point type and Guild,
// whatever is replayed, retried or sent twice.
import { describe, expect, it } from 'vitest'
import { acceptancePrefix, acceptanceSourceId, applyAward, awardFor, correctionsFor, type AwardEvent } from './awards'

const event: AwardEvent = {
  source: 'completeModule',
  sourceId: 'mod-ai-1',
  employeeId: 'emp-remote-member',
  guildId: 'guild-ai',
  reason: 'Completed module',
}
let n = 0
const makeId = () => `entry-${++n}`

describe('awards', () => {
  it('gives configured XP and RP for a verified module (30 XP, 5 RP)', () => {
    const entries = awardFor(event, '2026-12-10T10:00:00Z', makeId)
    expect(entries.map((e) => [e.pointType, e.amount])).toEqual([['XP', 30], ['RP', 5]])
  })

  it('is idempotent: replaying the same completion adds nothing', () => {
    const first = applyAward([], awardFor(event, '2026-12-10T10:00:00Z', makeId))
    const replay = applyAward(first.ledger, awardFor(event, '2026-12-10T10:05:00Z', makeId))
    expect(first.added).toHaveLength(2)
    expect(replay.added).toHaveLength(0)
    expect(replay.ledger).toBe(first.ledger)
  })

  it('treats the same module in another Guild, or another person, as a separate event', () => {
    const base = applyAward([], awardFor(event, 't', makeId)).ledger
    expect(applyAward(base, awardFor({ ...event, guildId: 'guild-running' }, 't', makeId)).added).toHaveLength(2)
    expect(applyAward(base, awardFor({ ...event, employeeId: 'emp-office-member' }, 't', makeId)).added).toHaveLength(2)
  })

  it('never edits existing entries', () => {
    const base = applyAward([], awardFor(event, 't', makeId)).ledger
    const snapshot = structuredClone(base)
    applyAward(base, awardFor(event, 'later', makeId))
    expect(base).toEqual(snapshot)
  })
})

describe('acceptance corrections', () => {
  const accept = (answerId: string, ledger: ReturnType<typeof applyAward>['ledger']) =>
    awardFor({ source: 'acceptedAnswer', sourceId: acceptanceSourceId(ledger, answerId), employeeId: 'emp-ext-01', guildId: 'guild-ai', reason: 'Accepted answer' }, 't', makeId)

  it('reverses an earlier award with new negative entries and leaves the originals untouched', () => {
    const awarded = applyAward([], accept('ans-a', [])).ledger
    const corrections = correctionsFor(awarded, acceptancePrefix('ans-a'), 'Acceptance changed', 't2', makeId)
    expect(corrections.map((c) => c.amount)).toEqual([-40, -10])
    expect(corrections.every((c, i) => c.correctsId === awarded[i].id && c.kind === 'CORRECTION')).toBe(true)
    // Running it again finds nothing left to correct.
    expect(correctionsFor([...awarded, ...corrections], acceptancePrefix('ans-a'), 'again', 't3', makeId)).toHaveLength(0)
  })

  it('re-accepting an answer after a correction awards it again, so net points follow the current choice', () => {
    let ledger = applyAward([], accept('ans-a', [])).ledger
    ledger = [...ledger, ...correctionsFor(ledger, acceptancePrefix('ans-a'), 'changed', 't', makeId)]
    ledger = applyAward(ledger, accept('ans-a', ledger)).ledger
    const net = ledger.filter((l) => l.pointType === 'XP').reduce((sum, l) => sum + l.amount, 0)
    expect(net).toBe(40)
  })
})
