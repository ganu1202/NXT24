'use client'
// Purpose: DEMO ONLY. Switches the synthetic persona; there is no real sign-in or authorisation.
import { useSession, type Role, type WorkMode } from '@/session/sessionStore'
import { StatusBadge } from '@/components/shared/StatusBadge'

const workModes: WorkMode[] = ['remote', 'office']
const roles: Role[] = ['member', 'captain', 'evaluator']

const selectClass =
  'h-11 w-full rounded-md border border-input bg-input/30 px-2 text-sm capitalize focus-visible:outline-2 focus-visible:outline-ring md:h-9'

export function PersonaSwitcher() {
  const { workMode, role, setWorkMode, setRole } = useSession()

  return (
    <fieldset className="flex flex-col gap-3 rounded-lg border border-border p-3">
      <legend className="flex items-center gap-2 px-1 text-sm font-medium">
        Demo persona <StatusBadge status="SIMULATED" />
      </legend>
      <label className="flex flex-col gap-1 text-sm">
        Work mode
        <select className={selectClass} value={workMode} onChange={(e) => setWorkMode(e.target.value as WorkMode)}>
          {workModes.map((m) => (
            <option key={m} value={m}>{m}</option>
          ))}
        </select>
      </label>
      <label className="flex flex-col gap-1 text-sm">
        Role
        <select className={selectClass} value={role} onChange={(e) => setRole(e.target.value as Role)}>
          {roles.map((r) => (
            <option key={r} value={r}>{r}</option>
          ))}
        </select>
      </label>
    </fieldset>
  )
}
