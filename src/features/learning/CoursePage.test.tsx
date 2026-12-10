// Purpose: the learning journey: open a module, pass its quiz, see points once; a repeat pass earns nothing.
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { resetDb } from '@/api/mockDb'
import { CoursePage } from './CoursePage'

const params = vi.hoisted(() => ({ value: {} as Record<string, string> }))
vi.mock('next/navigation', () => ({ useParams: () => params.value }))

function renderAt(value: Record<string, string>) {
  params.value = value
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  return render(
    <QueryClientProvider client={client}>
      <CoursePage />
    </QueryClientProvider>,
  )
}

beforeEach(() => {
  resetDb()
  vi.stubGlobal('fetch', vi.fn(async () => new Response('[]', { status: 200 })))
})

describe('CoursePage', () => {
  it('lists the Guild courses with progress', async () => {
    renderAt({ guildId: 'guild-running' })
    expect(await screen.findByText('Start running safely')).toBeInTheDocument()
    expect(screen.getByRole('progressbar', { name: 'Modules completed' })).toHaveAttribute('aria-valuenow', '0')
  })

  it('awards points on the first pass only', async () => {
    const user = userEvent.setup()
    renderAt({ guildId: 'guild-running', courseId: 'course-run-start', moduleId: 'mod-run-1' })

    await user.click(await screen.findByLabelText('Can still hold a conversation'))
    await user.click(screen.getByRole('button', { name: 'Submit answers' }))
    expect(await screen.findByText('+30 XP · +5 RP in this Guild')).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: 'Practise again' }))
    await user.click(screen.getByLabelText('Can still hold a conversation'))
    await user.click(screen.getByRole('button', { name: 'Submit answers' }))
    expect(await screen.findByText(/Already completed, so no extra points/)).toBeInTheDocument()
  })
})
