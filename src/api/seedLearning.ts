// Purpose: synthetic self-paced courses (kept apart from seed.ts so each file stays short).
import type { Course } from './types'

const q = (id: string, prompt: string, options: string[], answerIndex: number) => ({ id, prompt, options, answerIndex })

export const seedCourses: Course[] = [
  {
    id: 'course-ai-foundations',
    guildId: 'guild-ai',
    title: 'AI foundations (self-paced)',
    summary: 'Three short modules you can do any time, on any shift.',
    modules: [
      {
        id: 'mod-ai-1', title: 'What language models are good at', minutes: 6, passScore: 60,
        body: ['Language models predict likely text. They are strong at drafting, summarising and rephrasing.', 'They can sound confident while being wrong, so important facts always need checking.'],
        quiz: [
          q('ai1-q1', 'Which task suits a language model best?', ['Drafting a first version of an email', 'Guaranteeing a legal fact', 'Replacing a security review'], 0),
          q('ai1-q2', 'A confident answer from a model is…', ['Always correct', 'Worth checking when it matters', 'Never useful'], 1),
        ],
      },
      {
        id: 'mod-ai-2', title: 'Writing clear prompts', minutes: 8, passScore: 60,
        body: ['Say who the answer is for, what format you want, and give an example.', 'Never paste client or personal data into tools that are not approved.'],
        quiz: [
          q('ai2-q1', 'What makes a prompt clearer?', ['Being vague so the model can choose', 'Stating audience, format and an example', 'Writing in capitals'], 1),
          q('ai2-q2', 'Can you paste client data into any AI tool?', ['Yes, always', 'Only into approved tools, following policy', 'Only on Fridays'], 1),
        ],
      },
      {
        id: 'mod-ai-3', title: 'Checking AI answers', minutes: 7, passScore: 60,
        body: ['Check claims against a source you trust, and test code before using it.'],
        quiz: [q('ai3-q1', 'Best way to check a factual claim?', ['Ask the model if it is sure', 'Compare with a trusted source', 'Assume it is fine'], 1)],
      },
    ],
  },
  {
    id: 'course-run-start',
    guildId: 'guild-running',
    title: 'Start running safely',
    summary: 'Build a gentle routine you can keep, wherever you are.',
    modules: [
      {
        id: 'mod-run-1', title: 'Warm-up and pacing', minutes: 5, passScore: 60,
        body: ['Warm up for five minutes. Run at a pace where you can still talk.'],
        quiz: [q('run1-q1', 'A good easy pace is one where you…', ['Can still hold a conversation', 'Cannot breathe', 'Sprint all the way'], 0)],
      },
      {
        id: 'mod-run-2', title: 'Building a weekly routine', minutes: 5, passScore: 60,
        body: ['Two or three short runs a week beat one long exhausting run. Rest days count.'],
        quiz: [q('run2-q1', 'What builds a habit best?', ['Short regular runs with rest days', 'One huge run a month', 'Running through injury'], 0)],
      },
    ],
  },
]
