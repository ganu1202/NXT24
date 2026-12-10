// Purpose: member-only content stays hidden from non-members, who get a one-click Join instead.
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { resetDb } from '@/api/mockDb'
import { MembersOnly } from './MembersOnly'

function renderGate(guildId: string) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  return render(
    <QueryClientProvider client={client}>
      <MembersOnly guildId={guildId}>
        <p>Secret member content</p>
      </MembersOnly>
    </QueryClientProvider>,
  )
}

beforeEach(() => {
  resetDb()
  vi.stubGlobal('fetch', vi.fn(async () => new Response('[]', { status: 200 })))
})

describe('MembersOnly', () => {
  it('shows content to members', async () => {
    renderGate('guild-running')
    expect(await screen.findByText('Secret member content')).toBeInTheDocument()
  })

  it('hides content from non-members until they join', async () => {
    renderGate('guild-ai')
    const join = await screen.findByRole('button', { name: 'Join AI Guild' })
    expect(screen.queryByText('Secret member content')).not.toBeInTheDocument()
    await userEvent.click(join)
    expect(await screen.findByText('Secret member content')).toBeInTheDocument()
  })
})
