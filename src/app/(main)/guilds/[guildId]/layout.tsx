// Purpose: every Guild tab renders inside the workspace shell (header + 8 tabs).
import { GuildWorkspacePage } from '@/features/guilds/GuildWorkspacePage'

export default function GuildLayout({ children }: LayoutProps<'/guilds/[guildId]'>) {
  return <GuildWorkspacePage>{children}</GuildWorkspacePage>
}
