// Purpose: the award rules. Pure functions, so "one verified event gives at most one award" is testable.
// Only verified milestones call these; joining, RSVP and login never do (spec §17).
import { pointValues } from '@/config'
import type { LedgerEntry, PointType } from '@/api/types'

export type AwardSource = keyof typeof pointValues

export type AwardEvent = {
  source: AwardSource
  /** The verified thing, e.g. a module id or an accepted answer id. */
  sourceId: string
  employeeId: string
  guildId: string
  reason: string
}

/** The idempotency key from the spec: source event + rule + point type + attributed Guild. */
export function sourceKey(e: AwardEvent, pointType: PointType) {
  return `${e.source}:${e.sourceId}:${e.employeeId}:${e.guildId}:${pointType}`
}

/** One XP entry and one RP entry for a verified event, using the configured values. */
export function awardFor(e: AwardEvent, at: string, makeId: () => string): LedgerEntry[] {
  const values = pointValues[e.source]
  const entry = (pointType: PointType, amount: number): LedgerEntry => ({
    id: makeId(),
    employeeId: e.employeeId,
    guildId: e.guildId,
    pointType,
    amount,
    kind: 'AWARD',
    sourceKey: sourceKey(e, pointType),
    reason: e.reason,
    at,
  })
  return [entry('XP', values.xp), entry('RP', values.rp)]
}

/** Appends only entries whose key is new; replays and retries add nothing. Never edits existing entries. */
export function applyAward(ledger: LedgerEntry[], entries: LedgerEntry[]): { ledger: LedgerEntry[]; added: LedgerEntry[] } {
  const seen = new Set(ledger.filter((l) => l.kind === 'AWARD').map((l) => l.sourceKey))
  const added: LedgerEntry[] = []
  for (const entry of entries) {
    if (seen.has(entry.sourceKey)) continue
    seen.add(entry.sourceKey)
    added.push(entry)
  }
  return { ledger: added.length ? [...ledger, ...added] : ledger, added }
}

/**
 * Compensating entries for every not-yet-corrected AWARD whose key starts with `keyPrefix`.
 * This is how a decision is undone: the old entries stay, and new negative entries point at them.
 */
export function correctionsFor(ledger: LedgerEntry[], keyPrefix: string, reason: string, at: string, makeId: () => string): LedgerEntry[] {
  const corrected = new Set(ledger.filter((l) => l.kind === 'CORRECTION').map((l) => l.correctsId))
  return ledger
    .filter((l) => l.kind === 'AWARD' && l.sourceKey.startsWith(keyPrefix) && !corrected.has(l.id))
    .map((l) => ({
      id: makeId(),
      employeeId: l.employeeId,
      guildId: l.guildId,
      pointType: l.pointType,
      amount: -l.amount,
      kind: 'CORRECTION' as const,
      sourceKey: `correction:${l.id}`,
      reason,
      correctsId: l.id,
      at,
    }))
}

/** Prefix of every award ever made for accepting this answer. */
export const acceptancePrefix = (answerId: string) => `acceptedAnswer:${answerId}#`

/**
 * Each acceptance is its own verified event ("answerId#n", n = earlier acceptances), so an answer that is
 * accepted, un-chosen (corrected) and accepted again is awarded again, while a replay of one acceptance is not.
 */
export function acceptanceSourceId(ledger: LedgerEntry[], answerId: string) {
  const prior = ledger.filter((l) => l.kind === 'AWARD' && l.pointType === 'XP' && l.sourceKey.startsWith(acceptancePrefix(answerId))).length
  return `${answerId}#${prior}`
}
