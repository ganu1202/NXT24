'use client'
// Purpose: shell around every Guild tab: colour header, join state, the 8 tabs, then the tab content.
import type { ReactNode } from 'react'
import { useParams } from 'next/navigation'
import { categories } from '@/config'
import { routes } from '@/routes'
import { EmptyState } from '@/components/shared/EmptyState'
import { ErrorState } from '@/components/shared/ErrorState'
import { LoadingState } from '@/components/shared/LoadingState'
import { JoinButton } from './JoinButton'
import { WorkspaceTabs } from './WorkspaceTabs'
import { useGuildWorkspace } from './useGuildWorkspace'

export function GuildWorkspacePage({ children }: { children: ReactNode }) {
  const { guildId } = useParams<{ guildId: string }>()
  const w = useGuildWorkspace(guildId)

  if (w.isLoading) return <LoadingState label="Loading Guild" rows={2} />
  if (w.error) return <ErrorState message="This Guild could not load." onRetry={w.retry} />
  if (w.notFound || !w.guild) {
    return <EmptyState title="Guild not found" message="It may not be approved yet, or the link is wrong." action={{ label: 'Discover Guilds', href: routes.discover }} />
  }

  const category = categories.find((c) => c.id === w.guild!.category)
  const colour = `var(${category?.colorVar ?? '--g-primary'})`

  return (
    <div className="flex flex-col gap-6">
      <header className="flex flex-col gap-3 rounded-2xl border-l-4 bg-surface p-5 ring-1 ring-border sm:flex-row sm:items-center sm:justify-between" style={{ borderLeftColor: colour }}>
        <div className="min-w-0">
          <p className="text-xs font-medium uppercase tracking-wide" style={{ color: colour }}>{category?.label}</p>
          <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">{w.guild.name}</h1>
        </div>
        <JoinButton guildId={w.guild.id} guildName={w.guild.name} />
      </header>
      <WorkspaceTabs guildId={w.guild.id} />
      <div>{children}</div>
    </div>
  )
}
