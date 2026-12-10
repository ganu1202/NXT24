// Purpose: /guilds/<id> has no content of its own; send people to the Overview tab.
import { redirect } from 'next/navigation'
import { routes } from '@/routes'

export default async function Page({ params }: PageProps<'/guilds/[guildId]'>) {
  const { guildId } = await params
  redirect(routes.guild(guildId).tab('overview'))
}
