// Purpose: shows one module's content, its completed state, then its quiz (passed in as children).
import type { ReactNode } from 'react'
import type { PublicModule } from '@/api/types'
import { StatusBadge } from '@/components/shared/StatusBadge'

type ModulePlayerProps = { module: PublicModule; completed: boolean; children: ReactNode }

export function ModulePlayer({ module, completed, children }: ModulePlayerProps) {
  return (
    <article aria-labelledby="module-title" className="flex flex-col gap-4">
      <header className="flex flex-wrap items-center gap-3">
        <h2 id="module-title" className="text-xl font-semibold">{module.title}</h2>
        <span className="text-sm text-muted-foreground">{module.minutes} min · self-paced</span>
        {completed && <StatusBadge status="COMPLETED" tone="success" />}
      </header>
      <div className="flex max-w-prose flex-col gap-3 rounded-xl bg-surface p-5 ring-1 ring-border">
        {module.body.map((paragraph) => <p key={paragraph}>{paragraph}</p>)}
      </div>
      {children}
    </article>
  )
}
