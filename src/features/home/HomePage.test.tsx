// Purpose: Home must work end to end on the mock API, and fall back cleanly where WebGL is missing (jsdom).
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { resetDb } from '@/api/mockDb'
import { HomePage } from './HomePage'

function renderHome() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  return render(
    <QueryClientProvider client={client}>
      <HomePage />
    </QueryClientProvider>,
  )
}

beforeEach(() => {
  resetDb()
  vi.stubGlobal('matchMedia', () => ({ matches: false, addEventListener() {}, removeEventListener() {} }))
  vi.stubGlobal('fetch', vi.fn(async () => new Response('[]', { status: 200 })))
})

describe('HomePage', () => {
  it('recommends the AI Guild with a reason, and dismiss removes it', async () => {
    renderHome()
    const forYou = screen.getByRole('region', { name: 'For you' })
    expect(await within(forYou).findByRole('link', { name: 'AI Guild' })).toBeInTheDocument()
    expect(within(forYou).getByText(/Matches your interests: ai, data/)).toBeInTheDocument()

    await userEvent.click(within(forYou).getByRole('button', { name: 'Dismiss AI Guild' }))
    await waitFor(() => expect(within(forYou).queryByRole('link', { name: 'AI Guild' })).not.toBeInTheDocument())
    // Other suggestions stay; dismissing one Guild does not clear the list.
    expect(within(forYou).getByRole('link', { name: 'Photography Guild' })).toBeInTheDocument()
  })

  it('lists upcoming events only from my Guilds, with a time zone label', async () => {
    renderHome()
    const upcoming = screen.getByRole('region', { name: 'Upcoming in my Guilds' })
    expect(await within(upcoming).findByText('Virtual 5K — run anywhere this weekend')).toBeInTheDocument()
    expect(within(upcoming).queryByText(/photo walk/i)).not.toBeInTheDocument()
    expect(within(upcoming).getAllByRole('time')[0].textContent).toMatch(/GMT|IST|UTC/)
  })
})
