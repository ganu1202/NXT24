// Purpose: synthetic Q&A threads so the Community tab is not empty on first run.
import type { Answer, Question } from './types'

const t = '2026-12-01T09:00:00Z'

export const seedQuestions: Question[] = [
  {
    id: 'q-ai-eval',
    guildId: 'guild-ai',
    authorId: 'emp-ext-01',
    title: 'How do you check an AI summary before sending it to a client?',
    body: 'I use AI to draft meeting summaries. What quick checks do you do before anything goes out?',
    tags: ['ai', 'quality'],
    createdAt: t,
  },
  {
    id: 'q-ai-prompt',
    guildId: 'guild-ai',
    authorId: 'emp-remote-evaluator',
    title: 'Good starter prompt template for data questions?',
    body: 'Looking for a reusable prompt structure for asking about tables and metrics.',
    tags: ['ai', 'data', 'prompts'],
    createdAt: t,
  },
]

export const seedAnswers: Answer[] = [
  {
    id: 'a-ai-eval-1',
    questionId: 'q-ai-eval',
    authorId: 'emp-remote-captain',
    body: 'Compare every number and name with the source notes, and remove anything the meeting did not say.',
    createdAt: t,
  },
  {
    id: 'a-ai-prompt-1',
    questionId: 'q-ai-prompt',
    authorId: 'emp-ext-01',
    body: 'State the audience, paste the column names (not client data), say the output format, and give one example.',
    createdAt: t,
  },
]
