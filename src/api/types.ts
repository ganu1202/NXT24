// Purpose: TypeScript types inferred from the Zod schemas, so types and validation can never drift apart.
import type { z } from 'zod'
import type {
  answerInputSchema,
  answerSchema,
  categoryIdSchema,
  courseSchema,
  employeeSchema,
  guildEventSchema,
  guildRequestInputSchema,
  guildRequestSchema,
  guildSchema,
  ledgerEntrySchema,
  membershipSchema,
  moduleSchema,
  questionInputSchema,
  questionSchema,
  quizAttemptSchema,
  quizQuestionSchema,
  requestStatusSchema,
  voteSchema,
} from './schemas'

export type CategoryId = z.infer<typeof categoryIdSchema>
export type Employee = z.infer<typeof employeeSchema>
export type Guild = z.infer<typeof guildSchema>
export type Membership = z.infer<typeof membershipSchema>
export type GuildEvent = z.infer<typeof guildEventSchema>
export type RequestStatus = z.infer<typeof requestStatusSchema>
export type GuildRequestInput = z.infer<typeof guildRequestInputSchema>
export type GuildRequest = z.infer<typeof guildRequestSchema>
export type QuizQuestion = z.infer<typeof quizQuestionSchema>
export type Module = z.infer<typeof moduleSchema>
export type Course = z.infer<typeof courseSchema>
export type QuizAttempt = z.infer<typeof quizAttemptSchema>
export type LedgerEntry = z.infer<typeof ledgerEntrySchema>
export type PointType = LedgerEntry['pointType']

/** What the browser receives: quiz questions without the answer key. */
export type PublicQuestion = Omit<QuizQuestion, 'answerIndex'>
export type PublicModule = Omit<Module, 'quiz'> & { quiz: PublicQuestion[] }
export type PublicCourse = Omit<Course, 'modules'> & { modules: PublicModule[] }

export type Question = z.infer<typeof questionSchema>
export type Answer = z.infer<typeof answerSchema>
export type Vote = z.infer<typeof voteSchema>
export type QuestionInput = z.infer<typeof questionInputSchema>
export type AnswerInput = z.infer<typeof answerInputSchema>
