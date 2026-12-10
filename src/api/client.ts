// Purpose: the typed API the app calls. Everything is async like a real backend; most calls are
// SIMULATED against mockDb, while guild requests go to the real /api/guild-requests route.
import { z } from 'zod'
import { answerInputSchema, guildRequestSchema, questionInputSchema } from './schemas'
import type { Answer, AnswerInput, Course, Employee, Guild, GuildEvent, GuildRequest, LedgerEntry, Membership, PublicCourse, Question, QuestionInput, QuizAttempt } from './types'
import { seedGuilds } from './seed'
import { seedCourses } from './seedLearning'
import { readDb, simulateLatency, writeDb, type DbState } from './mockDb'
import { acceptancePrefix, acceptanceSourceId, applyAward, awardFor, correctionsFor } from '@/features/achievements/awards'

export async function listSeedGuilds(): Promise<Guild[]> {
  await simulateLatency()
  return seedGuilds
}

export async function listAllMemberships(): Promise<Membership[]> {
  await simulateLatency()
  return readDb().memberships
}

/** Open membership: joins immediately. Idempotent, so a double click or retry still leaves one membership. */
export async function joinGuild(employeeId: string, guildId: string): Promise<void> {
  await simulateLatency()
  writeDb((state) =>
    state.memberships.some((m) => m.employeeId === employeeId && m.guildId === guildId)
      ? state
      : { ...state, memberships: [...state.memberships, { employeeId, guildId, joinedAt: new Date().toISOString() }] },
  )
}

/** Leaving removes access only; points and contributions stay in the ledger (spec GLD-04-FR-001). */
export async function leaveGuild(employeeId: string, guildId: string): Promise<void> {
  await simulateLatency()
  writeDb((state) => ({
    ...state,
    memberships: state.memberships.filter((m) => !(m.employeeId === employeeId && m.guildId === guildId)),
  }))
}

export async function getProfile(employeeId: string): Promise<Employee> {
  await simulateLatency()
  const employee = readDb().employees.find((e) => e.id === employeeId)
  if (!employee) throw new Error(`Unknown employee ${employeeId}`)
  return employee
}

/** What other people may see about an employee: hidden profile fields are removed here, at the source. */
export type PublicEmployee = { id: string; displayName: string; location?: string; interests?: string[] }

export function toPublic(e: Employee): PublicEmployee {
  return {
    id: e.id,
    displayName: e.displayName,
    location: e.privacy.showLocation ? e.location : undefined,
    interests: e.privacy.showInterests ? e.interests : undefined,
  }
}

export async function listEmployeesPublic(ids: string[]): Promise<PublicEmployee[]> {
  await simulateLatency()
  return readDb().employees.filter((e) => ids.includes(e.id)).map(toPublic)
}

export async function listEvents(): Promise<GuildEvent[]> {
  await simulateLatency()
  return readDb().events
}

export async function listDismissedGuildIds(employeeId: string): Promise<string[]> {
  await simulateLatency()
  return readDb().dismissals.filter((d) => d.employeeId === employeeId).map((d) => d.guildId)
}

/** Idempotent: dismissing twice stores one dismissal. */
export async function dismissRecommendation(employeeId: string, guildId: string): Promise<void> {
  await simulateLatency()
  writeDb((state) =>
    state.dismissals.some((d) => d.employeeId === employeeId && d.guildId === guildId)
      ? state
      : { ...state, dismissals: [...state.dismissals, { employeeId, guildId }] },
  )
}

function stripAnswers(course: Course): PublicCourse {
  return { ...course, modules: course.modules.map((m) => ({ ...m, quiz: m.quiz.map((q) => ({ id: q.id, prompt: q.prompt, options: q.options })) })) }
}

export async function listCourses(guildId: string): Promise<PublicCourse[]> {
  await simulateLatency()
  return seedCourses.filter((c) => c.guildId === guildId).map(stripAnswers)
}

export async function listMyAttempts(employeeId: string, guildId: string): Promise<QuizAttempt[]> {
  await simulateLatency()
  return readDb().attempts.filter((a) => a.employeeId === employeeId && a.guildId === guildId)
}

export type QuizResult = { attempt: QuizAttempt; awarded: LedgerEntry[] }

