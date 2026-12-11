/**
 * GrowSphere API contract.
 *
 * Field names and enum values are exactly the PostgreSQL columns and CHECK
 * values in GrowSphere_PostgreSQL_Schema.sql (snake_case, uppercase codes), so
 * a response is a table row, or a row of one of the schema's views, plus the
 * nested lists named below. Covers every table in the schema: CORE (01-04, 08-11),
 * SECONDARY (04B-07: paths, feed, Q&A, challenges, projects, mentorship, resources,
 * polls, opportunities) and PREVIEW (12-13: rewards, games), plus the admin actions.
 *
 * Nothing here is imported by running code yet. It is the target shape for
 * the route handlers and for openapi.yaml.
 */

export type Id = string // text primary keys (uuid text, or the Figma string ids)
export type Timestamp = string // timestamptz, ISO 8601
export type DateOnly = string // date, YYYY-MM-DD

// ---------------------------------------------------------------- envelopes
export type Page = { total: number; limit: number; offset: number }
export type ListResponse<T> = { data: T[]; meta: Page }
export type ItemResponse<T> = { data: T }
export type ErrorResponse = {
  error: { code: ErrorCode; message: string; details?: Record<string, unknown> }
}
export type ErrorCode =
  | 'VALIDATION_FAILED' // 400
  | 'NOT_FOUND' // 404
  | 'CONFLICT' // 409 duplicate, already joined, allowance used up
  | 'FORBIDDEN' // 403 consent or visibility rule
  | 'INTERNAL' // 500

// ----------------------------------------------------------- 01 identity
export type WorkArrangement = 'REMOTE' | 'HYBRID' | 'IN_OFFICE'
export type RoleCode = 'EMPLOYEE' | 'PLATFORM_ADMIN' | 'BUSINESS_VIEWER' | 'DEMO_FACILITATOR'

export type Community = {
  id: Id
  name: string
  description: string | null
  accent_color: string | null
  created_at: Timestamp
}

/** employees row. Returned only for the signed-in employee (GET /me). */
export type Employee = {
  id: Id
  workday_id: string | null
  email: string | null
  full_name: string
  first_name: string | null
  job_title: string | null
  department: string | null
  team: string | null
  organisation: string
  community_id: Id | null
  office_location: string | null
  timezone: string | null
  work_arrangement: WorkArrangement | null
  joined_on: DateOnly | null
  onboarded_at: Timestamp | null
  is_active: boolean
  is_synthetic: boolean
  avatar_url: string | null
  created_at: Timestamp
}

/** What other employees may see: no email, Workday id or work arrangement. */
export type EmployeePublic = Pick<
  Employee,
  'id' | 'full_name' | 'first_name' | 'job_title' | 'team' | 'community_id' | 'avatar_url'
>

export type ProfileVisibility = string // schema default 'PRIVATE'; other values not constrained

export type EmployeeProfile = {
  employee_id: Id
  introduction: string | null
  learning_aspirations: string | null
  interests: string[]
  skills: string[]
  participation_mode: string | null
  availability: string | null
  mentor_discovery: boolean
  matching_consent: boolean
  achievement_visibility: boolean
  leaderboard_visibility: boolean
  ai_personalisation: boolean
  profile_visibility: ProfileVisibility
  notification_preferences: Record<string, unknown>
  updated_at: Timestamp
}

/** GET /me */
export type Me = Employee & { profile: EmployeeProfile; roles: RoleCode[] }
/** PATCH /me/profile: any subset of these columns. */
export type ProfileUpdate = Partial<
  Omit<EmployeeProfile, 'employee_id' | 'updated_at'>
>

// ----------------------------------------------------------- 02 guilds
export type GuildCategoryCode =
  | 'TECHNOLOGY'
  | 'PROFESSIONAL'
  | 'SPORTS'
  | 'CREATIVE'
  | 'GAMING'
  | 'SOCIAL'
export type GuildCategory = { code: GuildCategoryCode; name: string }
export type GuildStatus = 'ACTIVE' | 'SUSPENDED' | 'ARCHIVED'

export type Guild = {
  id: Id
  name: string
  short_name: string | null
  category_code: GuildCategoryCode
  description: string | null
  objective: string | null
  icon: string | null
  accent_color: string | null
  soft_color: string | null
  cover_url: string | null
  tags: string[]
  status: GuildStatus
  created_by: Id | null
  created_at: Timestamp
}
/** GET /guilds: a guild plus counts. member_count counts ACTIVE memberships only. */
export type GuildListItem = Guild & { member_count: number; upcoming_activity_count: number }
/** GET /guilds/{id}: also tells the caller their own membership. */
export type GuildDetail = GuildListItem & { my_membership: GuildMembership | null }

export type GuildRole = 'MEMBER' | 'CAPTAIN' | 'CO_CAPTAIN' | 'DRIVER'
export type MembershipStatus = 'ACTIVE' | 'LEFT'
export type GuildMembership = {
  guild_id: Id
  employee_id: Id
  role_code: GuildRole
  status: MembershipStatus
  joined_at: Timestamp
  left_at: Timestamp | null // set if and only if status is LEFT
}
/** GET /guilds/{id}/members */
export type GuildMember = GuildMembership & { employee: EmployeePublic }

