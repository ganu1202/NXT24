// Purpose: route entry for the Manage tab. Kept as an empty state on purpose: the prototype has no
// admin or leadership tools, and no real authorisation.
import { EmptyState } from '@/components/shared/EmptyState'

export default function Page() {
  return (
    <EmptyState
      title="Leadership tools are outside this prototype"
      message="Captains will manage Drivers, policy and aggregate insights here. Nothing on this tab changes data."
    />
  )
}
