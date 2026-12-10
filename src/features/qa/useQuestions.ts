// Purpose: data for Q&A: question list, one question with answers, and ask/answer/vote/accept actions.
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { acceptAnswer, askQuestion, castVote, getQuestion, listMembers, listQuestions, postAnswer, type QuestionSummary } from '@/api/client'
import type { AnswerInput, QuestionInput } from '@/api/types'
import { usePersonaId } from '@/session/sessionStore'

/** Suggests existing questions sharing meaningful words with a draft title; posting is still allowed. */
export function findSimilar(list: QuestionSummary[], draftTitle: string, limit = 3): QuestionSummary[] {
  const words = draftTitle.toLowerCase().split(/[^a-z0-9]+/).filter((w) => w.length >= 4)
  if (words.length === 0) return []
  return list
    .map((item) => ({ item, hits: words.filter((w) => item.question.title.toLowerCase().includes(w)).length }))
    .filter((x) => x.hits > 0)
    .sort((a, b) => b.hits - a.hits)
    .slice(0, limit)
    .map((x) => x.item)
}

export function useQuestionList(guildId: string) {
  const employeeId = usePersonaId()
  const queryClient = useQueryClient()
  const list = useQuery({ queryKey: ['questions', guildId], queryFn: () => listQuestions(guildId) })
  const ask = useMutation({
    mutationFn: (input: QuestionInput) => askQuestion(employeeId, guildId, input),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['questions', guildId] })
      void queryClient.invalidateQueries({ queryKey: ['my-posts'] })
    },
  })
  return { list, ask, similarTo: (title: string) => findSimilar(list.data ?? [], title) }
}

export function useQuestionDetail(guildId: string, questionId: string) {
  const employeeId = usePersonaId()
  const queryClient = useQueryClient()
  const detail = useQuery({ queryKey: ['question', questionId, employeeId], queryFn: () => getQuestion(employeeId, guildId, questionId) })
  const refresh = () => {
    void queryClient.invalidateQueries({ queryKey: ['question', questionId] })
    void queryClient.invalidateQueries({ queryKey: ['questions', guildId] })
    void queryClient.invalidateQueries({ queryKey: ['my-posts'] })
    void queryClient.invalidateQueries({ queryKey: ['ledger'] })
  }
  const answer = useMutation({ mutationFn: (input: AnswerInput) => postAnswer(employeeId, guildId, questionId, input), onSuccess: refresh })
  const vote = useMutation({ mutationFn: (v: { targetId: string; value: 1 | -1 | 0 }) => castVote(employeeId, guildId, v.targetId, v.value), onSuccess: refresh })
  const accept = useMutation({ mutationFn: (answerId: string) => acceptAnswer(employeeId, guildId, questionId, answerId), onSuccess: refresh })
  return { employeeId, detail, answer, vote, accept }
}

export function useMembers(guildId: string) {
  return useQuery({ queryKey: ['members', guildId], queryFn: () => listMembers(guildId) })
}