/**
 * Scores on the "server" side (answers never reach the browser). A pass is a verified milestone and
 * goes through applyAward, so passing the same module again awards nothing.
 */
export async function submitQuizAttempt(input: { employeeId: string; guildId: string; courseId: string; moduleId: string; answers: number[] }): Promise<QuizResult> {
  await simulateLatency()
  const { employeeId, guildId, courseId, moduleId, answers } = input
  const db = readDb()
  if (!db.memberships.some((m) => m.employeeId === employeeId && m.guildId === guildId)) throw new Error('Join this Guild to take part.')
  const mod = seedCourses.find((c) => c.id === courseId && c.guildId === guildId)?.modules.find((m) => m.id === moduleId)
  if (!mod) throw new Error('Module not found.')

  const correct = mod.quiz.filter((question, i) => answers[i] === question.answerIndex).length
  const score = Math.round((correct / mod.quiz.length) * 100)
  const at = new Date().toISOString()
  const attempt: QuizAttempt = { id: crypto.randomUUID(), employeeId, guildId, courseId, moduleId, score, passed: score >= mod.passScore, at }

  let awarded: LedgerEntry[] = []
  writeDb((state) => {
    let ledger = state.ledger
    if (attempt.passed) {
      const event = { source: 'completeModule' as const, sourceId: moduleId, employeeId, guildId, reason: `Completed module: ${mod.title}` }
      ;({ ledger, added: awarded } = applyAward(ledger, awardFor(event, at, () => crypto.randomUUID())))
    }
    return { ...state, attempts: [...state.attempts, attempt], ledger }
  })
  return { attempt, awarded }
}

// ---- Q&A (SIMULATED) ----

const nameOf = (db: DbState, id: string) => db.employees.find((e) => e.id === id)?.displayName ?? 'Former member'
const scoreOf = (db: DbState, targetId: string) => db.votes.filter((v) => v.targetId === targetId).reduce((s, v) => s + v.value, 0)
const myVoteOf = (db: DbState, voterId: string, targetId: string) => db.votes.find((v) => v.voterId === voterId && v.targetId === targetId)?.value ?? 0
const isMember = (db: DbState, employeeId: string, guildId: string) => db.memberships.some((m) => m.employeeId === employeeId && m.guildId === guildId)

function requireMember(db: DbState, employeeId: string, guildId: string) {
  if (!isMember(db, employeeId, guildId)) throw new Error('Join this Guild to take part.')
}

export type QuestionSummary = { question: Question; authorName: string; answerCount: number; score: number }
export type AnswerView = { answer: Answer; authorName: string; score: number; myVote: number }
export type QuestionDetail = { question: Question; authorName: string; score: number; myVote: number; answers: AnswerView[] }

export async function listQuestions(guildId: string): Promise<QuestionSummary[]> {
  await simulateLatency()
  const db = readDb()
  return db.questions
    .filter((q) => q.guildId === guildId)
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
    .map((question) => ({
      question,
      authorName: nameOf(db, question.authorId),
      answerCount: db.answers.filter((a) => a.questionId === question.id).length,
      score: scoreOf(db, question.id),
    }))
}

export async function getQuestion(viewerId: string, guildId: string, questionId: string): Promise<QuestionDetail> {
  await simulateLatency()
  const db = readDb()
  const question = db.questions.find((q) => q.id === questionId && q.guildId === guildId)
  if (!question) throw new Error('Question not found.')
  const answers = db.answers
    .filter((a) => a.questionId === questionId)
    .map((answer) => ({ answer, authorName: nameOf(db, answer.authorId), score: scoreOf(db, answer.id), myVote: myVoteOf(db, viewerId, answer.id) }))
    // Accepted answer first, then by score: the most useful answer is read first.
    .sort((a, b) => Number(b.answer.id === question.acceptedAnswerId) - Number(a.answer.id === question.acceptedAnswerId) || b.score - a.score)
  return { question, authorName: nameOf(db, question.authorId), score: scoreOf(db, questionId), myVote: myVoteOf(db, viewerId, questionId), answers }
}

export async function askQuestion(employeeId: string, guildId: string, input: QuestionInput): Promise<Question> {
  await simulateLatency()
  const valid = questionInputSchema.parse(input)
  requireMember(readDb(), employeeId, guildId)
  const question: Question = { id: crypto.randomUUID(), guildId, authorId: employeeId, ...valid, createdAt: new Date().toISOString() }
  writeDb((s) => ({ ...s, questions: [...s.questions, question] }))
  return question
}

