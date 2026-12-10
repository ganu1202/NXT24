'use client'
// Purpose: bottom tabs on phones (thumb reach); hidden from md up where TopNav shows the same links.
import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { Chat, Gift, Home, Search, UserMultiple, type CarbonIconType } from '@carbon/icons-react'
import { cn } from 'cn'
import { routes } from '@/routes'
import { isActivePath } from '@/lib/isActivePath'

const tabs: { href: string; label: string; icon: CarbonIconType }[] = [
  { href: routes.home, label: 'Home', icon: Home },
  { href: routes.discover, label: 'Discover', icon: Search },
  { href: routes.myGuilds, label: 'My Guilds', icon: UserMultiple },
  { href: routes.rewards, label: 'Rewards', icon: Gift },
  { href: routes.companion, label: 'Companion', icon: Chat },
]

export function MobileTabBar() {
  const pathname = usePathname()

  return (
    <nav
      aria-label="Main tabs"
      className="fixed inset-x-0 bottom-0 z-40 border-t border-border bg-background/95 pb-[env(safe-area-inset-bottom)] backdrop-blur md:hidden"
    >
      <ul className="grid grid-cols-5">
        {tabs.map(({ href, label, icon: Icon }) => {
          const active = isActivePath(pathname, href)
          return (
            <li key={href}>
              <Link
                href={href}
                aria-current={active ? 'page' : undefined}
                className={cn(
                  'flex min-h-14 flex-col items-center justify-center gap-0.5 text-[11px] text-muted-foreground',
                  active && 'text-primary',
                )}
              >
                <Icon size={20} aria-hidden="true" />
                {label}
              </Link>
            </li>
          )
        })}
      </ul>
    </nav>
  )
}
