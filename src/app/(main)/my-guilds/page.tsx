// Purpose: route entry for /my-guilds; the Discover page limited to Guilds I have joined.
import { DiscoverPage } from '@/features/guilds/DiscoverPage'

export default function Page() {
  return <DiscoverPage scope="mine" />
}