export type GuildProposalStatus = 'DRAFT' | 'PENDING_APPROVAL' | 'APPROVED' | 'REJECTED'
export type GuildProposal = {
  id: Id
  proposed_by: Id
  name: string
  category_code: GuildCategoryCode
  description: string | null
  objective: string | null
  expected_activities: string | null
  proposed_captain_id: Id | null
  status: GuildProposalStatus
  reviewed_by: Id | null
  reviewed_at: Timestamp | null
  created_guild_id: Id | null
  created_at: Timestamp
}
/** POST /guild-proposals */
export type GuildProposalCreate = Pick<GuildProposal, 'name' | 'category_code'> &
  Partial<Pick<GuildProposal, 'description' | 'objective' | 'expected_activities' | 'proposed_captain_id'>>

export type GuildGroupType = 'CHAPTER' | 'PERMANENT_SQUAD' | 'TEMPORARY_SQUAD'
export type GuildGroup = {
  id: Id
  guild_id: Id
  name: string
  group_type: GuildGroupType
  location: string | null
  objective: string | null
  lead_id: Id | null
  starts_at: Timestamp | null
  ends_at: Timestamp | null
  member_count: number
}

// ----------------------------------------------------------- 03 activities
export type ParticipationMode = 'VIRTUAL' | 'HYBRID' | 'IN_PERSON'
export type ActivityStatus = 'DRAFT' | 'PENDING_APPROVAL' | 'PUBLISHED' | 'COMPLETED' | 'CANCELLED'
export type Activity = {
  id: Id
  guild_id: Id | null // guild_id and community_id are never both set
  community_id: Id | null
  created_by: Id | null
  title: string
  description: string | null
  category: string
  participation_mode: ParticipationMode
  starts_at: Timestamp | null
  ends_at: Timestamp | null
  timezone: string | null
  location: string | null
  meeting_url: string | null
  capacity: number | null
  registration_closes_at: Timestamp | null
  status: ActivityStatus
  approval_required: boolean
  reviewed_by: Id | null
  is_preview: boolean
  created_at: Timestamp
}
/** GET /activities and /activities/{id}. my_registration is the caller's own. */
export type ActivityDetail = Activity & {
  collaborating_guild_ids: Id[]
  registered_count: number
  my_registration: ActivityRegistration | null
}

export type RegistrationStatus = 'REGISTERED' | 'ATTENDED' | 'NOT_ATTENDED' | 'CANCELLED'
export type ActivityRegistration = {
  activity_id: Id
  employee_id: Id
  status: RegistrationStatus
  registered_at: Timestamp
  cancelled_at: Timestamp | null
  attended_at: Timestamp | null
  verified_by: Id | null // ATTENDED needs attended_at and verified_by
  xp_guild_id: Id | null
}
/** POST /activities/{id}/registrations/{employee_id}/attendance (organiser only) */
export type AttendanceVerification = { attended: boolean }

// ----------------------------------------------------------- 04 learning
export type Course = {
  id: Id
  guild_id: Id
  title: string
  description: string | null
  creator_id: Id | null
  format: string
  difficulty: string | null
  duration_minutes: number | null
  external_url: string | null
  completion_xp: number
  art: string | null
  status: string // schema default 'PUBLISHED'
  created_at: Timestamp
}
export type CourseModule = {
  id: Id
  course_id: Id
  title: string
  position: number
  completion_xp: number
}
export type Lesson = {
  id: Id
  module_id: Id
  course_id: Id
  title: string
  position: number
  content: string | null
  resource_url: string | null
  duration_minutes: number | null
  required: boolean
}
export type Cohort = {
  id: Id
  course_id: Id
  name: string
  facilitator_id: Id | null
  starts_at: Timestamp | null
  ends_at: Timestamp | null
  capacity: number | null
}
/** GET /courses/{id} */
export type CourseDetail = Course & {
  modules: (CourseModule & { lessons: Lesson[] })[]
  cohorts: Cohort[]
  my_enrolment: CourseEnrolment | null
}

export type EnrolmentStatus = 'ENROLLED' | 'COMPLETED' | 'WITHDRAWN'
export type CourseEnrolment = {
  id: Id
  employee_id: Id
  course_id: Id
  guild_id: Id
  cohort_id: Id | null
  status: EnrolmentStatus
  enrolled_at: Timestamp
  completed_at: Timestamp | null
}
/** POST /courses/{id}/enrolments. Needs an ACTIVE membership of the course's guild. */
export type EnrolmentCreate = { cohort_id?: Id | null }

/** Row of view v_course_progress. GET /me/enrolments returns enrolment + progress. */
export type CourseProgress = {
  enrolment_id: Id
  employee_id: Id
  course_id: Id
  guild_id: Id
  status: EnrolmentStatus
  required_lessons: number
  completed_lessons: number
  progress_percent: number | null // null when the course has no required lessons
}
/** completed_lesson_ids is an extra beyond the table columns: the lessons this enrolment has finished. */
export type MyEnrolment = CourseEnrolment & { course: Course; progress: CourseProgress; completed_lesson_ids: Id[] }

export type LessonCompletion = {
  enrolment_id: Id
  lesson_id: Id
  course_id: Id
  completed_at: Timestamp
}
/** POST /enrolments/{id}/lesson-completions */
export type LessonCompletionCreate = { lesson_id: Id }

