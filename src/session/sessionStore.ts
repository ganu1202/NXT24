// Purpose: the demo persona (work mode + role). The only Zustand store; all domain data lives in the mock API.
import { create } from 'zustand'
import { persist } from 'zustand/middleware'

export type WorkMode = 'remote' | 'office'
export type Role = 'member' | 'captain' | 'evaluator'

type SessionState = {
  workMode: WorkMode
  role: Role
  setWorkMode: (workMode: WorkMode) => void
  setRole: (role: Role) => void
}

export const useSession = create<SessionState>()(
  persist(
    (set) => ({
      workMode: 'remote',
      role: 'member',
      setWorkMode: (workMode) => set({ workMode }),
      setRole: (role) => set({ role }),
    }),
    // skipHydration: the server render always uses the defaults; Providers rehydrates in the browser
    // so the first client render matches the server HTML.
    { name: 'guilds-session', skipHydration: true },
  ),
)

/** Each persona is one synthetic employee in the seed data, e.g. "emp-remote-member". */
export function personaEmployeeId(workMode: WorkMode, role: Role) {
  return `emp-${workMode}-${role}`
}

/** The employee id of the current demo persona. */
export function usePersonaId() {
  return useSession((s) => personaEmployeeId(s.workMode, s.role))
}
