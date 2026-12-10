// Purpose: friendly 404 for unknown URLs, using the shared empty-state look.
import { EmptyState } from '@/components/shared/EmptyState'
import { routes } from '@/routes'

export default function NotFound() {
  return (
    <main className="mx-auto w-full max-w-3xl p-6">
      <EmptyState
        title="Page not found"
        message="This page does not exist. It may have moved, or the link may be wrong."
        action={{ label: 'Go home', href: routes.home }}
      />
    </main>
  )
}
