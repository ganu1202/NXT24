'use client'
// Purpose: Home composes the 3D hero, "for you" suggestions and upcoming events. No logic here.
import dynamic from 'next/dynamic'
import Link from 'next/link'
import { Cube } from '@carbon/icons-react'
import { routes } from '@/routes'
import { useDeviceQuality } from '@/three/quality'
import { Button } from '@/components/ui/button'
import { RecommendedGuilds } from './RecommendedGuilds'
import { UpcomingActivities } from './UpcomingActivities'
import { useRecommendations, useUpcomingEvents } from './useHome'

// three.js touches window/WebGL on import, so it loads only in the browser.
const HeroScene = dynamic(() => import('@/three/HeroScene').then((m) => m.HeroScene), { ssr: false })

export function HomePage() {
  const quality = useDeviceQuality()
  const recommendations = useRecommendations()
  const upcoming = useUpcomingEvents()

  return (
    <div className="flex flex-col gap-10">
      <section className="relative isolate overflow-hidden rounded-2xl bg-surface ring-1 ring-border">
        <div aria-hidden="true" className="absolute inset-0 -z-10 bg-[radial-gradient(ellipse_at_top_right,var(--g-elevated),transparent_70%)]" />
        {quality && !quality.useFallback && (
          <div className="absolute inset-0 -z-10 opacity-80">
            <HeroScene orbCount={quality.orbCount} maxDpr={quality.maxDpr} />
          </div>
        )}
        <div className="flex max-w-xl flex-col gap-4 p-6 sm:p-10">
          <h1 className="text-3xl font-bold tracking-tight text-balance sm:text-4xl">Find your Guild. Learn, connect, earn.</h1>
          <p className="text-muted-foreground">
            Communities for every interest, open to everyone wherever you work, with progress that stays in each Guild.
          </p>
          <div className="flex flex-wrap gap-3">
            <Button size="lg" nativeButton={false} render={<Link href={routes.discover} />}>
              Discover Guilds
            </Button>
            <Button size="lg" variant="outline" nativeButton={false} render={<Link href={routes.office} />}>
              <Cube aria-hidden="true" /> Enter the 3D office
            </Button>
          </div>
        </div>
      </section>
      <RecommendedGuilds
        items={recommendations.items}
        isLoading={recommendations.isLoading}
        error={recommendations.error}
        onDismiss={recommendations.dismiss}
        onRetry={recommendations.retry}
      />
      <UpcomingActivities
        items={upcoming.items}
        viewerTimeZone={upcoming.viewerTimeZone}
        isLoading={upcoming.isLoading}
        error={upcoming.error}
        onRetry={upcoming.retry}
      />
    </div>
  )
}
