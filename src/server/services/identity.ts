import type { Db, Row } from '../db/engine'
import type { EmployeePublic, Me, RoleCode } from '../contract'
import { badRequest, forbidden, notFound } from '../http'

export const nowIso = () => new Date().toISOString()
export const newId = () => crypto.randomUUID()
export const includesText = (haystack: unknown, needle: string | null) =>
  !needle || String(haystack ?? '').toLowerCase().includes(needle.toLowerCase())

export function requireEmployee(db: Db, id: string): Row {
  const row = db.get('employees', id)
  if (!row) throw notFound(`Employee ${id}`)
  return row
}

export const rolesOf = (db: Db, id: string) =>
  db.find('employee_roles', (r) => r.employee_id === id).map((r) => r.role_code as RoleCode)
export const isAdmin = (db: Db, id: string) => rolesOf(db, id).includes('PLATFORM_ADMIN')

/** The caller's role in a guild, or null when they are not an ACTIVE member. */
export function guildRole(db: Db, guildId: string, employeeId: string): string | null {
  const m = db.get('guild_memberships', guildId, employeeId)
  return m && m.status === 'ACTIVE' ? (m.role_code as string) : null
}
export const canManageGuild = (db: Db, guildId: string, id: string) =>
  isAdmin(db, id) || ['CAPTAIN', 'CO_CAPTAIN'].includes(guildRole(db, guildId, id) ?? '')
export const canRunGuild = (db: Db, guildId: string, id: string) =>
  canManageGuild(db, guildId, id) || guildRole(db, guildId, id) === 'DRIVER'

export function publicEmployee(row: Row): EmployeePublic {
  return {
    id: row.id as string,
    full_name: row.full_name as string,
    first_name: (row.first_name as string | null) ?? null,
    job_title: (row.job_title as string | null) ?? null,
    team: (row.team as string | null) ?? null,
    community_id: (row.community_id as string | null) ?? null,
    avatar_url: (row.avatar_url as string | null) ?? null,
  }
}

export function me(db: Db, id: string): Me {
  const employee = requireEmployee(db, id)
  const profile = db.get('employee_profiles', id)
  if (!profile) throw notFound(`Profile of ${id}`)
  return { ...(employee as unknown as Me), profile: profile as unknown as Me['profile'], roles: rolesOf(db, id) }
}

const PROFILE_TEXT = ['introduction', 'learning_aspirations', 'participation_mode', 'availability', 'profile_visibility'] as const
const PROFILE_LISTS = ['interests', 'skills'] as const
const PROFILE_FLAGS = ['mentor_discovery', 'matching_consent', 'achievement_visibility', 'leaderboard_visibility', 'ai_personalisation'] as const

export function updateProfile(db: Db, id: string, body: Record<string, unknown>) {
  const profile = db.get('employee_profiles', id)
  if (!profile) throw notFound(`Profile of ${id}`)
  const patch: Row = {}
  for (const key of PROFILE_TEXT) {
    if (body[key] === undefined) continue
    if (body[key] !== null && typeof body[key] !== 'string') throw badRequest(`${key} must be text`)
    patch[key] = body[key]
  }
  for (const key of PROFILE_LISTS) {
    if (body[key] === undefined) continue
    const v = body[key]
    if (!Array.isArray(v) || v.some((x) => typeof x !== 'string')) throw badRequest(`${key} must be a list of text`)
    patch[key] = v
  }
  for (const key of PROFILE_FLAGS) {
    if (body[key] === undefined) continue
    if (typeof body[key] !== 'boolean') throw badRequest(`${key} must be true or false`)
    patch[key] = body[key]
  }
  if (body.notification_preferences !== undefined) {
    const v = body.notification_preferences
    if (!v || typeof v !== 'object' || Array.isArray(v)) throw badRequest('notification_preferences must be an object')
    patch.notification_preferences = v
  }
  const unknown = Object.keys(body).filter((k) => !(k in patch))
  if (unknown.length) throw badRequest(`Unknown or read-only fields: ${unknown.join(', ')}`)
  patch.updated_at = nowIso()
  return db.update('employee_profiles', profile, patch)
}

export function setRoles(db: Db, caller: string, target: string, codes: unknown) {
  if (!isAdmin(db, caller)) throw forbidden('Only a platform admin can change roles')
  requireEmployee(db, target)
  const valid: RoleCode[] = ['EMPLOYEE', 'PLATFORM_ADMIN', 'BUSINESS_VIEWER', 'DEMO_FACILITATOR']
  if (!Array.isArray(codes) || codes.some((c) => !valid.includes(c as RoleCode))) {
    throw badRequest(`role_codes must be a list of: ${valid.join(', ')}`)
  }
  const wanted = [...new Set(codes as RoleCode[])]
  if (!wanted.length) throw badRequest('An employee needs at least one role')
  if (target === caller && !wanted.includes('PLATFORM_ADMIN')) throw badRequest('You cannot remove your own admin role')
  for (const row of db.find('employee_roles', (r) => r.employee_id === target)) db.remove('employee_roles', row)
  for (const role_code of wanted) db.insert('employee_roles', { employee_id: target, role_code })
  return wanted.map((role_code) => ({ employee_id: target, role_code }))
}