export type QuizQuestionType = 'SINGLE_SELECT' | 'MULTI_SELECT'
export type Quiz = {
  id: Id
  course_id: Id
  lesson_id: Id | null
  title: string
  passing_score: number // 0-100
  pass_xp: number
  required: boolean
}
/** GET /quizzes/{id}. Options never include is_correct. */
export type QuizDetail = Quiz & {
  questions: {
    id: Id
    quiz_id: Id
    question: string
    question_type: QuizQuestionType
    position: number
    options: { id: Id; question_id: Id; label: string }[]
  }[]
}
/** POST /quizzes/{id}/attempts */
export type QuizAttemptCreate = {
  enrolment_id: Id
  answers: { question_id: Id; option_ids: Id[] }[]
}
export type QuizAttempt = {
  id: Id
  enrolment_id: Id
  quiz_id: Id
  course_id: Id
  score: number // 0-100
  passed: boolean
  submitted_at: Timestamp
}
/** Response to a quiz attempt: marking, per-question explanation, and any XP given. */
export type QuizAttemptResult = QuizAttempt & {
  review: { question_id: Id; correct: boolean; explanation: string | null }[]
  xp_transaction: XpTransaction | null // only the first pass earns XP
}

// ----------------------------------------------------------- 11 XP, events, achievements, notifications
export type XpVerification = 'VERIFIED' | 'PENDING' | 'REJECTED'
export type XpTransaction = {
  id: Id
  employee_id: Id
  guild_id: Id
  business_key: string // unique per employee: a repeat request returns the existing row
  source_activity_id: string
  event_type: string
  amount: number // never 0
  reason: string
  rule_code: string | null
  eligibility_rule: string | null
  verification_status: XpVerification
  source_event_id: Id | null
  is_seeded: boolean
  occurred_at: Timestamp
}
export type XpRule = {
  code: string
  event_type: string
  amount: number
  description: string | null
  enabled: boolean
}
export type XpLevel = { name: string; min_xp: number }

/**
 * Row of view v_guild_progression. XP, level and progress are always calculated
 * from VERIFIED xp_transactions and are never stored.
 * GET /me/progression returns one row per guild the caller belongs to.
 */
export type GuildProgression = {
  employee_id: Id
  guild_id: Id
  lifetime_xp: number
  level_name: string
  min_xp: number
  next_level_xp: number | null // null at the top level
  progress_percent: number
  xp_remaining: number
}

/** Row of function guild_leaderboard(). Only employees with leaderboard_visibility = true appear. */
export type LeaderboardRow = {
  rank: number
  employee_id: Id
  full_name: string
  eligible_xp: number
}

export type EventExecutionMode = 'LOCAL' | 'MOCK_ADAPTER' | 'PREVIEW'
export type EventProvenance = 'SEEDED_HISTORY' | 'LIVE_PROTOTYPE' | 'MOCK_EXTERNAL_TRANSACTION'
/** Ids, types and times only: engagement_events never holds free text, location or attendance detail. */
export type EngagementEvent = {
  id: Id
  employee_id: Id
  guild_id: Id | null
  event_type: string
  source_module: string
  related_entity_type: string | null
  related_entity_id: string | null
  agent_action_id: Id | null
  source_action_key: string | null
  dedupe_key: string
  occurred_at: Timestamp
  outcome: string
  execution_mode: EventExecutionMode
  provenance: EventProvenance
  meaningful: boolean // true only for LOCAL events of the types allowed by the schema CHECK
  work_arrangement_at_event: string | null
  community_id_at_event: Id | null
}

export type AchievementDefinition = {
  id: Id
  guild_id: Id
  name: string
  category: string | null
  description: string | null
  rule_json: Record<string, unknown>
  icon: string | null
  tone: string | null
}
export type EmployeeAchievement = {
  employee_id: Id
  achievement_id: Id
  guild_id: Id
  unlocked_at: Timestamp
  source_event_id: Id | null
}
/** GET /achievements: every definition, with the caller's unlock if any. */
export type AchievementItem = AchievementDefinition & { unlocked_at: Timestamp | null }

export type Notification = {
  id: Id
  employee_id: Id
  notification_type: string
  title: string
  detail: string | null
  related_path: string | null
  source_event_id: Id | null
  created_at: Timestamp
  read_at: Timestamp | null // null means unread
}

// ----------------------------------------------------------- 08 Copilot
export type Agent = {
  id: string // 'auto' | 'buddy' | 'guild' | 'support' | 'forms' | 'connection' | 'activity' | 'recognition'
  name: string
  purpose: string | null
  icon: string | null
  tone: string | null
  suggested_prompts: string[]
  enabled: boolean
}
export type Conversation = {
  id: Id
  employee_id: Id
  agent_id: string
  title: string | null
  context: Record<string, unknown>
  created_at: Timestamp
  updated_at: Timestamp
  deleted_at: Timestamp | null
}
/** POST /conversations */
export type ConversationCreate = { agent_id: string; title?: string; context?: Record<string, unknown> }

