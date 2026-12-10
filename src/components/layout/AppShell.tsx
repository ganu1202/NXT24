'use client'
// Purpose: wraps every page except the full-screen /office: skip link, navigation, and a gentle page transition.
import type { ReactNode } from 'react'
import { usePathname } from 'next/navigation'
import { motion } from 'motion/react'
import { TopNav } from './TopNav'
import { MobileTabBar } from './MobileTabBar'

export function AppShell({ children }: { children: ReactNode }) {
  const pathname = usePathname()

  return (
    <div className="flex min-h-full flex-1 flex-col overflow-x-clip">
      <a
        href="#main"
        className="sr-only focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:z-50 focus:rounded-md focus:bg-primary focus:px-3 focus:py-2 focus:text-primary-foreground"
      >
        Skip to content
      </a>
      <TopNav />
      {/* Bottom padding keeps content clear of the fixed mobile tab bar. */}
      <main id="main" className="mx-auto w-full max-w-6xl flex-1 px-4 pt-6 pb-28 md:pb-10">
        {/* Keyed by path so each page fades/slides in; transform + opacity only. */}
        <motion.div
          key={pathname}
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.2, ease: 'easeOut' }}
        >
          {children}
        </motion.div>
      </main>
      <MobileTabBar />
    </div>
  )
}
