import type { Db, Row } from '../db/engine'
import type { Guild, GuildDetail, GuildGroup, GuildListItem, GuildMember, GuildMembership, GuildProposal, GuildRole } from '../contract'
import { badRequest, conflict, forbidden, notFound } from '../http'
import { canManageGuild, canRunGuild, includesText, isAdmin, newId, nowIso, publicEmployee, requireEmployee } from './identity'
import { notify, recordEvent } from './xp'

const GUILD_ROLES: GuildRole[] = ['MEMBER', 'CAPTAIN', 'CO_CAPTAIN', 'DRIVER']

export function requireGuild(db: Db, id: string): Row {
  const g = db.get('guilds', id)
  if (!g) throw notFound(`Guild ${id}`)
  return g
}

const active = (r: Row) => r.status === 'ACTIVE'

export function listItem(db: Db, g: Row): GuildListItem {
  const now = nowIso()
  return {
    ...(g as unknown as Guild),
    member_count: db.find('guild_memberships', (m) => m.guild_id === g.id && active(m)).length,
    upcoming_activity_count: db.find('activities', (a) => a.guild_id === g.id && a.status === 'PUBLISHED' && (a.starts_at as string) >= now).length,
  }
}

export function detail(db: Db, g: Row, me: string): GuildDetail {
  return { ...listItem(db, g), my_membership: (db.get('guild_memberships', g.id, me) as unknown as GuildMembership) ?? null }
}

export function listGuilds(db: Db, me: string, q: URLSearchParams): GuildListItem[] {
  const text = q.get('q')
  const category = q.get('category_code')
  const status = q.get('status')
  const mine = q.get('mine') === 'true'
  return db
    .find('guilds', (g) => {
      if (category && g.category_code !== category) return false
      if (status && g.status !== status) return false
      if (mine && !db.find('guild_memberships', (m) => m.guild_id === g.id && m.employee_id === me && active(m)).length) return false
      return includesText(`${g.name} ${g.description ?? ''} ${(g.tags as string[]).join(' ')}`, text)
    })
    .sort((a, b) => String(a.name).localeCompare(String(b.name)))
    .map((g) => listItem(db, g))
}

export function updateGuild(db: Db, me: string, id: string, body: Record<string, unknown>): Row {
  const g = requireGuild(db, id)
  if (!canManageGuild(db, id, me)) throw forbidden('Only a captain, co-captain or admin can edit a guild')
  const patch: Row = {}
  for (const key of ['name', 'short_name', 'description', 'objective', 'icon', 'accent_color', 'soft_color', 'cover_url']) {
    if (body[key] === undefined) continue
    if (body[key] !== null && typeof body[key] !== 'string') throw badRequest(`${key} must be text`)
    patch[key] = body[key]
  }
  if (body.tags !== undefined) {
    if (!Array.isArray(body.tags) || body.tags.some((t) => typeof t !== 'string')) throw badRequest('tags must be a list of text')
    patch.tags = body.tags
  }
  if (body.status !== undefined) {
    if (!isAdmin(db, me)) throw forbidden('Only a platform admin can suspend or archive a guild')
    patch.status = body.status
  }
  const unknown = Object.keys(body).filter((k) => !(k in patch))
  if (unknown.length) throw badRequest(`Unknown or read-only fields: ${unknown.join(', ')}`)
  return db.update('guilds', g, patch)
}

// ------------------------------------------------------------ membership
export function joinGuild(db: Db, me: string, guildId: string): GuildMembership {
  const guild = requireGuild(db, guildId)
  if (guild.status !== 'ACTIVE') throw conflict('This guild is not open for new members')
  const existing = db.get('guild_memberships', guildId, me)
  if (existing && active(existing)) throw conflict('You are already a member of this guild')
  const row = existing
    ? db.update('guild_memberships', existing, { status: 'ACTIVE', role_code: 'MEMBER', joined_at: nowIso(), left_at: null })
    : db.insert('guild_memberships', { guild_id: guildId, employee_id: me, role_code: 'MEMBER', status: 'ACTIVE', joined_at: nowIso(), left_at: null })
  const event = recordEvent(db, { employeeId: me, type: 'GUILD_JOINED', module: 'Guilds', entityType: 'guild', entityId: guildId, guildId, outcome: 'Success' })
  notify(db, me, 'GUILD', 'Guild membership confirmed', `Welcome to ${guild.name}. Your next opportunity is waiting.`, `/guilds/${guildId}/overview`, event.id)
  return row as unknown as GuildMembership
}