export type MessageRole = 'USER' | 'ASSISTANT' | 'TOOL'
export type ConversationMessage = {
  id: Id
  conversation_id: Id
  agent_id: string | null
  role: MessageRole
  body: string | null
  structured_content: Record<string, unknown> // cards, proposed actions
  created_at: Timestamp
}
/** POST /conversations/{id}/messages. Returns the user message and the reply. */
export type MessageCreate = { body: string }
export type MessageExchange = { user_message: ConversationMessage; reply: ConversationMessage }

export type AgentActionStatus =
  | 'RECOMMENDED'
  | 'PROPOSED'
  | 'AWAITING_APPROVAL'
  | 'APPROVED'
  | 'EXECUTING'
  | 'COMPLETED'
  | 'FAILED'
  | 'DECLINED'
  | 'CANCELLED'
  | 'DEPENDENCY_SKIPPED'
export type AgentAction = {
  id: Id
  employee_id: Id
  agent_id: string
  conversation_id: Id | null
  plan_id: Id | null
  guild_id: Id | null
  action_type: string
  source: string | null
  target_entity_type: string | null
  target_entity_id: string | null
  parameters: Record<string, unknown>
  approval_required: boolean
  execution_mode: EventExecutionMode // PREVIEW actions can never reach COMPLETED
  status: AgentActionStatus
  idempotency_key: string // unique per employee: repeating a request returns the same action
  result: Record<string, unknown> | null
  message: string | null
  created_at: Timestamp
  completed_at: Timestamp | null // required when status is COMPLETED
}
/** GET /agent-actions/{id} adds the dependency ids and the status history. */
export type AgentActionDetail = AgentAction & {
  depends_on: Id[]
  transitions: AgentActionTransition[]
}
export type AgentActionTransition = {
  id: number
  action_id: Id
  from_status: AgentActionStatus | null
  to_status: AgentActionStatus
  detail: string | null
  created_at: Timestamp
}
/** POST /agent-actions */
export type AgentActionCreate = Pick<
  AgentAction,
  'agent_id' | 'action_type' | 'idempotency_key'
> &
  Partial<
    Pick<
      AgentAction,
      | 'conversation_id'
      | 'guild_id'
      | 'source'
      | 'target_entity_type'
      | 'target_entity_id'
      | 'parameters'
      | 'execution_mode'
    >
  > & { depends_on?: Id[] }
/** POST /agent-actions/{id}/approval. reviewed_parameters is what the person actually saw. */
export type ApprovalDecision = 'APPROVED' | 'DECLINED' | 'CANCELLED'
export type AgentActionApprovalCreate = {
  decision: ApprovalDecision
  reviewed_parameters: Record<string, unknown>
}
export type AgentActionApproval = {
  id: Id
  action_id: Id
  employee_id: Id
  decision: ApprovalDecision
  reviewed_parameters: Record<string, unknown>
  decided_at: Timestamp
}

// ----------------------------------------------------------- 09 forms (mock organisational adapters)
export type Form = {
  id: Id
  title: string
  description: string | null
  version: number
  due_at: Timestamp | null
  schema_json: Record<string, unknown>
  is_mock: boolean
}
export type FormAssignmentStatus =
  | 'PENDING'
  | 'IN_PROGRESS'
  | 'DRAFT_SAVED'
  | 'READY_FOR_REVIEW'
  | 'AWAITING_APPROVAL'
  | 'MOCK_SUBMITTED'
  | 'FAILED'
export type FormAssignment = {
  id: Id
  form_id: Id
  employee_id: Id
  status: FormAssignmentStatus
  assigned_at: Timestamp
}
/** GET /me/form-assignments */
export type MyFormAssignment = FormAssignment & {
  form: Form
  responses: Record<string, unknown> | null
  submission: FormSubmission | null
}
/** PUT /form-assignments/{id}/responses */
export type FormResponseUpdate = { responses: Record<string, unknown> }
export type FormSubmission = {
  id: Id
  assignment_id: Id
  action_id: Id | null
  submitted_responses: Record<string, unknown>
  confirmation_id: string
  submitted_at: Timestamp
  execution_mode: 'MOCK_ADAPTER' // always; nothing is sent to a real system
}

// ----------------------------------------------------------- 10 recognition and connections
export type AppreciationAllowance = {
  employee_id: Id
  period_start: DateOnly
  period_end: DateOnly
  allowance: number
  remaining: number // from v_appreciation_remaining
}
export type Recognition = {
  id: Id
  sender_id: Id
  recipient_id: Id
  guild_id: Id | null
  category: string
  message: string
  visibility: string
  allowance_period_start: DateOnly | null
  idempotency_key: string // unique per sender
  is_seeded: boolean
  created_at: Timestamp
}
/** GET /recognitions?direction=received|sent */
export type RecognitionItem = Recognition & { sender: EmployeePublic; recipient: EmployeePublic }
/** POST /recognitions. Cannot be sent to yourself; uses one of the sender's allowance. */
export type RecognitionCreate = Pick<
  Recognition,
  'recipient_id' | 'category' | 'message' | 'visibility' | 'idempotency_key'
> &
  Partial<Pick<Recognition, 'guild_id'>>
export type RecognitionCreated = { recognition: Recognition; allowance: AppreciationAllowance }

