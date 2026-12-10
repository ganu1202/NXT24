'use client'
// Purpose: browser-side providers shared by every page (data cache and motion settings).

import type { ReactNode } from 'react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { MotionConfig } from 'motion/react'

let browserQueryClient: QueryClient | undefined

// A fresh client per server render keeps requests isolated; the browser reuses one so the cache survives navigation.
function getQueryClient() {
  if (typeof window === 'undefined') return new QueryClient()
  browserQueryClient ??= new QueryClient()
  return browserQueryClient
}

export function Providers({ children }: { children: ReactNode }) {
  return (
    <QueryClientProvider client={getQueryClient()}>
      {/* "user" respects the OS reduced-motion setting for every motion component. */}
      <MotionConfig reducedMotion="user">{children}</MotionConfig>
    </QueryClientProvider>
  )
}
