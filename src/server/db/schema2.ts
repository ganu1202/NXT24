import type { TableDef } from './engine'

/**
 * Rules for the remaining tables, copied from GrowSphere_PostgreSQL_Schema.sql
 * (learning, feed, challenges, mentorship, Copilot, forms, recognition, achievements, rewards, games).
 * Short forms keep this readable:
 *   fks: 'col>table'   'a,b>table:x,y' (second form names the referenced columns)
 *   unique: 'a,b'
 */
type Spec = { pk: string; req?: string; en?: Record<string, readonly string[]>; fks?: string[]; uq?: string[]; check?: TableDef['check']; uw?: TableDef['uniqueWhere'] }

const list = (s: string) => s.split(',').map((x) => x.trim())
const fk = (s: string) => {
  const [cols, rest] = s.split('>')
  const [ref, refCols] = rest.split(':')
  return { cols: list(cols), ref, ...(refCols ? { refCols: list(refCols) } : {}) }
}
const T = (s: Spec): TableDef => ({
  pk: list(s.pk),
  required: s.req ? list(s.req) : undefined,
  enums: s.en,
  fks: s.fks?.map(fk),
  unique: s.uq?.map(list),
  uniqueWhere: s.uw,
  check: s.check,
})

const set = (v: unknown) => v !== null && v !== undefined
const orderOk = (a: unknown, b: unknown) => !set(a) || !set(b) || String(b) >= String(a)
const nonNeg = (r: Record<string, unknown>, ...cols: string[]) => {
  for (const c of cols) if (set(r[c]) && Number(r[c]) < 0) return `${c} cannot be negative`
  return null
}
const positive = (r: Record<string, unknown>, ...cols: string[]) => {
  for (const c of cols) if (set(r[c]) && !(Number(r[c]) > 0)) return `${c} must be greater than 0`
  return null
}

