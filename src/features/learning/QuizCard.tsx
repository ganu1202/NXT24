'use client'
// Purpose: a module's quiz: questions, attempts, score. Retries are allowed; only the first pass awards points.
import { useState } from 'react'
import type { PublicQuestion } from '@/api/types'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'

type QuizResultView = { score: number; passed: boolean; xp: number; rp: number }

type QuizCardProps = {
  questions: PublicQuestion[]
  passScore: number
  attemptCount: number
  pending: boolean
  error?: string
  result?: QuizResultView
  onSubmit: (answers: number[]) => void
  onTryAgain: () => void
}

export function QuizCard({ questions, passScore, attemptCount, pending, error, result, onSubmit, onTryAgain }: QuizCardProps) {
  const [answers, setAnswers] = useState<(number | undefined)[]>([])
  const complete = questions.every((_, i) => answers[i] !== undefined)

  return (
    <Card>
      <CardHeader>
        <CardTitle>Quick check</CardTitle>
        <p className="text-sm text-muted-foreground">Pass mark {passScore}%. Attempts so far: {attemptCount}.</p>
      </CardHeader>
      <CardContent>
        <form
          className="flex flex-col gap-5"
          onSubmit={(e) => {
            e.preventDefault()
            if (complete) onSubmit(answers as number[])
          }}
        >
          {questions.map((q, qi) => (
            <fieldset key={q.id} className="flex flex-col gap-2" disabled={pending || Boolean(result)}>
              <legend className="mb-1 font-medium">{qi + 1}. {q.prompt}</legend>
              {q.options.map((option, oi) => (
                <label key={option} className="flex min-h-11 cursor-pointer items-center gap-3 rounded-md px-3 ring-1 ring-border has-checked:bg-elevated has-checked:ring-primary">
                  <input type="radio" name={q.id} checked={answers[qi] === oi} onChange={() => setAnswers((a) => Object.assign([...a], { [qi]: oi }))} className="size-4 accent-primary" />
                  {option}
                </label>
              ))}
            </fieldset>
          ))}
          {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
          {result ? (
            <div role="status" className="flex flex-col gap-2 rounded-md bg-elevated p-3">
              <p className="font-medium">{result.passed ? `Passed with ${result.score}%` : `${result.score}% — not passed yet`}</p>
              {result.passed && (result.xp > 0 ? (
                <p className="font-semibold text-reward">+{result.xp} XP · +{result.rp} RP in this Guild</p>
              ) : (
                <p className="text-sm text-muted-foreground">Already completed, so no extra points: each milestone awards once.</p>
              ))}
              <Button type="button" variant="outline" className="self-start" onClick={() => { setAnswers([]); onTryAgain() }}>
                {result.passed ? 'Practise again' : 'Try again'}
              </Button>
            </div>
          ) : (
            <Button type="submit" className="self-start" disabled={!complete || pending}>{pending ? 'Checking…' : 'Submit answers'}</Button>
          )}
        </form>
      </CardContent>
    </Card>
  )
}
