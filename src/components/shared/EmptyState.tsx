// Purpose: shown for empty lists and unbuilt Guild modules; every Guild keeps the same modules (spec §3),
// so empty ones guide the user to a permitted create action instead of disappearing.
import Link from 'next/link'
import type { CarbonIconType } from '@carbon/icons-react'
import { Information } from '@carbon/icons-react'
import { Button } from '@/components/ui/button'

type EmptyAction = { label: string; href: string } | { label: string; onClick: () => void }

type EmptyStateProps = {
  title: string
  message: string
  action?: EmptyAction
  icon?: CarbonIconType
}

export function EmptyState({ title, message, action, icon: Icon = Information }: EmptyStateProps) {
  return (
    <section className="flex flex-col items-center gap-3 rounded-xl border border-dashed border-border bg-surface px-6 py-10 text-center">
      <Icon size={32} aria-hidden="true" className="text-muted-foreground" />
      <h2 className="text-lg font-semibold">{title}</h2>
      <p className="max-w-prose text-muted-foreground">{message}</p>
      {action &&
        ('href' in action ? (
          <Button nativeButton={false} render={<Link href={action.href} />}>
            {action.label}
          </Button>
        ) : (
          <Button onClick={action.onClick}>{action.label}</Button>
        ))}
    </section>
  )
}
