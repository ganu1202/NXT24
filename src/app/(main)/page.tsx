// Purpose: route entry for "/". Placeholder until HomePage is approved and built.
import { PageHeader } from '@/components/shared/PageHeader'
import { EmptyState } from '@/components/shared/EmptyState'
import { routes } from '@/routes'

export default function Page() {
  return (
    <>
      <PageHeader title="Guilds" description="Discover, learn, connect, contribute, earn." />
      <EmptyState
        title="Home is next"
        message="The app shell is ready. Home is built after its component table is approved."
        action={{ label: 'Propose a Guild', href: routes.newRequest }}
      />
    </>
  )
}
