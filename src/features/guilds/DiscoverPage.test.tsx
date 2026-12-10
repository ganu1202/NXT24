// Purpose: the Discover journey: search, join immediately, and leave only after confirming.
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { resetDb } from '@/api/mockDb'
import { DiscoverPage } from './DiscoverPage'

function renderPage(scope: 'all' | 'mine' = 'all') {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  return render(
    <QueryClientProvider client={client}>
      <DiscoverPage scope={scope} />
    </QueryClientProvider>,
  )
}

beforeEach(() => {
  resetDb()
  vi.stubGlobal('fetch', vi.fn(async () => new Response('[]', { status: 200 })))
})

describe('DiscoverPage', () => {
  it('searches, joins immediately, and asks before leaving', async () => {
    const user = userEvent.setup()
    renderPage()
    await user.type(await screen.findByLabelText('Search Guilds'), 'AI')
    expect(await screen.findByText('1 Guild')).toBeInTheDocument()

    await user.click(await screen.findByRole('button', { name: 'Join AI Guild' }))
    const leave = await screen.findByRole('button', { name: 'Leave AI Guild' })

    await user.click(leave)
    await user.click(await screen.findByRole('button', { name: 'Stay' }))
    expect(screen.getByRole('button', { name: 'Leave AI Guild' })).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: 'Leave AI Guild' }))
    await user.click(await screen.findByRole('button', { name: 'Leave Guild' }))
    expect(await screen.findByRole('button', { name: 'Join AI Guild' })).toBeInTheDocument()
  })

  it('My Guilds shows only joined Guilds', async () => {
    renderPage('mine')
    expect(await screen.findByRole('link', { name: 'Running Guild' })).toBeInTheDocument()
    expect(screen.queryByRole('link', { name: 'AI Guild' })).not.toBeInTheDocument()
  })
})
