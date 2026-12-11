import type { Db, Row } from '../db/engine'
import { forbidden, notFound, badRequest } from '../http'
import { isAdmin, newId, nowIso, publicEmployee, requireEmployee, rolesOf } from './identity'

export { newId, nowIso, isAdmin }

/** Public fields of an employee, by id. */
export const pub = (db: Db, id: string) => publicEmployee(requireEmployee(db, id))

/** Row by primary key, or a 404 naming what was not found. */
export function must(db: Db, table: string, id: string, label: string): Row {
  const row = db.get(table, id)
  if (!row) throw notFound(`${label} ${id}`)
  return row
}

const cmp = (a: unknown, b: unknown) => (typeof a === 'number' && typeof b === 'number' ? a - b : String(a ?? '').localeCompare(String(b ?? '')))
export const newest = (rows: Row[], col = 'created_at') => [...rows].sort((a, b) => cmp(b[col], a[col]))
export const oldest = (rows: Row[], col = 'created_at') => [...rows].sort((a, b) => cmp(a[col], b[col]))

export function requireMember(db: Db, guildId: string, me: string): void {
  const m = db.get('guild_memberships', guildId, me)
  if (!m || m.status !== 'ACTIVE') throw forbidden('Join this guild first')
}

export const isMember = (db: Db, guildId: string, me: string) => {
  const m = db.get('guild_memberships', guildId, me)
  return !!m && m.status === 'ACTIVE'
}

/** Insights and budgets are for PLATFORM_ADMIN and BUSINESS_VIEWER only. */
export function requireStaff(db: Db, me: string): void {
  const roles = rolesOf(db, me)
  if (!roles.includes('PLATFORM_ADMIN') && !roles.includes('BUSINESS_VIEWER')) throw forbidden('This is only for admins and business viewers')
}

export const contains = (haystack: unknown, needle: string | null) => !needle || String(haystack ?? '').toLowerCase().includes(needle.toLowerCase())
export const hasTag = (tags: unknown, tag: string | null) => !tag || (Array.isArray(tags) && tags.some((t) => String(t).toLowerCase() === tag.toLowerCase()))

/** A required, non-empty string from a request body. */
export function text(body: Record<string, unknown>, key: string): string {
  const v = body[key]
  if (typeof v !== 'string' || !v.trim()) throw badRequest(`${key} is required`)
  return v
}
export function optText(body: Record<string, unknown>, key: string): string | null {
  const v = body[key]
  if (v === undefined || v === null) return null
  if (typeof v !== 'string') throw badRequest(`${key} must be a string`)
  return v
}
export function optNumber(body: Record<string, unknown>, key: string): number | null {
  const v = body[key]
  if (v === undefined || v === null) return null
  if (typeof v !== 'number' || !Number.isFinite(v)) throw badRequest(`${key} must be a number`)
  return v
}
export function optTime(body: Record<string, unknown>, key: string): string | null {
  const v = body[key]
  if (v === undefined || v === null) return null
  if (typeof v !== 'string' || Number.isNaN(Date.parse(v))) throw badRequest(`${key} must be an ISO 8601 date and time`)
  return new Date(v).toISOString()
}
export function optList(body: Record<string, unknown>, key: string): string[] {
  const v = body[key]
  if (v === undefined || v === null) return []
  if (!Array.isArray(v) || v.some((x) => typeof x !== 'string')) throw badRequest(`${key} must be a list of strings`)
  return v as string[]
}
export function oneOfValue<T extends string>(value: unknown, key: string, allowed: readonly T[]): T {
  if (typeof value !== 'string' || !allowed.includes(value as T)) throw badRequest(`${key} must be one of ${allowed.join(', ')}`)
  return value as T
}
