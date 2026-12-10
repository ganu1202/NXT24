// Purpose: Q&A rules in the UI: no self-votes, one vote per item, only the asker accepts, answers can be posted.
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { resetDb } from '@/api/mockDb'
import { useSession } from '@/session/sessionStore'
import { QuestionDetailPage } from './QuestionDetailPage'

vi.mock('next/navigation', () => ({ useParams: () => ({ guildId: 'guild-ai', questionId: 'q-ai-prompt' }) }))

function renderAs(role: 'captain' | 'evaluator') {
  useSession.setState({ workMode: 'remote', role })
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  return render(
    <QueryClientProvider client={client}>
      <QuestionDetailPage />
    </QueryClientProvider>,
  )
}

beforeEach(() => {
  resetDb()
  vi.stubGlobal('fetch', vi.fn(async () => new Response('[]', { status: 200 })))
})

describe('QuestionDetailPage', () => {
  it('lets the asker accept an answer but not vote on their own question', async () => {
    const user = userEvent.setup()
    renderAs('evaluator') // emp-remote-evaluator asked q-ai-prompt
    await screen.findByRole('heading', { name: /Good starter prompt template/ })

    const questionVotes = screen.getByRole('group', { name: 'Votes for this question' })
    expect(within(questionVotes).getByRole('button', { name: 'Upvote' })).toBeDisabled()

    await user.click(screen.getByRole('button', { name: 'Accept this answer' }))
    expect(await screen.findByText(/Accepted/)).toBeInTheDocument()
  })

  it('counts one vote per person and lets a member post an answer', async () => {
    const user = userEvent.setup()
    renderAs('captain')
    await screen.findByRole('heading', { name: /Good starter prompt template/ })

    const questionVotes = screen.getByRole('group', { name: 'Votes for this question' })
    const up = within(questionVotes).getByRole('button', { name: 'Upvote' })
    await user.click(up)
    expect(await within(questionVotes).findByLabelText('Score 1')).toBeInTheDocument()
    expect(up).toHaveAttribute('aria-pressed', 'true')

    // Accepting is only for the asker.
    expect(screen.queryByRole('button', { name: 'Accept this answer' })).not.toBeInTheDocument()

    await user.type(screen.getByLabelText('Your answer'), 'Add the metric definitions and the time range you care about.')
    await user.click(screen.getByRole('button', { name: 'Post answer' }))
    const heading = await screen.findByRole('heading', { name: '2 answers' })
    expect(within(heading.closest('section')!).getByText('Add the metric definitions and the time range you care about.')).toBeInTheDocument()
    expect(screen.getByLabelText('Your answer')).toHaveValue('')
  })
})
