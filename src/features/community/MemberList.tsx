// Purpose: Guild members as public profiles. People who hid themselves are already excluded by the API,
// and hidden fields (location, interests) are absent, so nothing private can render here.
import type { PublicEmployee } from '@/api/client'
import { ErrorState } from '@/components/shared/ErrorState'
import { LoadingState } from '@/components/shared/LoadingState'

type MemberListProps = { members: PublicEmployee[]; isLoading: boolean; error: unknown; onRetry: () => void }

export function MemberList({ members, isLoading, error, onRetry }: MemberListProps) {
  return (
    <section aria-labelledby="members-heading" className="flex flex-col gap-3">
      <h2 id="members-heading" className="text-lg font-semibold">Members</h2>
      {isLoading ? (
        <LoadingState label="Loading members" rows={1} />
      ) : error ? (
        <ErrorState message="Members could not load." onRetry={onRetry} />
      ) : members.length === 0 ? (
        <p className="text-muted-foreground">No members are showing in the list right now.</p>
      ) : (
        <ul className="grid gap-2 sm:grid-cols-2">
          {members.map((m) => (
            <li key={m.id} className="rounded-lg bg-surface p-3 ring-1 ring-border">
              <p className="font-medium">{m.displayName}</p>
              {m.location && <p className="text-sm text-muted-foreground">{m.location}</p>}
              {m.interests && m.interests.length > 0 && (
                <p className="mt-1 text-xs text-muted-foreground">Interests: {m.interests.map((i) => i.replace('-', ' ')).join(', ')}</p>
              )}
            </li>
          ))}
        </ul>
      )}
      <p className="text-xs text-muted-foreground">Only people who chose to appear are listed. Change yours in Profile &amp; privacy.</p>
    </section>
  )
}