/** Leaving keeps the history and the XP: the row stays, with status LEFT. */
export function leaveGuild(db: Db, me: string, guildId: string): GuildMembership {
  requireGuild(db, guildId)
  const m = db.get('guild_memberships', guildId, me)
  if (!m || !active(m)) throw conflict('You are not a member of this guild')
  const row = db.update('guild_memberships', m, { status: 'LEFT', role_code: 'MEMBER', left_at: nowIso() })
  recordEvent(db, { employeeId: me, type: 'GUILD_LEFT', module: 'Guilds', entityType: 'guild', entityId: guildId, guildId, outcome: 'Left' })
  return row as unknown as GuildMembership
}

export function members(db: Db, guildId: string): GuildMember[] {
  requireGuild(db, guildId)
  const order: Record<string, number> = { CAPTAIN: 0, CO_CAPTAIN: 1, DRIVER: 2, MEMBER: 3 }
  return db
    .find('guild_memberships', (m) => m.guild_id === guildId && active(m))
    .map((m) => ({ ...(m as unknown as GuildMembership), employee: publicEmployee(requireEmployee(db, m.employee_id as string)) }))
    .sort((a, b) => order[a.role_code] - order[b.role_code] || a.employee.full_name.localeCompare(b.employee.full_name))
}

export function setMemberRole(db: Db, me: string, guildId: string, employeeId: string, role: unknown): GuildMembership {
  requireGuild(db, guildId)
  if (!GUILD_ROLES.includes(role as GuildRole)) throw badRequest(`role_code must be one of ${GUILD_ROLES.join(', ')}`)
  const m = db.get('guild_memberships', guildId, employeeId)
  if (!m || !active(m)) throw notFound('That member')
  if (!canManageGuild(db, guildId, me)) throw forbidden('Only a captain, co-captain or admin can change roles')
  if ((role === 'CAPTAIN' || m.role_code === 'CAPTAIN') && !isAdmin(db, me) && me !== employeeId && db.get('guild_memberships', guildId, me)?.role_code !== 'CAPTAIN') {
    throw forbidden('Only the captain or an admin can change the captain')
  }
  return db.update('guild_memberships', m, { role_code: role }) as unknown as GuildMembership
}

// ------------------------------------------------------------ chapters and squads
function groupItem(db: Db, g: Row): GuildGroup {
  return { ...(g as unknown as GuildGroup), member_count: db.find('guild_group_members', (m) => m.group_id === g.id).length }
}
export function groups(db: Db, guildId: string): GuildGroup[] {
  requireGuild(db, guildId)
  return db.find('guild_groups', (g) => g.guild_id === guildId).map((g) => groupItem(db, g))
}
export function createGroup(db: Db, me: string, guildId: string, body: Record<string, unknown>): GuildGroup {
  requireGuild(db, guildId)
  if (!canManageGuild(db, guildId, me)) throw forbidden('Only a captain, co-captain or admin can create a chapter or squad')
  const name = typeof body.name === 'string' ? body.name.trim() : ''
  if (!name) throw badRequest('name is required')
  const row = db.insert('guild_groups', {
    id: `group-${newId()}`, guild_id: guildId, name, group_type: body.group_type,
    location: body.location ?? null, objective: body.objective ?? null, lead_id: body.lead_id ?? null,
    starts_at: body.starts_at ?? null, ends_at: body.ends_at ?? null,
  })
  return groupItem(db, row)
}
export function groupMembers(db: Db, groupId: string) {
  const g = db.get('guild_groups', groupId)
  if (!g) throw notFound(`Group ${groupId}`)
  return db.find('guild_group_members', (m) => m.group_id === groupId).map((m) => ({
    group_id: groupId, guild_id: g.guild_id as string, employee_id: m.employee_id as string, joined_at: m.joined_at as string,
    employee: publicEmployee(requireEmployee(db, m.employee_id as string)),
  }))
}
export function joinGroup(db: Db, me: string, groupId: string) {
  const g = db.get('guild_groups', groupId)
  if (!g) throw notFound(`Group ${groupId}`)
  const m = db.get('guild_memberships', g.guild_id, me)
  if (!m || !active(m)) throw forbidden('Join the guild first')
  db.insert('guild_group_members', { group_id: groupId, guild_id: g.guild_id, employee_id: me, joined_at: nowIso() })
  return groupMembers(db, groupId).find((x) => x.employee_id === me)!
}
export function leaveGroup(db: Db, me: string, groupId: string): void {
  const row = db.get('guild_group_members', groupId, me)
  if (!row) throw notFound('Your membership of that group')
  db.remove('guild_group_members', row)
}

