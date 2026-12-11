import type { Db, Row } from '../db/engine'
import type { Activity, ActivityDetail, ActivityRegistration } from '../contract'
import { badRequest, conflict, forbidden, notFound } from '../http'
import { canManageGuild, canRunGuild, includesText, isAdmin, newId, nowIso } from './identity'
import { awardXp, notify, recordEvent } from './xp'

export function requireActivity(db: Db, id: string): Row {
  const a = db.get('activities', id)
  if (!a) throw notFound(`Activity ${id}`)
  return a
}

const counted = (r: Row) => r.status === 'REGISTERED' || r.status === 'ATTENDED'

export function detail(db: Db, a: Row, me: string): ActivityDetail {
  return {
    ...(a as unknown as Activity),
    collaborating_guild_ids: db.find('activity_collaborating_guilds', (c) => c.activity_id === a.id).map((c) => c.guild_id as string),
    registered_count: db.find('activity_registrations', (r) => r.activity_id === a.id && counted(r)).length,
    my_registration: (db.get('activity_registrations', a.id, me) as unknown as ActivityRegistration) ?? null,
  }
}

export function list(db: Db, me: string, q: URLSearchParams): ActivityDetail[] {
  const from = q.get('from')
  const to = q.get('to')
  const text = q.get('q')
  const registered = q.get('registered') === 'true'
  return db
    .find('activities', (a) => {
      for (const key of ['guild_id', 'community_id', 'status', 'participation_mode'] as const) {
        const want = q.get(key)
        if (want && a[key] !== want) return false
      }
      // Drafts and pending activities are only visible to people who can run the guild.
      if (a.status === 'DRAFT' || a.status === 'PENDING_APPROVAL') {
        const guild = a.guild_id as string | null
        if (!(guild ? canRunGuild(db, guild, me) : isAdmin(db, me)) && a.created_by !== me) return false
      }
      if (from && (a.starts_at as string) < from) return false
      if (to && (a.starts_at as string) > to) return false
      if (registered && db.get('activity_registrations', a.id, me)?.status !== 'REGISTERED') return false
      return includesText(`${a.title} ${a.description ?? ''} ${a.category}`, text)
    })
    .sort((a, b) => String(a.starts_at ?? '9').localeCompare(String(b.starts_at ?? '9')))
    .map((a) => detail(db, a, me))
}

const MODES = ['VIRTUAL', 'HYBRID', 'IN_PERSON']
const TEXT_FIELDS = ['description', 'timezone', 'location', 'meeting_url']

export function create(db: Db, me: string, body: Record<string, unknown>): ActivityDetail {
  const title = typeof body.title === 'string' ? body.title.trim() : ''
  if (!title) throw badRequest('title is required')
  if (typeof body.category !== 'string' || !body.category.trim()) throw badRequest('category is required')
  if (!MODES.includes(body.participation_mode as string)) throw badRequest(`participation_mode must be one of ${MODES.join(', ')}`)
  const guildId = (body.guild_id as string | null | undefined) ?? null
  const communityId = (body.community_id as string | null | undefined) ?? null
  if (guildId && communityId) throw badRequest('An activity belongs to a guild or a community, not both')
  // Guild captains and admins publish straight away; drivers need approval. Community activities need an admin.
  let status = 'PUBLISHED'
  let approval = false
  if (guildId) {
    if (!db.get('guilds', guildId)) throw notFound(`Guild ${guildId}`)
    if (!canRunGuild(db, guildId, me)) throw forbidden('Only guild leaders can create activities')
    if (!canManageGuild(db, guildId, me)) {
      status = 'PENDING_APPROVAL'
      approval = true
    }
  } else if (!isAdmin(db, me)) {
    throw forbidden('Only a platform admin can create community-wide activities')
  }
  const row: Row = {
    id: `activity-${newId()}`, guild_id: guildId, community_id: communityId, created_by: me, title,
    description: null, category: body.category, participation_mode: body.participation_mode,
    starts_at: body.starts_at ?? null, ends_at: body.ends_at ?? null, timezone: null, location: null, meeting_url: null,
    capacity: body.capacity ?? null, registration_closes_at: body.registration_closes_at ?? null,
    status, approval_required: approval, reviewed_by: null, is_preview: false, created_at: nowIso(),
  }
  for (const key of TEXT_FIELDS) if (body[key] !== undefined) row[key] = body[key]
  db.insert('activities', row)
  const collaborators = (body.collaborating_guild_ids as string[] | undefined) ?? []
  for (const g of new Set(collaborators)) db.insert('activity_collaborating_guilds', { activity_id: row.id, guild_id: g })
  return detail(db, row, me)
}

export function update(db: Db, me: string, id: string, body: Record<string, unknown>): ActivityDetail {
  const a = requireActivity(db, id)
  const allowed = a.guild_id ? canManageGuild(db, a.guild_id as string, me) || a.created_by === me : isAdmin(db, me)
  if (!allowed) throw forbidden('You cannot edit this activity')
  const patch: Row = {}
  for (const key of ['title', 'category', 'participation_mode', 'starts_at', 'ends_at', 'capacity', 'registration_closes_at', ...TEXT_FIELDS]) {
    if (body[key] !== undefined) patch[key] = body[key]
  }
  if (body.status !== undefined) {
    if (!['PUBLISHED', 'COMPLETED', 'CANCELLED'].includes(body.status as string)) throw badRequest('status must be PUBLISHED, COMPLETED or CANCELLED')
    if (a.status === 'PENDING_APPROVAL' || a.status === 'DRAFT') throw conflict('Approve the activity before changing its status')
    patch.status = body.status
  }
  const unknown = Object.keys(body).filter((k) => !(k in patch) && k !== 'collaborating_guild_ids')
  if (unknown.length) throw badRequest(`Unknown or read-only fields: ${unknown.join(', ')}`)
  db.update('activities', a, patch)
  return detail(db, a, me)
}

