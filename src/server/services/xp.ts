import type { Db, Row } from '../db/engine'
import type { EngagementEvent, GuildProgression, LeaderboardRow, Notification, XpTransaction } from '../contract'
import { notFound, forbidden } from '../http'
import { newId, nowIso, requireEmployee } from './identity'

// ------------------------------------------------------------ XP (never stored, always calculated)
const verified = (r: Row) => r.verification_status === 'VERIFIED'

export function lifetimeXp(db: Db, employeeId: string, guildId: string): number {
  return db
    .find('xp_transactions', (r) => r.employee_id === employeeId && r.guild_id === guildId && verified(r))
    .reduce((sum, r) => sum + (r.amount as number), 0)
}

/** Same result as the view v_guild_progression. */
export function progression(db: Db, employeeId: string, guildId: string): GuildProgression {
  const xp = lifetimeXp(db, employeeId, guildId)
  const levels = db.rows('xp_levels').map((r) => ({ name: r.name as string, min: r.min_xp as number })).sort((a, b) => a.min - b.min)
  const current = [...levels].reverse().find((l) => l.min <= Math.max(xp, 0)) ?? levels[0]
  const next = levels.find((l) => l.min > current.min)
  return {
    employee_id: employeeId,
    guild_id: guildId,
    lifetime_xp: xp,
    level_name: current.name,
    min_xp: current.min,
    next_level_xp: next?.min ?? null,
    progress_percent: next ? Math.round((10000 * (xp - current.min)) / (next.min - current.min)) / 100 : 100,
    xp_remaining: next ? next.min - xp : 0,
  }
}

/** One row per guild the employee is an ACTIVE member of. */
export function myProgression(db: Db, employeeId: string): GuildProgression[] {
  return db
    .find('guild_memberships', (m) => m.employee_id === employeeId && m.status === 'ACTIVE')
    .map((m) => progression(db, employeeId, m.guild_id as string))
    .sort((a, b) => b.lifetime_xp - a.lifetime_xp)
}

/** Same result as the function guild_leaderboard(): only people who turned leaderboard visibility on. */
export function leaderboard(db: Db, guildId: string, start: string | null, end: string | null): LeaderboardRow[] {
  const scores = db
    .find('guild_memberships', (m) => m.guild_id === guildId && m.status === 'ACTIVE')
    .map((m) => ({ id: m.employee_id as string, employee: db.get('employees', m.employee_id as string), profile: db.get('employee_profiles', m.employee_id as string) }))
    .filter((p) => p.employee?.is_active && p.profile?.leaderboard_visibility)
    .map((p) => ({
      employee_id: p.id,
      full_name: p.employee!.full_name as string,
      eligible_xp: db
        .find(
          'xp_transactions',
          (x) =>
            x.employee_id === p.id &&
            x.guild_id === guildId &&
            verified(x) &&
            (!start || (x.occurred_at as string) >= start) &&
            (!end || (x.occurred_at as string) < end),
        )
        .reduce((s, x) => s + (x.amount as number), 0),
    }))
    .sort((a, b) => b.eligible_xp - a.eligible_xp || a.employee_id.localeCompare(b.employee_id))
  let rank = 0
  let last: number | null = null
  return scores.map((s) => {
    if (s.eligible_xp !== last) rank += 1 // dense_rank()
    last = s.eligible_xp
    return { rank, ...s }
  })
}

/** Gives XP for a rule. The same business_key never pays twice. */
export function awardXp(
  db: Db,
  input: { employeeId: string; guildId: string; ruleCode: string; businessKey: string; sourceActivityId: string; reason: string; eventId: string | null; amount?: number },
): XpTransaction | null {
  const rule = db.get('xp_rules', input.ruleCode)
  const amount = input.amount ?? (rule?.amount as number | undefined) ?? 0
  if (!rule || !rule.enabled || amount === 0) return null
  const existing = db.findOne('xp_transactions', (r) => r.employee_id === input.employeeId && r.business_key === input.businessKey)
  if (existing) return existing as unknown as XpTransaction
  return db.insert('xp_transactions', {
    id: `xp-${newId()}`,
    employee_id: input.employeeId,
    guild_id: input.guildId,
    business_key: input.businessKey,
    source_activity_id: input.sourceActivityId,
    event_type: rule.event_type,
    amount,
    reason: input.reason,
    rule_code: rule.code,
    eligibility_rule: rule.description,
    verification_status: 'VERIFIED',
    source_event_id: input.eventId,
    is_seeded: false,
    occurred_at: nowIso(),
  }) as unknown as XpTransaction
}

// ------------------------------------------------------------ engagement events (ids, types and times only)
export function recordEvent(
  db: Db,
  input: {
    employeeId: string
    type: string
    module: string
    entityType: string | null
    entityId: string | null
    guildId?: string | null
    outcome: string
    meaningful?: boolean
    dedupeKey?: string
  },
): EngagementEvent {
  const employee = requireEmployee(db, input.employeeId)
  const id = `evt-${newId()}`
  return db.insert('engagement_events', {
    id,
    employee_id: input.employeeId,
    guild_id: input.guildId ?? null,
    event_type: input.type,
    source_module: input.module,
    related_entity_type: input.entityType,
    related_entity_id: input.entityId,
    agent_action_id: null,
    source_action_key: null,
    dedupe_key: input.dedupeKey ?? id,
    occurred_at: nowIso(),
    outcome: input.outcome,
    execution_mode: 'LOCAL',
    provenance: 'LIVE_PROTOTYPE',
    meaningful: input.meaningful ?? false,
    work_arrangement_at_event: employee.work_arrangement ?? null,
    community_id_at_event: employee.community_id ?? null,
  }) as unknown as EngagementEvent
}

// ------------------------------------------------------------ notifications
export function notify(db: Db, employeeId: string, type: string, title: string, detail: string | null, path: string | null, eventId: string | null = null) {
  return db.insert('notifications', {
    id: `notification-${newId()}`,
    employee_id: employeeId,
    notification_type: type,
    title,
    detail,
    related_path: path,
    source_event_id: eventId,
    created_at: nowIso(),
    read_at: null,
  })
}

export function myNotifications(db: Db, employeeId: string, unreadOnly: boolean): Notification[] {
  return (db.find('notifications', (n) => n.employee_id === employeeId && (!unreadOnly || n.read_at === null)) as unknown as Notification[]).sort(
    (a, b) => b.created_at.localeCompare(a.created_at),
  )
}

export function markRead(db: Db, employeeId: string, id: string): Notification {
  const n = db.get('notifications', id)
  if (!n) throw notFound(`Notification ${id}`)
  if (n.employee_id !== employeeId) throw forbidden('This notification belongs to someone else')
  if (n.read_at === null) db.update('notifications', n, { read_at: nowIso() })
  return n as unknown as Notification
}

export function markAllRead(db: Db, employeeId: string): number {
  const unread = db.find('notifications', (n) => n.employee_id === employeeId && n.read_at === null)
  const at = nowIso()
  for (const n of unread) db.update('notifications', n, { read_at: at })
  return unread.length
}

