// Purpose: Zod schemas for every record the app stores or receives. Shared by the browser mock API and
// the server route, so both validate the same shape. Later pages add their schemas here.
import { z } from 'zod'
import { requestLimits } from '@/config'

export const categoryIdSchema = z.enum(['tech', 'professional', 'sports', 'creative', 'gaming', 'impact'])

export const employeeSchema = z.object({
  id: z.string(),
  displayName: z.string(),
  location: z.string(),
  timeZone: z.string(),
  workMode: z.enum(['remote', 'office']),
  interests: z.array(z.string()),
  privacy: z.object({
    showOnLeaderboard: z.boolean(),
    showInMemberList: z.boolean(),
    showLocation: z.boolean(),
    showInterests: z.boolean(),
  }),
})

export const guildSchema = z.object({
  id: z.string(),
  name: z.string(),
  category: categoryIdSchema,
  purpose: z.string(),
  tags: z.array(z.string()),
  chapters: z.array(z.string()),
  captainId: z.string().optional(),
  coCaptainId: z.string().optional(),
  createdAt: z.string(),
  source: z.enum(['seed', 'request']),
  /** Append position; the 3D office places rooms by this so existing rooms never move. */
  order: z.number(),
})

export const membershipSchema = z.object({
  employeeId: z.string(),
  guildId: z.string(),
  joinedAt: z.string(),
})

export const guildEventSchema = z.object({
  id: z.string(),
  guildId: z.string(),
  title: z.string(),
  startsAt: z.string(),
  timeZone: z.string(),
  mode: z.enum(['online', 'hybrid', 'in-person']),
  capacity: z.number(),
  rsvps: z.array(z.string()),
})

export const quizQuestionSchema = z.object({
  id: z.string(),
  prompt: z.string(),
  options: z.array(z.string()).min(2),
  /** Stays inside the mock API; the browser only ever receives questions without it. */
  answerIndex: z.number().int().min(0),
})

export const moduleSchema = z.object({
  id: z.string(),
  title: z.string(),
  minutes: z.number(),
  body: z.array(z.string()),
  quiz: z.array(quizQuestionSchema),
  /** Percent needed to pass. */
  passScore: z.number().min(0).max(100),
})

export const courseSchema = z.object({
  id: z.string(),
  guildId: z.string(),
  title: z.string(),
  summary: z.string(),
  modules: z.array(moduleSchema),
})

export const quizAttemptSchema = z.object({
  id: z.string(),
  employeeId: z.string(),
  guildId: z.string(),
  courseId: z.string(),
  moduleId: z.string(),
  score: z.number(),
  passed: z.boolean(),
  at: z.string(),
})

/** Append-only. Corrections are new entries pointing at the one they correct, never edits. */
export const ledgerEntrySchema = z.object({
  id: z.string(),
  employeeId: z.string(),
  guildId: z.string(),
  pointType: z.enum(['XP', 'RP']),
  amount: z.number(),
  kind: z.enum(['AWARD', 'CORRECTION', 'RESERVE', 'RELEASE', 'DEBIT']),
  /** source:sourceId:employee:guild:pointType; one verified event can award at most once. */
  sourceKey: z.string(),
  reason: z.string(),
  correctsId: z.string().optional(),
  at: z.string(),
})

export const questionSchema = z.object({
  id: z.string(),
  guildId: z.string(),
  authorId: z.string(),
  title: z.string(),
  body: z.string(),
  tags: z.array(z.string()),
  acceptedAnswerId: z.string().optional(),
  createdAt: z.string(),
})

export const answerSchema = z.object({
  id: z.string(),
  questionId: z.string(),
  authorId: z.string(),
  body: z.string(),
  createdAt: z.string(),
})

/** One row per voter and item; voting again replaces the value instead of adding a row. */
export const voteSchema = z.object({ voterId: z.string(), targetId: z.string(), value: z.union([z.literal(1), z.literal(-1)]) })

export const questionInputSchema = z.object({
  title: z.string().trim().min(10, 'Use at least 10 characters').max(140, 'Keep the title under 140 characters'),
  body: z.string().trim().min(20, 'Add a little more detail (20+ characters)').max(2000),
  tags: z.array(z.string().trim().toLowerCase().min(1).max(24)).max(5, 'Up to 5 tags'),
})

export const answerInputSchema = z.object({
  body: z.string().trim().min(10, 'Use at least 10 characters').max(2000),
})

export const requestStatusSchema = z.enum(['PROPOSED', 'UNDER_REVIEW', 'APPROVED', 'REJECTED'])

const L = requestLimits

/** What an employee submits. Status and decision fields are deliberately absent: only the server sets them. */
export const guildRequestInputSchema = z.object({
  id: z.uuid(),
  proposerId: z.string().min(1).max(64),
  name: z.string().trim().min(3).max(L.nameMax),
  category: categoryIdSchema,
  purpose: z.string().trim().min(20).max(L.purposeMax),
  focus: z.string().trim().max(L.focusMax).optional(),
  activities: z.array(z.string().trim().min(1).max(L.activityMax)).min(1).max(L.activitiesMax),
  suggestedLeaders: z.string().trim().max(L.suggestedLeadersMax).optional(),
})

/** A stored request, including the fields the reviewer edits by hand in data/guild-requests.json. */
export const guildRequestSchema = guildRequestInputSchema.extend({
  id: z.string().min(1),
  status: requestStatusSchema,
  reason: z.string().optional(),
  captain: z.string().optional(),
  coCaptain: z.string().optional(),
  submittedAt: z.string(),
  decidedAt: z.string().optional(),
  revision: z.number().int().min(1),
})
