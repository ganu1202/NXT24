'use client'
// Purpose: ask a question (title, body, tags) with validation. Similar existing questions appear as you type
// to reduce duplicates, but posting is always still allowed (spec GLD-08-FR-001).
import { useState } from 'react'
import Link from 'next/link'
import { questionInputSchema } from '@/api/schemas'
import type { QuestionInput } from '@/api/types'
import { Button } from '@/components/ui/button'
import { Input, Textarea } from '@/components/ui/input'

type AskQuestionFormProps = {
  similarTo: (title: string) => { href: string; title: string }[]
  pending: boolean
  error?: string
  onSubmit: (input: QuestionInput, done: () => void) => void
}

type Errors = Partial<Record<keyof QuestionInput, string>>

export function AskQuestionForm({ similarTo, pending, error, onSubmit }: AskQuestionFormProps) {
  const [open, setOpen] = useState(false)
  const [values, setValues] = useState({ title: '', body: '', tags: '' })
  const [errors, setErrors] = useState<Errors>({})
  const similar = similarTo(values.title)

  if (!open) return <Button className="self-start" onClick={() => setOpen(true)}>Ask a question</Button>

  return (
    <form
      noValidate
      className="flex flex-col gap-4 rounded-xl bg-surface p-5 ring-1 ring-border"
      onSubmit={(e) => {
        e.preventDefault()
        const tags = values.tags.split(',').map((t) => t.trim()).filter(Boolean)
        const parsed = questionInputSchema.safeParse({ ...values, tags })
        if (!parsed.success) {
          setErrors(Object.fromEntries(parsed.error.issues.map((i) => [i.path[0], i.message])))
          return
        }
        setErrors({})
        onSubmit(parsed.data, () => {
          setValues({ title: '', body: '', tags: '' })
          setOpen(false)
        })
      }}
    >
      <Input label="Title" value={values.title} error={errors.title} onChange={(e) => setValues({ ...values, title: e.target.value })} />
      {similar.length > 0 && (
        <div className="rounded-md bg-elevated p-3 text-sm" aria-live="polite">
          <p className="mb-1 font-medium">Similar questions — yours may already be answered:</p>
          <ul className="list-inside list-disc">
            {similar.map((s) => <li key={s.href}><Link href={s.href} className="underline underline-offset-2">{s.title}</Link></li>)}
          </ul>
        </div>
      )}
      <Textarea label="Details" value={values.body} error={errors.body} onChange={(e) => setValues({ ...values, body: e.target.value })} />
      <Input label="Tags (comma separated)" hint="Up to 5, e.g. ai, prompts" value={values.tags} error={errors.tags} onChange={(e) => setValues({ ...values, tags: e.target.value })} />
      {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
      <div className="flex gap-2">
        <Button type="submit" disabled={pending}>{pending ? 'Posting…' : 'Post question'}</Button>
        <Button type="button" variant="ghost" onClick={() => setOpen(false)}>Cancel</Button>
      </div>
    </form>
  )
}
