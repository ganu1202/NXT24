'use client'
// Purpose: top bar on every page. Desktop shows the main links; phones keep only the logo and the
// avatar menu, because the bottom tab bar carries the main links there.
import { useState } from 'react'
import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { UserAvatar } from '@carbon/icons-react'
import { cn } from 'cn'
import { routes } from '@/routes'
import { isActivePath } from '@/lib/isActivePath'
import { Button } from '@/components/ui/button'
import { BottomSheet } from './BottomSheet'
import { PersonaSwitcher } from './PersonaSwitcher'

const links = [
  { href: routes.home, label: 'Home' },
  { href: routes.discover, label: 'Discover' },
  { href: routes.myGuilds, label: 'My Guilds' },
  { href: routes.office, label: '3D Office' },
  { href: routes.rewards, label: 'Rewards' },
  { href: routes.companion, label: 'Companion' },
]

const menuLinks = [
  { href: routes.profile, label: 'Profile & privacy' },
  { href: routes.requests, label: 'My Guild requests' },
  { href: routes.newRequest, label: 'Propose a Guild' },
]

export function TopNav() {
  const pathname = usePathname()
  const [menuOpen, setMenuOpen] = useState(false)

  return (
    <header className="sticky top-0 z-40 border-b border-border bg-background/90 pt-[env(safe-area-inset-top)] backdrop-blur">
      <nav aria-label="Main" className="mx-auto flex h-14 max-w-6xl items-center gap-4 px-4">
        <Link href={routes.home} className="text-lg font-bold tracking-tight">
          Guilds
        </Link>
        <ul className="hidden flex-1 items-center gap-1 md:flex">
          {links.map((link) => {
            const active = isActivePath(pathname, link.href)
            return (
              <li key={link.href}>
                <Link
                  href={link.href}
                  aria-current={active ? 'page' : undefined}
                  className={cn(
                    'rounded-md px-3 py-2 text-sm text-muted-foreground hover:text-foreground',
                    active && 'bg-elevated text-foreground',
                  )}
                >
                  {link.label}
                </Link>
              </li>
            )
          })}
        </ul>
        <Button variant="ghost" size="icon" className="ml-auto md:ml-0" onClick={() => setMenuOpen(true)}>
          <UserAvatar size={24} aria-hidden="true" />
          <span className="sr-only">Open account menu</span>
        </Button>
      </nav>
      <BottomSheet open={menuOpen} title="Account" onClose={() => setMenuOpen(false)}>
        <ul className="mb-4 flex flex-col gap-1">
          {menuLinks.map((link) => (
            <li key={link.href}>
              <Link
                href={link.href}
                onClick={() => setMenuOpen(false)}
                className="flex min-h-11 items-center rounded-md px-3 hover:bg-elevated"
              >
                {link.label}
              </Link>
            </li>
          ))}
        </ul>
        <PersonaSwitcher />
      </BottomSheet>
    </header>
  )
}
