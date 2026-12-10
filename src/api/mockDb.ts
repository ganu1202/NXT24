// Purpose: SIMULATED backend storage. Keeps demo data in localStorage so it survives reloads;
// only client.ts may touch it, so swapping in a real API later changes one file.
import type { Answer, Employee, GuildEvent, LedgerEntry, Membership, Question, QuizAttempt, Vote } from './types'
import { buildSeedEvents, seedEmployees, seedMemberships } from './seed'
import { seedAnswers, seedQuestions } from './seedCommunity'

export type Dismissal = { employeeId: string; guildId: string }

export type DbState = {
  employees: Employee[]
  memberships: Membership[]
  events: GuildEvent[]
  dismissals: Dismissal[]
  attempts: QuizAttempt[]
  /** Append-only points ledger (XP and RP), one per employee+Guild pair when filtered. */
  ledger: LedgerEntry[]
  questions: Question[]
  answers: Answer[]
  votes: Vote[]
}

// Bump when the stored shape changes so old browser data is replaced instead of crashing.
const STORAGE_KEY = 'guilds-db-v3'

function seedState(): DbState {
  return {
    employees: structuredClone(seedEmployees),
    memberships: structuredClone(seedMemberships),
    events: buildSeedEvents(new Date()),
    dismissals: [],
    attempts: [],
    ledger: [],
    questions: structuredClone(seedQuestions),
    answers: structuredClone(seedAnswers),
    votes: [],
  }
}

let memory: DbState | undefined

export function readDb(): DbState {
  if (memory) return memory
  const saved = typeof localStorage === 'undefined' ? null : localStorage.getItem(STORAGE_KEY)
  memory = saved ? (JSON.parse(saved) as DbState) : seedState()
  return memory
}

/** Applies a change and saves it. Callers return new arrays/objects instead of mutating. */
export function writeDb(change: (state: DbState) => DbState): DbState {
  memory = change(readDb())
  if (typeof localStorage !== 'undefined') localStorage.setItem(STORAGE_KEY, JSON.stringify(memory))
  return memory
}

/** Test and demo helper: back to the original seed. */
export function resetDb() {
  memory = undefined
  if (typeof localStorage !== 'undefined') localStorage.removeItem(STORAGE_KEY)
}

/** A short random delay so loading states are visible and realistic in the demo. */
export function simulateLatency(ms = 150 + Math.random() * 250) {
  return new Promise((resolve) => setTimeout(resolve, ms))
}
