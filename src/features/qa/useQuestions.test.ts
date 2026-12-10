// Purpose: similar-question suggestions match meaningful words and ignore short ones.
import { describe, expect, it } from 'vitest'
import { seedQuestions } from '@/api/seedCommunity'
import { findSimilar } from './useQuestions'

const list = seedQuestions.map((question) => ({ question, authorName: 'x', answerCount: 0, score: 0 }))

describe('findSimilar', () => {
  it('suggests questions that share a word of four or more letters', () => {
    expect(findSimilar(list, 'Checking an AI summary').map((s) => s.question.id)).toEqual(['q-ai-eval'])
  })

  it('returns nothing for short or unrelated words', () => {
    expect(findSimilar(list, 'AI or ML')).toEqual([])
    expect(findSimilar(list, 'Weekend running routes')).toEqual([])
  })
})
