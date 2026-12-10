// Purpose: route entry for the Innovation tab. Every Guild has it (fixed modules); POCs are outside this prototype.
import { EmptyState } from '@/components/shared/EmptyState'

export default function Page() {
  return (
    <EmptyState
      title="No ideas or POCs yet"
      message="Members will be able to post ideas, form teams and track milestones here. This module is not part of the prototype."
    />
  )
}
