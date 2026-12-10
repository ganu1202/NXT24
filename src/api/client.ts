// Purpose: the typed API the app calls. Everything is async like a real backend; most calls are
// SIMULATED against mockDb, while guild requests go to the real /api/guild-requests route.
import { z } from 'zod'
import { guildRequestSchema } from './schemas'
import type { Employee, Guild, GuildEvent, GuildRequest, Membership } from './types'
import { seedGuilds } from './seed'
import { readDb, simulateLatency, writeDb } from './mockDb'

export async function listSeedGuilds(): Promise<Guild[]> {
  await simulateLatency()
  return seedGuilds
}

export async function listAllMemberships(): Promise<Membership[]> {
  await simulateLatency()
  return readDb().memberships
}

/** Open membership: joins immediately. Idempotent, so a double click or retry still leaves one membership. */
export async function joinGuild(employeeId: string, guildId: string): Promise<void> {
  await simulateLatency()
  writeDb((state) =>
    state.memberships.some((m) => m.employeeId === employeeId && m.guildId === guildId)
      ? state
      : { ...state, memberships: [...state.memberships, { employeeId, guildId, joinedAt: new Date().toISOString() }] },
  )
}

/** Leaving removes access only; points and contributions stay in the ledger (spec GLD-04-FR-001). */
export async function leaveGuild(employeeId: string, guildId: string): Promise<void> {
  await simulateLatency()
  writeDb((state) => ({
    ...state,
    memberships: state.memberships.filter((m) => !(m.employeeId === employeeId && m.guildId === guildId)),
  }))
}

export async function getProfile(employeeId: string): Promise<Employee> {
  await simulateLatency()
  const employee = readDb().employees.find((e) => e.id === employeeId)
  if (!employee) throw new Error(`Unknown employee ${employeeId}`)
  return employee
}

/** What other people may see about an employee: hidden profile fields are removed here, at the source. */
export type PublicEmployee = { id: string; displayName: string; location?: string; interests?: string[] }

export function toPublic(e: Employee): PublicEmployee {
  return {
    id: e.id,
    displayName: e.displayName,
    location: e.privacy.showLocation ? e.location : undefined,
    interests: e.privacy.showInterests ? e.interests : undefined,
  }
}

export async function listEmployeesPublic(ids: string[]): Promise<PublicEmployee[]> {
  await simulateLatency()
  return readDb().employees.filter((e) => ids.includes(e.id)).map(toPublic)
}

export async function listEvents(): Promise<GuildEvent[]> {
  await simulateLatency()
  return readDb().events
}

export async function listDismissedGuildIds(employeeId: string): Promise<string[]> {
  await simulateLatency()
  return readDb().dismissals.filter((d) => d.employeeId === employeeId).map((d) => d.guildId)
}

/** Idempotent: dismissing twice stores one dismissal. */
export async function dismissRecommendation(employeeId: string, guildId: string): Promise<void> {
  await simulateLatency()
  writeDb((state) =>
    state.dismissals.some((d) => d.employeeId === employeeId && d.guildId === guildId)
      ? state
      : { ...state, dismissals: [...state.dismissals, { employeeId, guildId }] },
  )
}

export async function listGuildRequests(): Promise<GuildRequest[]> {
  const response = await fetch('/api/guild-requests', { cache: 'no-store' })
  if (!response.ok) throw new Error(`Could not load Guild requests (${response.status})`)
  return z.array(guildRequestSchema).parse(await response.json())
}
