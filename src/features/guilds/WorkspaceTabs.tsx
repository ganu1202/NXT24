'use client'
// Purpose: the same 8 tabs for every Guild (spec: fixed modules). Links, because each tab is its own URL;
// the row scrolls sideways on phones instead of wrapping.
import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { cn } from 'cn'
import { routes, workspaceTabs, type WorkspaceTab } from '@/routes'
import { isActivePath } from '@/lib/isActivePath'

const labels: Record<WorkspaceTab, string> = {
  overview: 'Overview',
  community: 'Community',
  learning: 'Learning',
  activities: 'Activities',
  challenges: 'Challenges',
  innovation: 'Innovation',
  achievements: 'Achievements',
  manage: 'Manage',
}

export function WorkspaceTabs({ guildId }: { guildId: string }) {
  const pathname = usePathname()

  return (
    <nav aria-label="Guild sections" className="-mx-4 border-b border-border px-4">
      <ul className="flex snap-x gap-1 overflow-x-auto [scrollbar-width:thin]">
        {workspaceTabs.map((tab) => {
          const href = routes.guild(guildId).tab(tab)
          const active = isActivePath(pathname, href)
          return (
            <li key={tab} className="snap-start">
              <Link
                href={href}
                aria-current={active ? 'page' : undefined}
                className={cn(
                  'flex min-h-11 items-center border-b-2 border-transparent px-3 text-sm whitespace-nowrap text-muted-foreground hover:text-foreground',
                  active && 'border-primary text-foreground',
                )}
              >
                {labels[tab]}
              </Link>
            </li>
          )
        })}
      </ul>
    </nav>
  )
}