export type TopicSource = 'EMPLOYEE' | 'AI' | 'SEEDED'
export type MatchFormat = 'ONE_TO_ONE' | 'SMALL_GROUP' | 'EITHER'
export type Topic = {
  id: Id
  title: string
  description: string | null
  category: string | null
  source: TopicSource
  created_by: Id | null
  duration_minutes: number | null
  mode: string | null
  match_format: MatchFormat | null
  icon: string | null
  is_preview: boolean
  created_at: Timestamp
  my_interest: TopicInterestStatus | null
}
export type TopicInterestStatus = 'INTERESTED' | 'SKIPPED'
/** PUT /topics/{id}/interest */
export type TopicInterestUpdate = { status: TopicInterestStatus }

export type IntroductionStatus =
  | 'CONSENT_PENDING'
  | 'ACCEPTED'
  | 'DECLINED'
  | 'CANCELLED'
  | 'MEETING_PROPOSED'
  | 'COMPLETED'
export type ConsentStatus = 'PENDING' | 'ACCEPTED' | 'DECLINED'
export type Introduction = {
  id: Id
  requester_id: Id
  topic_id: Id | null
  topic: string
  message: string | null
  status: IntroductionStatus
  execution_mode: string
  created_at: Timestamp
  completed_at: Timestamp | null
}
export type MeetingProposal = {
  id: Id
  introduction_id: Id
  proposed_start: Timestamp | null
  duration_minutes: number | null
  mode: string | null
  agenda: string | null
  status: string
  is_mock: boolean
  external_reference: string | null
}
/** GET /introductions. Participants are the people the requester asked, with their consent status. */
export type IntroductionDetail = Introduction & {
  requester: EmployeePublic
  participants: { employee_id: Id; consent_status: ConsentStatus; responded_at: Timestamp | null }[]
  meeting_proposal: MeetingProposal | null
}
/** POST /introductions. Needs matching_consent on both profiles. */
export type IntroductionCreate = { recipient_id: Id; topic: string; topic_id?: Id; message?: string }
/** POST /introductions/{id}/response, by the recipient. */
export type IntroductionResponse = { consent: 'ACCEPTED' | 'DECLINED' }

// ----------------------------------------------------------- 14 derived read models (insights)
/** Row of v_live_kpis. Counts live (LIVE_PROTOTYPE) events only; never person-level. */
export type LiveKpis = {
  meaningful_employees: number
  learning_modules_completed: number
  courses_completed: number
  employees_quizzes_passed: number
  verified_attendances: number
}
export type LiveRecognitionMetrics = {
  appreciation_count: number
  employees_giving: number
  employees_recognised: number
}
export type AgentExecutionMetric = {
  agent_id: string
  execution_mode: EventExecutionMode
  completed: number
  attempted: number
  completion_rate: number | null
}
/**
 * Row of v_live_participation_by_arrangement. Groups smaller than meta.min_group_size
 * come back with suppressed = true and null numbers, so nobody can be singled out.
 */
export type ParticipationByArrangement = {
  work_arrangement: WorkArrangement | null
  suppressed: boolean
  eligible_employees: number | null
  active_employees: number | null
  participation_rate: number | null
}
export type AcceptedIntroductionPairs = {
  total: number
  cross_team: number | null // null when team is unknown
}

// =====================================================================
// Everything below completes the schema: gaps in CORE, then SECONDARY and PREVIEW.
// =====================================================================

// ----------------------------------------------------------- gaps in CORE
/** guild_group_members. GET /guild-groups/{id}/members */
export type GuildGroupMember = {
  group_id: Id
  guild_id: Id
  employee_id: Id
  joined_at: Timestamp
  employee: EmployeePublic
}
/** employee_roles. Only PLATFORM_ADMIN can read or change another employee's roles. */
export type RoleAssignment = { employee_id: Id; role_code: RoleCode }
export type RolesUpdate = { role_codes: RoleCode[] }

/** quiz_attempt_answers. GET /quiz-attempts/{id} */
export type QuizAttemptDetail = QuizAttempt & {
  answers: { question_id: Id; option_id: Id }[]
}

/** meeting_proposals. POST /introductions/{id}/meeting-proposals */
export type MeetingProposalCreate = {
  proposed_start: Timestamp
  duration_minutes: number
  mode?: string
  agenda?: string
}

/** agent_plans. A plan groups the actions an agent proposes for one goal. */
export type AgentPlan = {
  id: Id
  conversation_id: Id | null
  employee_id: Id
  goal: string
  created_at: Timestamp
}
export type AgentPlanDetail = AgentPlan & { actions: AgentAction[] }
export type AgentPlanCreate = { goal: string; conversation_id?: Id }

/** knowledge_documents and knowledge_sections: what the Copilot answers from. */
export type KnowledgeDocument = {
  id: Id
  title: string
  category: string | null
  is_synthetic: boolean
  source_url: string | null
}
export type KnowledgeSection = {
  id: Id
  document_id: Id
  heading: string | null
  content: string
  position: number
}
export type KnowledgeDocumentDetail = KnowledgeDocument & { sections: KnowledgeSection[] }
/** GET /knowledge/search?q= (full-text search over knowledge_sections.content) */
export type KnowledgeSearchHit = {
  document_id: Id
  document_title: string
  section_id: Id
  heading: string | null
  snippet: string
}

