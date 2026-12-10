// Purpose: first-activity guide for new members; every step can be done asynchronously.
import Link from 'next/link'
import { CheckmarkFilled, CircleDash } from '@carbon/icons-react'
import type { WelcomeStep } from './useGuildWorkspace'

export function WelcomeChecklist({ steps }: { steps: WelcomeStep[] }) {
  const done = steps.filter((s) => s.done).length

  return (
    <section aria-labelledby="welcome-heading" className="rounded-xl bg-elevated p-5 ring-1 ring-border">
      <h2 id="welcome-heading" className="text-lg font-semibold">Welcome — your first steps</h2>
      <p className="mb-3 text-sm text-muted-foreground">
        {done} of {steps.length} done. No live event needed: everything here works in your own time.
      </p>
      <ol className="flex flex-col gap-1">
        {steps.map((step) => (
          <li key={step.label}>
            <Link href={step.href} className="flex min-h-11 items-center gap-3 rounded-md px-2 hover:bg-surface">
              {step.done ? (
                <CheckmarkFilled size={20} className="shrink-0 text-success" aria-hidden="true" />
              ) : (
                <CircleDash size={20} className="shrink-0 text-muted-foreground" aria-hidden="true" />
              )}
              <span className={step.done ? 'text-muted-foreground line-through' : undefined}>{step.label}</span>
              {step.optional && <span className="text-xs text-muted-foreground">(optional)</span>}
              <span className="sr-only">{step.done ? ', done' : ', to do'}</span>
            </Link>
          </li>
        ))}
      </ol>
    </section>
  )
}