export const moreDefs: Record<string, TableDef> = {
  // 04 learning
  courses: T({ pk: 'id', req: 'guild_id,title,format,completion_xp,status', fks: ['guild_id>guilds', 'creator_id>employees'], uq: ['id,guild_id'], check: (r) => nonNeg(r, 'duration_minutes', 'completion_xp') }),
  course_modules: T({ pk: 'id', req: 'course_id,title,position,completion_xp', fks: ['course_id>courses'], uq: ['course_id,position', 'id,course_id'], check: (r) => positive(r, 'position') ?? nonNeg(r, 'completion_xp') }),
  lessons: T({ pk: 'id', req: 'module_id,course_id,title,position,required', fks: ['module_id,course_id>course_modules:id,course_id'], uq: ['module_id,position', 'id,course_id'], check: (r) => positive(r, 'position') ?? nonNeg(r, 'duration_minutes') }),
  cohorts: T({ pk: 'id', req: 'course_id,name', fks: ['course_id>courses', 'facilitator_id>employees'], uq: ['id,course_id'], check: (r) => positive(r, 'capacity') ?? (orderOk(r.starts_at, r.ends_at) ? null : 'ends_at is before starts_at') }),
  course_enrolments: T({
    pk: 'id', req: 'employee_id,course_id,guild_id,status,enrolled_at', en: { status: ['ENROLLED', 'COMPLETED', 'WITHDRAWN'] },
    fks: ['employee_id>employees', 'course_id,guild_id>courses:id,guild_id', 'cohort_id,course_id>cohorts:id,course_id', 'guild_id,employee_id>guild_memberships:guild_id,employee_id'],
    uq: ['employee_id,course_id', 'id,course_id'], check: (r) => (r.status !== 'COMPLETED' || set(r.completed_at) ? null : 'COMPLETED needs completed_at'),
  }),
  lesson_completions: T({ pk: 'enrolment_id,lesson_id', req: 'course_id,completed_at', fks: ['enrolment_id,course_id>course_enrolments:id,course_id', 'lesson_id,course_id>lessons:id,course_id'] }),
  quizzes: T({ pk: 'id', req: 'course_id,title,passing_score,pass_xp,required', fks: ['course_id>courses', 'lesson_id,course_id>lessons:id,course_id'], uq: ['id,course_id'], check: (r) => (Number(r.passing_score) >= 0 && Number(r.passing_score) <= 100 ? nonNeg(r, 'pass_xp') : 'passing_score must be 0-100') }),
  quiz_questions: T({ pk: 'id', req: 'quiz_id,question,question_type,position', en: { question_type: ['SINGLE_SELECT', 'MULTI_SELECT'] }, fks: ['quiz_id>quizzes'], uq: ['quiz_id,position', 'id,quiz_id'], check: (r) => positive(r, 'position') }),
  quiz_options: T({ pk: 'id', req: 'question_id,label,is_correct', fks: ['question_id>quiz_questions'], uq: ['id,question_id'] }),
  quiz_attempts: T({
    pk: 'id', req: 'enrolment_id,quiz_id,course_id,score,passed,submitted_at', fks: ['enrolment_id,course_id>course_enrolments:id,course_id', 'quiz_id,course_id>quizzes:id,course_id'], uq: ['id,quiz_id'],
    check: (r) => (Number(r.score) >= 0 && Number(r.score) <= 100 ? null : 'score must be 0-100'),
  }),
  quiz_attempt_answers: T({ pk: 'attempt_id,question_id,option_id', req: 'quiz_id', fks: ['attempt_id,quiz_id>quiz_attempts:id,quiz_id', 'question_id,quiz_id>quiz_questions:id,quiz_id', 'option_id,question_id>quiz_options:id,question_id'] }),
  learning_paths: T({ pk: 'id', req: 'guild_id,title', fks: ['guild_id>guilds'], uq: ['id,guild_id'] }),
  learning_path_courses: T({ pk: 'path_id,course_id', req: 'guild_id,position', fks: ['path_id,guild_id>learning_paths:id,guild_id', 'course_id,guild_id>courses:id,guild_id'], uq: ['path_id,position'], check: (r) => positive(r, 'position') }),
  community_announcements: T({ pk: 'id', req: 'community_id,title', fks: ['community_id>communities', 'author_id>employees'] }),

  // 05 feed and Q&A
  guild_posts: T({ pk: 'id', req: 'guild_id,author_id,post_type,body', fks: ['guild_id>guilds', 'author_id>employees'] }),
  post_reactions: T({ pk: 'post_id,employee_id', req: 'reaction', fks: ['post_id>guild_posts', 'employee_id>employees'] }),
  post_comments: T({ pk: 'id', req: 'post_id,author_id,body', fks: ['post_id>guild_posts', 'author_id>employees'] }),
  questions: T({ pk: 'id', req: 'guild_id,author_id,title,description', fks: ['guild_id>guilds', 'author_id>employees'] }),
  answers: T({
    pk: 'id', req: 'question_id,author_id,body', fks: ['question_id>questions', 'author_id>employees'],
    uw: [{ cols: ['question_id'], where: (r) => set(r.accepted_at), message: 'This question already has an accepted answer' }],
  }),
  question_votes: T({ pk: 'question_id,employee_id', req: 'vote', fks: ['question_id>questions', 'employee_id>employees'], check: (r) => (r.vote === 1 || r.vote === -1 ? null : 'vote must be -1 or 1') }),
  answer_votes: T({ pk: 'answer_id,employee_id', req: 'vote', fks: ['answer_id>answers', 'employee_id>employees'], check: (r) => (r.vote === 1 || r.vote === -1 ? null : 'vote must be -1 or 1') }),

  // 06 challenges and projects
  challenges: T({
    pk: 'id', req: 'guild_id,title,format,xp_award,reward_points,evaluation_mode,status', en: { format: ['INDIVIDUAL', 'TEAM'], evaluation_mode: ['MANUAL', 'EXTERNAL', 'MOCK'] },
    fks: ['guild_id>guilds', 'created_by>employees'], check: (r) => nonNeg(r, 'xp_award', 'reward_points'),
  }),
  challenge_collaborating_guilds: T({ pk: 'challenge_id,guild_id', fks: ['challenge_id>challenges', 'guild_id>guilds'] }),
  challenge_entries: T({
    pk: 'id', req: 'challenge_id,owner_id,status,joined_at', en: { status: ['JOINED', 'DRAFT', 'SUBMITTED', 'UNDER_EVALUATION', 'EVALUATED', 'COMPLETED'] },
    fks: ['challenge_id>challenges', 'owner_id>employees'], uq: ['challenge_id,owner_id', 'id,challenge_id'],
  }),
  challenge_entry_members: T({ pk: 'entry_id,employee_id', fks: ['entry_id>challenge_entries', 'employee_id>employees'] }),
  challenge_evaluations: T({ pk: 'id', req: 'entry_id,evaluation_mode,verified,evaluated_at', fks: ['entry_id>challenge_entries', 'evaluator_id>employees'] }),
  projects: T({
    pk: 'id', req: 'guild_id,creator_id,title,stage', en: { stage: ['IDEA', 'TEAM_FORMATION', 'IN_PROGRESS', 'DEMO_READY', 'COMPLETED'] },
    fks: ['guild_id>guilds', 'creator_id>employees'], check: (r) => nonNeg(r, 'openings'),
  }),
  project_collaborating_guilds: T({ pk: 'project_id,guild_id', fks: ['project_id>projects', 'guild_id>guilds'] }),
  project_members: T({
    pk: 'project_id,employee_id', req: 'role,status,requested_at', en: { status: ['INTERESTED', 'JOIN_REQUESTED', 'ACCEPTED', 'ACTIVE', 'DECLINED', 'COMPLETED'] },
    fks: ['project_id>projects', 'employee_id>employees'],
  }),
  project_milestones: T({ pk: 'id', req: 'project_id,title', fks: ['project_id>projects', 'verified_by>employees'] }),
  project_updates: T({ pk: 'id', req: 'project_id,author_id,body', fks: ['project_id>projects', 'author_id>employees'] }),

  // 07 mentorship, resources, polls, opportunities
  mentors: T({ pk: 'id', req: 'guild_id,employee_id,active', fks: ['guild_id>guilds', 'employee_id>employees'], uq: ['guild_id,employee_id'] }),
  mentorship_requests: T({
    pk: 'id', req: 'mentor_id,employee_id,objective,status', en: { status: ['AWAITING_RESPONSE', 'ACCEPTED', 'DECLINED', 'ACTIVE', 'COMPLETED', 'CANCELLED'] },
    fks: ['mentor_id>mentors', 'employee_id>employees'],
  }),
  mentorship_milestones: T({ pk: 'id', req: 'request_id,goal', fks: ['request_id>mentorship_requests'] }),
  resources: T({ pk: 'id', req: 'guild_id,title,resource_type', fks: ['guild_id>guilds', 'contributor_id>employees'] }),
  resource_bookmarks: T({ pk: 'resource_id,employee_id', fks: ['resource_id>resources', 'employee_id>employees'] }),
  polls: T({ pk: 'id', req: 'guild_id,question,anonymous', fks: ['guild_id>guilds', 'author_id>employees'] }),
  poll_options: T({ pk: 'id', req: 'poll_id,label', fks: ['poll_id>polls'], uq: ['id,poll_id'] }),
  poll_votes: T({ pk: 'poll_id,employee_id', req: 'option_id,voted_at', fks: ['employee_id>employees', 'option_id,poll_id>poll_options:id,poll_id'] }),
  opportunities: T({ pk: 'id', req: 'guild_id,title,opportunity_type,status', fks: ['guild_id>guilds'] }),
  opportunity_interests: T({ pk: 'opportunity_id,employee_id', req: 'status', fks: ['opportunity_id>opportunities', 'employee_id>employees'] }),

  // 08 Copilot
  agents: T({ pk: 'id', req: 'name,enabled' }),
  conversations: T({ pk: 'id', req: 'employee_id,agent_id', fks: ['employee_id>employees', 'agent_id>agents'] }),
  conversation_messages: T({ pk: 'id', req: 'conversation_id,role', en: { role: ['USER', 'ASSISTANT', 'TOOL'] }, fks: ['conversation_id>conversations', 'agent_id>agents'] }),
  agent_plans: T({ pk: 'id', req: 'employee_id,goal', fks: ['conversation_id>conversations', 'employee_id>employees'] }),
  agent_actions: T({
    pk: 'id', req: 'employee_id,agent_id,action_type,approval_required,execution_mode,status,idempotency_key',
    en: {
      execution_mode: ['LOCAL', 'MOCK_ADAPTER', 'PREVIEW'],
      status: ['RECOMMENDED', 'PROPOSED', 'AWAITING_APPROVAL', 'APPROVED', 'EXECUTING', 'COMPLETED', 'FAILED', 'DECLINED', 'CANCELLED', 'DEPENDENCY_SKIPPED'],
    },
    fks: ['employee_id>employees', 'agent_id>agents', 'conversation_id>conversations', 'plan_id>agent_plans', 'guild_id>guilds'], uq: ['employee_id,idempotency_key'],
    check: (r) => (r.execution_mode === 'PREVIEW' && r.status === 'COMPLETED' ? 'A PREVIEW action can never be COMPLETED' : r.status === 'COMPLETED' && !set(r.completed_at) ? 'COMPLETED needs completed_at' : null),
  }),
  agent_action_dependencies: T({
    pk: 'action_id,depends_on_id', fks: ['action_id>agent_actions', 'depends_on_id>agent_actions'],
    check: (r) => (r.action_id === r.depends_on_id ? 'An action cannot depend on itself' : null),
  }),
  agent_action_approvals: T({ pk: 'id', req: 'action_id,employee_id,decision,reviewed_parameters,decided_at', en: { decision: ['APPROVED', 'DECLINED', 'CANCELLED'] }, fks: ['action_id>agent_actions', 'employee_id>employees'] }),
  agent_action_transitions: T({ pk: 'id', req: 'action_id,to_status', fks: ['action_id>agent_actions'] }),
  knowledge_documents: T({ pk: 'id', req: 'title,is_synthetic' }),
  knowledge_sections: T({ pk: 'id', req: 'document_id,content,position', fks: ['document_id>knowledge_documents'], uq: ['document_id,position'] }),

  // 09 forms
  forms: T({ pk: 'id', req: 'title,version,schema_json,is_mock' }),
  form_assignments: T({
    pk: 'id', req: 'form_id,employee_id,status,assigned_at', en: { status: ['PENDING', 'IN_PROGRESS', 'DRAFT_SAVED', 'READY_FOR_REVIEW', 'AWAITING_APPROVAL', 'MOCK_SUBMITTED', 'FAILED'] },
    fks: ['form_id>forms', 'employee_id>employees'], uq: ['form_id,employee_id'],
  }),
  form_responses: T({ pk: 'assignment_id', req: 'responses', fks: ['assignment_id>form_assignments'] }),
  form_submissions: T({
    pk: 'id', req: 'assignment_id,submitted_responses,confirmation_id,execution_mode', en: { execution_mode: ['MOCK_ADAPTER'] },
    fks: ['assignment_id>form_assignments', 'action_id>agent_actions'], uq: ['assignment_id', 'confirmation_id'],
  }),

  // 10 recognition and connections
  appreciation_allowances: T({
    pk: 'employee_id,period_start', req: 'period_end,allowance', fks: ['employee_id>employees'],
    check: (r) => nonNeg(r, 'allowance') ?? (String(r.period_end) > String(r.period_start) ? null : 'period_end must be after period_start'),
  }),
  recognitions: T({
    pk: 'id', req: 'sender_id,recipient_id,category,message,visibility,idempotency_key', fks: ['sender_id>employees', 'recipient_id>employees', 'guild_id>guilds', 'sender_id,allowance_period_start>appreciation_allowances:employee_id,period_start'],
    uq: ['sender_id,idempotency_key'], check: (r) => (r.sender_id === r.recipient_id ? 'You cannot recognise yourself' : String(r.message ?? '').trim() ? null : 'message cannot be empty'),
  }),
  topics: T({ pk: 'id', req: 'title,source,is_preview', en: { source: ['EMPLOYEE', 'AI', 'SEEDED'], match_format: ['ONE_TO_ONE', 'SMALL_GROUP', 'EITHER'] }, fks: ['created_by>employees'], check: (r) => positive(r, 'duration_minutes') }),
  topic_interests: T({ pk: 'topic_id,employee_id', req: 'status', en: { status: ['INTERESTED', 'SKIPPED'] }, fks: ['topic_id>topics', 'employee_id>employees'] }),
  introductions: T({
    pk: 'id', req: 'requester_id,topic,status,execution_mode', en: { status: ['CONSENT_PENDING', 'ACCEPTED', 'DECLINED', 'CANCELLED', 'MEETING_PROPOSED', 'COMPLETED'] },
    fks: ['requester_id>employees', 'topic_id>topics'],
  }),
  introduction_participants: T({ pk: 'introduction_id,employee_id', req: 'consent_status', en: { consent_status: ['PENDING', 'ACCEPTED', 'DECLINED'] }, fks: ['introduction_id>introductions', 'employee_id>employees'] }),
  meeting_proposals: T({ pk: 'id', req: 'introduction_id,status,is_mock', fks: ['introduction_id>introductions'], check: (r) => positive(r, 'duration_minutes') }),

  // 11 achievements and missions
  achievement_definitions: T({ pk: 'id', req: 'guild_id,name,rule_json', fks: ['guild_id>guilds'], uq: ['id,guild_id'] }),
  employee_achievements: T({ pk: 'employee_id,achievement_id', req: 'guild_id,unlocked_at', fks: ['employee_id>employees', 'achievement_id,guild_id>achievement_definitions:id,guild_id', 'source_event_id>engagement_events'] }),
  missions: T({ pk: 'id', req: 'guild_id,title,rule_json', fks: ['guild_id>guilds'] }),
  employee_missions: T({ pk: 'employee_id,mission_id', req: 'status', fks: ['employee_id>employees', 'mission_id>missions'] }),

  // 12 rewards (preview)
  reward_wallets: T({ pk: 'employee_id,guild_id', fks: ['employee_id>employees', 'guild_id>guilds'] }),
  reward_point_transactions: T({
    pk: 'id', req: 'employee_id,guild_id,amount,reason,business_key', fks: ['employee_id,guild_id>reward_wallets:employee_id,guild_id'], uq: ['employee_id,business_key'],
    check: (r) => (Number(r.amount) !== 0 ? null : 'amount cannot be 0'),
  }),
  reward_catalogue: T({ pk: 'id', req: 'title,category,point_cost,is_preview', check: (r) => positive(r, 'point_cost') }),
  guild_reward_budgets: T({
    pk: 'guild_id,period_start', req: 'period_end,allocated_amount,currency', fks: ['guild_id>guilds'],
    check: (r) => nonNeg(r, 'allocated_amount') ?? (String(r.currency).length === 3 ? null : 'currency must be 3 letters'),
  }),

  // 13 games (preview)
  games: T({ pk: 'id', req: 'title,is_preview', check: (r) => positive(r, 'min_players', 'duration_minutes') }),
  game_rooms: T({
    pk: 'id', req: 'game_id,title,status', fks: ['game_id>games', 'guild_id>guilds', 'community_id>communities', 'host_id>employees'],
    check: (r) => positive(r, 'capacity') ?? (set(r.guild_id) && set(r.community_id) ? 'A room belongs to a guild or a community, not both' : null),
  }),
  game_room_members: T({ pk: 'room_id,employee_id', req: 'status', fks: ['room_id>game_rooms', 'employee_id>employees'] }),

  // 14 chart fixtures
  sample_metric_history: T({ pk: 'id', req: 'metric_code,period_start,period_end,dimensions,metric_value,unit' }),
}