/** missions and employee_missions */
export type Mission = {
  id: Id
  guild_id: Id
  title: string
  rule_json: Record<string, unknown>
  starts_at: Timestamp | null
  ends_at: Timestamp | null
}
export type MissionItem = Mission & { my_status: string | null; my_completed_at: Timestamp | null }
export type EmployeeMission = {
  employee_id: Id
  mission_id: Id
  status: string // schema default 'IN_PROGRESS'
  completed_at: Timestamp | null
}

// ----------------------------------------------------------- 04B learning paths, announcements
export type LearningPath = { id: Id; guild_id: Id; title: string; description: string | null }
export type LearningPathDetail = LearningPath & {
  courses: { course_id: Id; position: number; course: Course }[]
}
export type CommunityAnnouncement = {
  id: Id
  community_id: Id
  author_id: Id | null
  title: string
  body: string | null
  created_at: Timestamp
}
export type AnnouncementCreate = { title: string; body?: string }

// ----------------------------------------------------------- 05 feed and Q&A
export type GuildPost = {
  id: Id
  guild_id: Id
  author_id: Id
  post_type: string // schema default 'DISCUSSION'
  body: string
  related_entity_type: string | null
  related_entity_id: string | null
  created_at: Timestamp
}
export type PostItem = GuildPost & {
  author: EmployeePublic
  reaction_counts: Record<string, number>
  comment_count: number
  my_reaction: string | null
}
export type PostCreate = {
  body: string
  post_type?: string
  related_entity_type?: string
  related_entity_id?: string
}
export type PostReaction = { post_id: Id; employee_id: Id; reaction: string; created_at: Timestamp }
/** PUT /posts/{id}/reaction. One reaction per employee and post. */
export type ReactionUpdate = { reaction: string }
export type PostComment = {
  id: Id
  post_id: Id
  author_id: Id
  body: string
  created_at: Timestamp
}
export type PostCommentItem = PostComment & { author: EmployeePublic }
export type CommentCreate = { body: string }

export type Question = {
  id: Id
  guild_id: Id
  author_id: Id
  title: string
  description: string
  tags: string[]
  created_at: Timestamp
}
export type VoteValue = -1 | 1
export type QuestionItem = Question & {
  author: EmployeePublic
  answer_count: number
  vote_score: number // sum of question_votes.vote
  my_vote: VoteValue | null
  has_accepted_answer: boolean
}
export type Answer = {
  id: Id
  question_id: Id
  author_id: Id
  body: string
  accepted_at: Timestamp | null // at most one accepted answer per question
  created_at: Timestamp
}
export type AnswerItem = Answer & {
  author: EmployeePublic
  vote_score: number
  my_vote: VoteValue | null
}
export type QuestionDetail = QuestionItem & { answers: AnswerItem[] }
export type QuestionCreate = { title: string; description: string; tags?: string[] }
export type AnswerCreate = { body: string }
/** PUT /questions/{id}/vote and PUT /answers/{id}/vote */
export type VoteUpdate = { vote: VoteValue }

// ----------------------------------------------------------- 06 challenges and projects
export type ChallengeFormat = 'INDIVIDUAL' | 'TEAM'
export type EvaluationMode = 'MANUAL' | 'EXTERNAL' | 'MOCK'
export type Challenge = {
  id: Id
  guild_id: Id
  title: string
  description: string | null
  challenge_type: string | null
  difficulty: string | null
  format: ChallengeFormat
  starts_at: Timestamp | null
  deadline_at: Timestamp | null
  xp_award: number
  reward_points: number
  evaluation_mode: EvaluationMode
  rules: Record<string, unknown>
  status: string // schema default 'OPEN'
  created_by: Id | null
}
export type ChallengeDetail = Challenge & {
  collaborating_guild_ids: Id[]
  entry_count: number
  my_entry: ChallengeEntry | null
}
export type ChallengeCreate = Pick<Challenge, 'title' | 'format'> &
  Partial<
    Pick<
      Challenge,
      | 'description'
      | 'challenge_type'
      | 'difficulty'
      | 'starts_at'
      | 'deadline_at'
      | 'xp_award'
      | 'reward_points'
      | 'evaluation_mode'
      | 'rules'
    >
  > & { collaborating_guild_ids?: Id[] }

export type ChallengeEntryStatus =
  | 'JOINED'
  | 'DRAFT'
  | 'SUBMITTED'
  | 'UNDER_EVALUATION'
  | 'EVALUATED'
  | 'COMPLETED'
export type ChallengeEntry = {
  id: Id
  challenge_id: Id
  owner_id: Id
  title: string | null
  description: string | null
  submission_url: string | null
  status: ChallengeEntryStatus
  joined_at: Timestamp
  submitted_at: Timestamp | null
}
export type ChallengeEvaluation = {
  id: Id
  entry_id: Id
  evaluator_id: Id | null
  score: number | null
  feedback: string | null
  evaluation_mode: string
  external_reference: string | null
  verified: boolean
  evaluated_at: Timestamp
}
export type ChallengeEntryDetail = ChallengeEntry & {
  member_ids: Id[]
  evaluation: ChallengeEvaluation | null
}
/** PATCH /challenge-entries/{id}: save a draft, or submit it. */
export type ChallengeEntryUpdate = {
  title?: string
  description?: string
  submission_url?: string
  status?: 'DRAFT' | 'SUBMITTED'
}
/** POST /challenge-entries/{id}/evaluation (evaluator only). XP is given when verified. */
export type EvaluationCreate = { score?: number; feedback?: string; verified: boolean }
/** POST /challenge-entries/{id}/members (team challenges) */
export type EntryMemberAdd = { employee_id: Id }