// ------------------------------------------------------------ proposals
const CATEGORIES = ['TECHNOLOGY', 'PROFESSIONAL', 'SPORTS', 'CREATIVE', 'GAMING', 'SOCIAL']
export function createProposal(db: Db, me: string, body: Record<string, unknown>): GuildProposal {
  const name = typeof body.name === 'string' ? body.name.trim() : ''
  if (!name) throw badRequest('name is required')
  if (!CATEGORIES.includes(body.category_code as string)) throw badRequest(`category_code must be one of ${CATEGORIES.join(', ')}`)
  for (const key of ['description', 'objective', 'expected_activities', 'proposed_captain_id']) {
    if (body[key] !== undefined && body[key] !== null && typeof body[key] !== 'string') throw badRequest(`${key} must be text`)
  }
  return db.insert('guild_proposals', {
    id: `proposal-${newId()}`, proposed_by: me, name, category_code: body.category_code,
    description: body.description ?? null, objective: body.objective ?? null, expected_activities: body.expected_activities ?? null,
    proposed_captain_id: body.proposed_captain_id ?? null, status: 'PENDING_APPROVAL',
    reviewed_by: null, reviewed_at: null, created_guild_id: null, created_at: nowIso(),
  }) as unknown as GuildProposal
}

export function listProposals(db: Db, me: string): GuildProposal[] {
  const all = isAdmin(db, me)
  return (db.find('guild_proposals', (p) => all || p.proposed_by === me) as unknown as GuildProposal[]).sort((a, b) => b.created_at.localeCompare(a.created_at))
}

/** Approving creates the guild, with the proposed captain (or the proposer) as CAPTAIN. */
export function reviewProposal(db: Db, me: string, id: string, decision: unknown): GuildProposal {
  if (!isAdmin(db, me)) throw forbidden('Only a platform admin can review proposals')
  if (decision !== 'APPROVED' && decision !== 'REJECTED') throw badRequest('decision must be APPROVED or REJECTED')
  const p = db.get('guild_proposals', id)
  if (!p) throw notFound(`Proposal ${id}`)
  if (p.status !== 'PENDING_APPROVAL') throw conflict(`This proposal is already ${String(p.status).toLowerCase()}`)
  let created: string | null = null
  if (decision === 'APPROVED') {
    const guild = db.insert('guilds', {
      id: `guild-${newId()}`, name: p.name, short_name: p.name, category_code: p.category_code, description: p.description,
      objective: p.objective, icon: null, accent_color: null, soft_color: null, cover_url: null, tags: [],
      status: 'ACTIVE', created_by: p.proposed_by, created_at: nowIso(),
    })
    created = guild.id as string
    const captain = (p.proposed_captain_id as string | null) ?? (p.proposed_by as string)
    db.insert('guild_memberships', { guild_id: created, employee_id: captain, role_code: 'CAPTAIN', status: 'ACTIVE', joined_at: nowIso(), left_at: null })
    notify(db, p.proposed_by as string, 'GUILD', 'Your guild was approved', String(p.name), `/guilds/${created}/overview`)
  }
  return db.update('guild_proposals', p, {
    status: decision, reviewed_by: me, reviewed_at: nowIso(), created_guild_id: created,
  }) as unknown as GuildProposal
}

export { canRunGuild }