export async function postAnswer(employeeId: string, guildId: string, questionId: string, input: AnswerInput): Promise<Answer> {
  await simulateLatency()
  const { body } = answerInputSchema.parse(input)
  const db = readDb()
  requireMember(db, employeeId, guildId)
  if (!db.questions.some((q) => q.id === questionId && q.guildId === guildId)) throw new Error('Question not found.')
  const answer: Answer = { id: crypto.randomUUID(), questionId, authorId: employeeId, body, createdAt: new Date().toISOString() }
  writeDb((s) => ({ ...s, answers: [...s.answers, answer] }))
  return answer
}

/** One vote per person per item: voting again replaces it, 0 removes it. Self-votes are refused. */
export async function castVote(voterId: string, guildId: string, targetId: string, value: 1 | -1 | 0): Promise<void> {
  await simulateLatency()
  const db = readDb()
  requireMember(db, voterId, guildId)
  const target = db.questions.find((q) => q.id === targetId && q.guildId === guildId) ?? db.answers.find((a) => a.id === targetId)
  if (!target) throw new Error('Item not found.')
  if (target.authorId === voterId) throw new Error('You cannot vote on your own post.')
  writeDb((s) => {
    const others = s.votes.filter((v) => !(v.voterId === voterId && v.targetId === targetId))
    return { ...s, votes: value === 0 ? others : [...others, { voterId, targetId, value }] }
  })
}

/**
 * Only the question's author accepts, never their own answer. Changing the choice corrects the previous
 * award with new negative entries, then awards the new answer. Accepting the current answer again is a no-op.
 */
export async function acceptAnswer(employeeId: string, guildId: string, questionId: string, answerId: string): Promise<void> {
  await simulateLatency()
  writeDb((s) => {
    const question = s.questions.find((q) => q.id === questionId && q.guildId === guildId)
    const answer = s.answers.find((a) => a.id === answerId && a.questionId === questionId)
    if (!question || !answer) throw new Error('Answer not found.')
    if (question.authorId !== employeeId) throw new Error('Only the person who asked can accept an answer.')
    if (answer.authorId === employeeId) throw new Error('You cannot accept your own answer.')
    if (question.acceptedAnswerId === answerId) return s

    const at = new Date().toISOString()
    const id = () => crypto.randomUUID()
    let ledger = s.ledger
    if (question.acceptedAnswerId) ledger = [...ledger, ...correctionsFor(ledger, acceptancePrefix(question.acceptedAnswerId), 'Accepted answer changed', at, id)]
    const event = { source: 'acceptedAnswer' as const, sourceId: acceptanceSourceId(ledger, answerId), employeeId: answer.authorId, guildId, reason: `Accepted answer: ${question.title}` }
    ledger = applyAward(ledger, awardFor(event, at, id)).ledger
    return { ...s, ledger, questions: s.questions.map((q) => (q.id === questionId ? { ...q, acceptedAnswerId: answerId } : q)) }
  })
}

/** Members who chose to appear in member lists, with hidden fields already removed. */
export async function listMembers(guildId: string): Promise<PublicEmployee[]> {
  await simulateLatency()
  const db = readDb()
  const ids = new Set(db.memberships.filter((m) => m.guildId === guildId).map((m) => m.employeeId))
  return db.employees.filter((e) => ids.has(e.id) && e.privacy.showInMemberList).map(toPublic)
}

export async function countMyPosts(employeeId: string, guildId: string): Promise<number> {
  await simulateLatency()
  const db = readDb()
  const guildQuestions = new Set(db.questions.filter((q) => q.guildId === guildId).map((q) => q.id))
  return (
    db.questions.filter((q) => q.guildId === guildId && q.authorId === employeeId).length +
    db.answers.filter((a) => guildQuestions.has(a.questionId) && a.authorId === employeeId).length
  )
}

export async function listGuildRequests(): Promise<GuildRequest[]> {
  const response = await fetch('/api/guild-requests', { cache: 'no-store' })
  if (!response.ok) throw new Error(`Could not load Guild requests (${response.status})`)
  return z.array(guildRequestSchema).parse(await response.json())
}