export type ProjectStage =
  | 'IDEA'
  | 'TEAM_FORMATION'
  | 'IN_PROGRESS'
  | 'DEMO_READY'
  | 'COMPLETED'
export type Project = {
  id: Id
  guild_id: Id
  creator_id: Id
  title: string
  description: string | null
  problem_statement: string | null
  expected_outcome: string | null
  required_skills: string[]
  stage: ProjectStage
  openings: number | null
  repository_url: string | null
  created_at: Timestamp
}
export type ProjectMemberStatus =
  | 'INTERESTED'
  | 'JOIN_REQUESTED'
  | 'ACCEPTED'
  | 'ACTIVE'
  | 'DECLINED'
  | 'COMPLETED'
export type ProjectMember = {
  project_id: Id
  employee_id: Id
  role: string // schema default 'CONTRIBUTOR'
  status: ProjectMemberStatus
  requested_at: Timestamp
}
export type ProjectMilestone = {
  id: Id
  project_id: Id
  title: string
  due_at: Timestamp | null
  completed_at: Timestamp | null
  verified_by: Id | null
}
export type ProjectUpdate = {
  id: Id
  project_id: Id
  author_id: Id
  body: string
  created_at: Timestamp
}
export type ProjectDetail = Project & {
  collaborating_guild_ids: Id[]
  members: (ProjectMember & { employee: EmployeePublic })[]
  milestones: ProjectMilestone[]
  my_membership: ProjectMember | null
}
export type ProjectCreate = Pick<Project, 'title'> &
  Partial<
    Pick<
      Project,
      | 'description'
      | 'problem_statement'
      | 'expected_outcome'
      | 'required_skills'
      | 'openings'
      | 'repository_url'
    >
  > & { collaborating_guild_ids?: Id[] }
/** PATCH /projects/{id} (creator only) */
export type ProjectUpdateInput = Partial<
  Pick<Project, 'title' | 'description' | 'stage' | 'openings' | 'repository_url'>
>
/** POST /projects/{id}/members: ask to join. */
export type ProjectJoinRequest = { role?: string }
/** PATCH /projects/{id}/members/{employee_id} (creator decides) */
export type ProjectMemberDecision = { status: 'ACCEPTED' | 'ACTIVE' | 'DECLINED' | 'COMPLETED' }
export type MilestoneCreate = { title: string; due_at?: Timestamp }
/** PATCH /project-milestones/{id} */
export type MilestoneUpdate = { completed: boolean }
export type ProjectUpdateCreate = { body: string }

// ----------------------------------------------------------- 07 mentorship, resources, polls, opportunities
export type Mentor = {
  id: Id
  guild_id: Id
  employee_id: Id
  expertise: string[]
  availability: string | null
  mode: string | null
  introduction: string | null
  active: boolean
}
/** Only employees with mentor_discovery turned on appear as mentors. */
export type MentorItem = Mentor & { employee: EmployeePublic }
export type MentorshipRequestStatus =
  | 'AWAITING_RESPONSE'
  | 'ACCEPTED'
  | 'DECLINED'
  | 'ACTIVE'
  | 'COMPLETED'
  | 'CANCELLED'
export type MentorshipRequest = {
  id: Id
  mentor_id: Id
  employee_id: Id
  objective: string
  status: MentorshipRequestStatus
  created_at: Timestamp
}
export type MentorshipMilestone = {
  id: Id
  request_id: Id
  goal: string
  due_at: Timestamp | null
  completed_at: Timestamp | null
}
export type MentorshipRequestDetail = MentorshipRequest & {
  mentor: MentorItem
  milestones: MentorshipMilestone[]
}
export type MentorshipRequestCreate = { objective: string }
/** PATCH /mentorship-requests/{id}: the mentor answers, or either side ends it. */
export type MentorshipRequestUpdate = {
  status: 'ACCEPTED' | 'DECLINED' | 'ACTIVE' | 'COMPLETED' | 'CANCELLED'
}
export type MentorshipMilestoneCreate = { goal: string; due_at?: Timestamp }
export type MentorshipMilestoneUpdate = { completed: boolean }

export type Resource = {
  id: Id
  guild_id: Id
  contributor_id: Id | null
  title: string
  resource_type: string
  description: string | null
  url: string | null
  tags: string[]
  created_at: Timestamp
}
export type ResourceItem = Resource & { bookmarked: boolean }
export type ResourceCreate = Pick<Resource, 'title' | 'resource_type'> &
  Partial<Pick<Resource, 'description' | 'url' | 'tags'>>

export type Poll = {
  id: Id
  guild_id: Id
  author_id: Id | null
  question: string
  anonymous: boolean
  closes_at: Timestamp | null
  created_at: Timestamp
}
export type PollOption = { id: Id; poll_id: Id; label: string }
/** Anonymous polls never reveal who voted. */
export type PollDetail = Poll & {
  options: (PollOption & { vote_count: number })[]
  my_option_id: Id | null
}
export type PollCreate = { question: string; options: string[]; anonymous?: boolean; closes_at?: Timestamp }
/** POST /polls/{id}/votes. One vote per employee and poll. */
export type PollVoteCreate = { option_id: Id }
export type PollVote = { poll_id: Id; employee_id: Id; option_id: Id; voted_at: Timestamp }

