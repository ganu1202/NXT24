'use client'
// Purpose: Join (immediate, open membership) or Leave (after confirmation). Same component everywhere,
// including the 3D room panel, so membership behaves identically. Joining earns no points.
import { useState } from 'react'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { useMembership } from './useMembership'

type JoinButtonProps = { guildId: string; guildName: string }

export function JoinButton({ guildId, guildName }: JoinButtonProps) {
  const { joined, isLoading, pending, error, join, leave } = useMembership(guildId)
  const [confirmOpen, setConfirmOpen] = useState(false)

  if (isLoading) return <Button size="sm" disabled>Loading…</Button>

  return (
    <>
      {joined ? (
        <Button size="sm" variant="outline" disabled={pending} aria-label={`Leave ${guildName}`} onClick={() => setConfirmOpen(true)}>
          Joined · Leave
        </Button>
      ) : (
        <Button size="sm" disabled={pending} aria-label={`Join ${guildName}`} onClick={join}>
          {pending ? 'Joining…' : 'Join'}
        </Button>
      )}
      {error && <span role="alert" className="text-xs text-destructive">Could not update membership. Try again.</span>}
      <Dialog open={confirmOpen} onOpenChange={setConfirmOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Leave {guildName}?</DialogTitle>
            <DialogDescription>
              You lose member-only access and notifications. Your XP, reward points and contributions in this Guild are kept,
              and you can rejoin any time.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" onClick={() => setConfirmOpen(false)}>Stay</Button>
            <Button
              variant="destructive"
              onClick={() => {
                leave()
                setConfirmOpen(false)
              }}
            >
              Leave Guild
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  )
}
