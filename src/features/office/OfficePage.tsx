'use client'
// Purpose: full-screen /office: the 3D floor of Guild rooms, or the list fallback, plus the room panel.
// Chooses 3D or list from device quality and lets people switch either way.
import { useState } from 'react'
import dynamic from 'next/dynamic'
import Link from 'next/link'
import { useQuery } from '@tanstack/react-query'
import { ArrowLeft, Cube, List } from '@carbon/icons-react'
import { listAllMemberships } from '@/api/client'
import { routes } from '@/routes'
import { useDeviceQuality } from '@/three/quality'
import { Button } from '@/components/ui/button'
import { ErrorState } from '@/components/shared/ErrorState'
import { LoadingState } from '@/components/shared/LoadingState'
import { useGuilds } from '@/features/requests/useGuilds'
import { OfficeListFallback } from './OfficeListFallback'
import { RoomDetailsPanel } from './RoomDetailsPanel'

// three.js only runs in the browser, and only loads when the 3D view is actually shown.
const OfficeScene = dynamic(() => import('@/three/OfficeScene').then((m) => m.OfficeScene), {
  ssr: false,
  loading: () => <LoadingState label="Loading 3D office" />,
})

type View = 'auto' | '3d' | 'list'

export function OfficePage() {
  const quality = useDeviceQuality()
  const { guilds, isLoading, error, refetch } = useGuilds()
  const memberships = useQuery({ queryKey: ['memberships'], queryFn: listAllMemberships })
  const [view, setView] = useState<View>('auto')
  const [selectedId, setSelectedId] = useState<string>()

  const memberCount = (guildId: string) => memberships.data?.filter((m) => m.guildId === guildId).length ?? 0
  const tooMany = quality !== null && guilds !== undefined && guilds.length > quality.maxRooms
  const auto = quality === null || quality.useFallback || tooMany ? 'list' : '3d'
  const shown = view === 'auto' ? auto : view
  const canShow3d = quality?.webgl ?? false
  const selected = guilds?.find((g) => g.id === selectedId)

  return (
    <div className="flex h-dvh flex-col bg-background pt-[env(safe-area-inset-top)]">
      <header className="flex flex-wrap items-center gap-x-3 gap-y-2 border-b border-border px-4 py-2">
        <Button variant="ghost" nativeButton={false} render={<Link href={routes.home} />}>
          <ArrowLeft aria-hidden="true" /> Home
        </Button>
        <h1 className="text-lg font-semibold">3D office</h1>
        {guilds && <p role="status" className="text-sm text-muted-foreground">{guilds.length} Guild rooms</p>}
        {canShow3d && (
          <Button variant="outline" className="ml-auto" onClick={() => setView(shown === '3d' ? 'list' : '3d')}>
            {shown === '3d' ? <><List aria-hidden="true" /> List view</> : <><Cube aria-hidden="true" /> Show 3D</>}
          </Button>
        )}
      </header>

      {isLoading || quality === null ? (
        <div className="p-4"><LoadingState label="Loading office" rows={3} /></div>
      ) : error || !guilds ? (
        <div className="p-4"><ErrorState message="The office could not load." onRetry={refetch} /></div>
      ) : shown === '3d' ? (
        <main className="relative min-h-0 flex-1">
          {/* The canvas is mouse/touch only; the List view button above is the keyboard route. */}
          <div className="absolute inset-0" role="img" aria-label={`3D office with ${guilds.length} Guild rooms in six category rows. Use List view for keyboard access.`}>
            <OfficeScene guilds={guilds} quality={quality} selectedId={selectedId} onSelect={setSelectedId} />
          </div>
          <p className="pointer-events-none absolute inset-x-0 bottom-0 px-4 pb-[calc(0.75rem+env(safe-area-inset-bottom))] text-center text-sm text-muted-foreground">
            {quality.isMobile ? 'Drag to rotate · pinch to zoom · tap a room' : 'Drag to rotate · scroll to zoom · click a room'}
          </p>
        </main>
      ) : (
        <main className="min-h-0 flex-1 overflow-y-auto px-4 pt-4 pb-[calc(1.5rem+env(safe-area-inset-bottom))]">
          {view === 'auto' && (
            <p className="mb-4 rounded-lg bg-elevated p-3 text-sm">
              {!canShow3d ? 'This device cannot show 3D, so the office is shown as a list.'
                : tooMany ? 'There are more rooms than this device can show smoothly, so the office is shown as a list.'
                : 'Showing the list because reduced motion is on or this device may struggle with 3D. Use “Show 3D” to try it anyway.'}
            </p>
          )}
          <OfficeListFallback guilds={guilds} memberCount={memberCount} />
        </main>
      )}

      <RoomDetailsPanel guild={selected} memberCount={selected ? memberCount(selected.id) : 0} onClose={() => setSelectedId(undefined)} />
    </div>
  )
}