export type Opportunity = {
  id: Id
  guild_id: Id
  title: string
  opportunity_type: string
  required_skills: string[]
  commitment: string | null
  related_entity_type: string | null
  related_entity_id: string | null
  status: string // schema default 'OPEN'
}
export type OpportunityItem = Opportunity & { my_interest: string | null }
export type OpportunityInterest = {
  opportunity_id: Id
  employee_id: Id
  status: string
  created_at: Timestamp
}

// ----------------------------------------------------------- 12 rewards (PREVIEW: points only, no redemption)
export type RewardWallet = { employee_id: Id; guild_id: Id; created_at: Timestamp }
/** Row of view v_reward_wallet_balances */
export type RewardBalance = { employee_id: Id; guild_id: Id; reward_points: number }
export type RewardPointTransaction = {
  id: Id
  employee_id: Id
  guild_id: Id
  amount: number
  reason: string
  business_key: string
  is_seeded: boolean
  created_at: Timestamp
}
export type RewardCatalogueItem = {
  id: Id
  title: string
  category: string
  description: string | null
  point_cost: number
  is_preview: boolean
}
/** Visible only to PLATFORM_ADMIN and BUSINESS_VIEWER. */
export type GuildRewardBudget = {
  guild_id: Id
  period_start: DateOnly
  period_end: DateOnly
  allocated_amount: number
  currency: string // 3 letters
}

// ----------------------------------------------------------- 13 games (PREVIEW)
export type Game = {
  id: Id
  title: string
  category: string | null
  description: string | null
  min_players: number | null
  max_players: number | null
  duration_minutes: number | null
  icon: string | null
  tone: string | null
  is_preview: boolean
}
export type GameRoom = {
  id: Id
  game_id: Id
  guild_id: Id | null // guild_id and community_id are never both set
  community_id: Id | null
  host_id: Id | null
  title: string
  starts_at: Timestamp | null
  capacity: number | null
  visibility: string | null
  status: string // schema default 'PREVIEW'
}
export type GameRoomMember = { room_id: Id; employee_id: Id; status: string }
export type GameRoomDetail = GameRoom & {
  game: Game
  member_count: number
  my_membership: GameRoomMember | null
}
export type GameRoomCreate = Pick<GameRoom, 'game_id' | 'title'> &
  Partial<Pick<GameRoom, 'guild_id' | 'community_id' | 'starts_at' | 'capacity' | 'visibility'>>
/** PUT /game-rooms/{id}/membership */
export type GameRoomMembershipUpdate = { status: 'INTERESTED' | 'JOINED' | 'LEFT' }

// ----------------------------------------------------------- 14 chart fixtures
/** sample_metric_history: labelled sample data for charts, not real employees. */
export type SampleMetric = {
  id: Id
  metric_code: string
  period_start: DateOnly
  period_end: DateOnly
  dimensions: Record<string, unknown>
  metric_value: number
  unit: string
}

// ----------------------------------------------------------- admin and organiser actions
export type ReviewDecision = { decision: 'APPROVED' | 'REJECTED'; note?: string }
/** PATCH /guilds/{id}: captain, co-captain or PLATFORM_ADMIN. */
export type GuildUpdate = Partial<
  Pick<
    Guild,
    | 'name'
    | 'short_name'
    | 'description'
    | 'objective'
    | 'icon'
    | 'accent_color'
    | 'soft_color'
    | 'cover_url'
    | 'tags'
    | 'status'
  >
>
/** PUT /guilds/{id}/members/{employee_id}/role. Only one captain and one co-captain per guild. */
export type GuildRoleUpdate = { role_code: GuildRole }
export type GuildGroupCreate = Pick<GuildGroup, 'name' | 'group_type'> &
  Partial<Pick<GuildGroup, 'location' | 'objective' | 'lead_id' | 'starts_at' | 'ends_at'>>
/** POST /activities. Guild activities that need approval start as PENDING_APPROVAL. */
export type ActivityCreate = Pick<Activity, 'title' | 'category' | 'participation_mode'> &
  Partial<
    Pick<
      Activity,
      | 'guild_id'
      | 'community_id'
      | 'description'
      | 'starts_at'
      | 'ends_at'
      | 'timezone'
      | 'location'
      | 'meeting_url'
      | 'capacity'
      | 'registration_closes_at'
    >
  > & { collaborating_guild_ids?: Id[] }
export type ActivityUpdate = Partial<Omit<ActivityCreate, 'guild_id' | 'community_id'>> & {
  status?: 'PUBLISHED' | 'COMPLETED' | 'CANCELLED'
}
export type CourseCreate = Pick<Course, 'guild_id' | 'title' | 'format'> &
  Partial<
    Pick<Course, 'description' | 'difficulty' | 'duration_minutes' | 'external_url' | 'completion_xp' | 'art'>
  >
export type CohortCreate = Pick<Cohort, 'name'> &
  Partial<Pick<Cohort, 'facilitator_id' | 'starts_at' | 'ends_at' | 'capacity'>>
