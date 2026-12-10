// Purpose: data for Learning: this Guild's courses, my attempts/completions, and quiz submission.
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { listCourses, listMyAttempts, submitQuizAttempt } from '@/api/client'
import { usePersonaId } from '@/session/sessionStore'

export function useMyAttempts(guildId: string) {
  const employeeId = usePersonaId()
  const attempts = useQuery({ queryKey: ['attempts', employeeId, guildId], queryFn: () => listMyAttempts(employeeId, guildId) })
  const completed = new Set(attempts.data?.filter((a) => a.passed).map((a) => a.moduleId))
  return { attempts, completed }
}

export function useLearning(guildId: string) {
  const employeeId = usePersonaId()
  const queryClient = useQueryClient()
  const courses = useQuery({ queryKey: ['courses', guildId], queryFn: () => listCourses(guildId) })
  const { attempts, completed } = useMyAttempts(guildId)

  const submit = useMutation({
    mutationFn: (input: { courseId: string; moduleId: string; answers: number[] }) => submitQuizAttempt({ employeeId, guildId, ...input }),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['attempts', employeeId, guildId] })
      void queryClient.invalidateQueries({ queryKey: ['ledger'] })
    },
  })

  return {
    courses: courses.data ?? [],
    isLoading: courses.isLoading || attempts.isLoading,
    error: courses.error ?? attempts.error,
    retry: () => {
      void courses.refetch()
      void attempts.refetch()
    },
    completed,
    attemptsFor: (moduleId: string) => (attempts.data ?? []).filter((a) => a.moduleId === moduleId),
    submit: submit.mutate,
    submitting: submit.isPending,
    submitError: submit.error,
    /** The latest quiz result for this module, shaped for display (points actually awarded, 0 on a repeat pass). */
    resultFor: (moduleId?: string) => {
      const r = submit.data
      if (!r || r.attempt.moduleId !== moduleId) return undefined
      const amount = (type: 'XP' | 'RP') => r.awarded.find((e) => e.pointType === type)?.amount ?? 0
      return { score: r.attempt.score, passed: r.attempt.passed, xp: amount('XP'), rp: amount('RP') }
    },
    resetResult: submit.reset,
  }
}
