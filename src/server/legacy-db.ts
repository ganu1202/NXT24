import fs from 'node:fs'
import path from 'node:path'
import { initialState, hydrateState, prototypeStore, type PrototypeState } from '../growsphere/store'

// JSON file storage. Swap these two functions for a real database later.
const FILE = path.join(process.cwd(), 'data', 'db.json')

export function readState(): PrototypeState {
  try {
    return hydrateState(JSON.parse(fs.readFileSync(FILE, 'utf-8')))
  } catch {
    return structuredClone(initialState)
  }
}

export function writeState(state: PrototypeState): void {
  fs.mkdirSync(path.dirname(FILE), { recursive: true })
  const tmp = `${FILE}.tmp`
  fs.writeFileSync(tmp, JSON.stringify(state, null, 2))
  fs.renameSync(tmp, FILE)
}

export function isState(value: unknown): value is PrototypeState {
  const v = value as Partial<PrototypeState> | null
  return (
    !!v &&
    typeof v === 'object' &&
    Array.isArray(v.membershipIds) &&
    Array.isArray(v.events) &&
    Array.isArray(v.notifications) &&
    Array.isArray(v.xpTransactions) &&
    typeof v.profile === 'object'
  )
}

/**
 * Runs `fn` against the saved state. Anything `fn` changes through
 * prototypeStore (for example the GrowSphere actions) is written back to the file.
 */
export function withStore<T>(fn: (state: PrototypeState) => T): T {
  prototypeStore.replace(readState())
  prototypeStore.setPersist(writeState)
  try {
    return fn(prototypeStore.get())
  } finally {
    prototypeStore.setPersist(null)
  }
}