export function review(db: Db, me: string, id: string, decision: unknown): ActivityDetail {
  const a = requireActivity(db, id)
  const allowed = a.guild_id ? canManageGuild(db, a.guild_id as string, me) : isAdmin(db, me)
  if (!allowed) throw forbidden('Only an admin or the guild captain can review activities')
  if (decision !== 'APPROVED' && decision !== 'REJECTED') throw badRequest('decision must be APPROVED or REJECTED')
  if (a.status !== 'PENDING_APPROVAL') throw conflict('Only pending activities can be reviewed')
  db.update('activities', a, { status: decision === 'APPROVED' ? 'PUBLISHED' : 'CANCELLED', reviewed_by: me })
  return detail(db, a, me)
}

// ------------------------------------------------------------ registration
export function register(db: Db, me: string, activityId: string): ActivityRegistration {
  const a = requireActivity(db, activityId)
  if (a.status !== 'PUBLISHED') throw conflict('This activity is not open for registration')
  const now = nowIso()
  if (a.registration_closes_at && (a.registration_closes_at as string) < now) throw conflict('Registration has closed')
  if (a.starts_at && (a.starts_at as string) < now) throw conflict('This activity has already started')
  const existing = db.get('activity_registrations', activityId, me)
  if (existing && counted(existing)) throw conflict('You are already registered')
  const taken = db.find('activity_registrations', (r) => r.activity_id === activityId && counted(r)).length
  if (a.capacity && taken >= (a.capacity as number)) throw conflict('This activity is full')
  const fields = { status: 'REGISTERED', registered_at: now, cancelled_at: null, attended_at: null, verified_by: null, xp_guild_id: null }
  const row = existing ? db.update('activity_registrations', existing, fields) : db.insert('activity_registrations', { activity_id: activityId, employee_id: me, ...fields })
  const event = recordEvent(db, { employeeId: me, type: 'ACTIVITY_REGISTERED', module: 'Events', entityType: 'activity', entityId: activityId, guildId: (a.guild_id as string | null) ?? null, outcome: 'Registered' })
  notify(db, me, 'EVENT', 'Event registration confirmed', 'Registration is confirmed. Attendance has not been recorded.', `/events/${activityId}`, event.id)
  return row as unknown as ActivityRegistration
}

export function cancel(db: Db, me: string, activityId: string): ActivityRegistration {
  requireActivity(db, activityId)
  const r = db.get('activity_registrations', activityId, me)
  if (!r || r.status !== 'REGISTERED') throw conflict('You are not registered for this activity')
  const row = db.update('activity_registrations', r, { status: 'CANCELLED', cancelled_at: nowIso() })
  recordEvent(db, { employeeId: me, type: 'ACTIVITY_REGISTRATION_CANCELLED', module: 'Events', entityType: 'activity', entityId: activityId, outcome: 'Cancelled' })
  return row as unknown as ActivityRegistration
}

/** An organiser records who came. Verified attendance in a guild activity earns the ATTENDANCE XP. */
export function recordAttendance(db: Db, me: string, activityId: string, employeeId: string, attended: unknown): ActivityRegistration {
  const a = requireActivity(db, activityId)
  const guild = a.guild_id as string | null
  const allowed = guild ? canRunGuild(db, guild, me) : isAdmin(db, me)
  if (!(allowed || a.created_by === me)) throw forbidden('Only an organiser can record attendance')
  if (typeof attended !== 'boolean') throw badRequest('attended must be true or false')
  const r = db.get('activity_registrations', activityId, employeeId)
  if (!r || r.status === 'CANCELLED') throw notFound('A registration for that employee')
  if (!attended) {
    return db.update('activity_registrations', r, { status: 'NOT_ATTENDED', attended_at: null, verified_by: null, xp_guild_id: null }) as unknown as ActivityRegistration
  }
  const row = db.update('activity_registrations', r, { status: 'ATTENDED', attended_at: nowIso(), verified_by: me, xp_guild_id: guild })
  const dedupeKey = `attended:${employeeId}:${activityId}`
  const event =
    db.findOne('engagement_events', (e) => e.dedupe_key === dedupeKey) ??
    recordEvent(db, { employeeId, type: 'ACTIVITY_ATTENDED', module: 'Events', entityType: 'activity', entityId: activityId, guildId: guild, outcome: 'Attended', meaningful: true, dedupeKey })
  if (guild) {
    awardXp(db, { employeeId, guildId: guild, ruleCode: 'ATTENDANCE', businessKey: `attendance-${activityId}`, sourceActivityId: activityId, reason: `Verified attendance: ${String(a.title)}`, eventId: event.id as string })
  }
  return row as unknown as ActivityRegistration
}

export function myRegistrations(db: Db, me: string): ActivityRegistration[] {
  return db.find('activity_registrations', (r) => r.employee_id === me) as unknown as ActivityRegistration[]
}
