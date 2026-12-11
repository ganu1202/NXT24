// Builds docs/openapi.json from src/server/contract.ts.
// Run: node scripts/gen-openapi.mjs
// Schemas come from the TypeScript types, so the two cannot drift apart.
// Paths are listed in the table below.
import ts from 'typescript'
import fs from 'node:fs'
import path from 'node:path'

const root = path.resolve(import.meta.dirname, '..')
const file = path.join(root, 'src/server/contract.ts')
const program = ts.createProgram([file], { strict: true, target: ts.ScriptTarget.ES2022, skipLibCheck: true })
const checker = program.getTypeChecker()
const source = program.getSourceFile(file)
const moduleSymbol = checker.getSymbolAtLocation(source)

// ---- every exported type becomes a component schema
const named = new Map() // Type -> name
const exportsList = checker.getExportsOfModule(moduleSymbol)
for (const sym of exportsList) {
  if (!(sym.flags & ts.SymbolFlags.TypeAlias)) continue
  const t = checker.getDeclaredTypeOfSymbol(sym)
  if (!(t.flags & ts.TypeFlags.Object) && !t.isIntersection()) continue // skip string unions, primitives
  if (checker.isArrayType(t)) continue
  named.set(t, sym.name)
}
const SKIP = new Set(['ListResponse', 'ItemResponse']) // generic envelopes, written by hand below

const dateTimeProp = /(_at|_start|_end)$/
const dateProp = /(_on|period_start|period_end)$/

function convert(type, propName = '', top = false) {
  if (!top && named.has(type)) return { $ref: `#/components/schemas/${named.get(type)}` }
  if (type.flags & ts.TypeFlags.Boolean) return { type: 'boolean' }
  if (type.isUnion()) {
    const parts = type.types.filter((t) => !(t.flags & (ts.TypeFlags.Null | ts.TypeFlags.Undefined)))
    const nullable = type.types.some((t) => t.flags & ts.TypeFlags.Null)
    let out
    if (parts.length && parts.every((t) => t.isStringLiteral())) out = { type: 'string', enum: parts.map((t) => t.value) }
    else if (parts.length && parts.every((t) => t.flags & ts.TypeFlags.BooleanLiteral)) out = { type: 'boolean' }
    else if (parts.length === 1) out = convert(parts[0], propName)
    else out = { oneOf: parts.map((t) => convert(t, propName)) }
    if (nullable) out = out.$ref ? { nullable: true, allOf: [out] } : { ...out, nullable: true }
    return out
  }
  if (type.flags & ts.TypeFlags.String) {
    if (dateProp.test(propName)) return { type: 'string', format: 'date' }
    if (dateTimeProp.test(propName)) return { type: 'string', format: 'date-time' }
    return { type: 'string' }
  }
  if (type.isStringLiteral()) return { type: 'string', enum: [type.value] }
  if (type.flags & ts.TypeFlags.Number) return { type: 'number' }
  if (type.flags & (ts.TypeFlags.Unknown | ts.TypeFlags.Any)) return {}
  if (checker.isArrayType(type)) return { type: 'array', items: convert(checker.getTypeArguments(type)[0], propName) }
  if (type.flags & ts.TypeFlags.Object || type.isIntersection()) {
    const props = checker.getPropertiesOfType(type)
    const index = checker.getIndexInfosOfType(type)
    if (!props.length && index.length) return { type: 'object', additionalProperties: true }
    const properties = {}
    const required = []
    for (const p of props) {
      const decl = p.valueDeclaration ?? p.declarations?.[0] ?? source
      properties[p.name] = convert(checker.getTypeOfSymbolAtLocation(p, decl), p.name)
      if (!(p.flags & ts.SymbolFlags.Optional)) required.push(p.name)
    }
    return { type: 'object', properties, ...(required.length ? { required } : {}) }
  }
  return {}
}

const schemas = {}
for (const [type, name] of named) if (!SKIP.has(name)) schemas[name] = convert(type, '', true)

// ---- paths
const ref = (n) => ({ $ref: `#/components/schemas/${n}` })
const item = (n) => ({ type: 'object', required: ['data'], properties: { data: ref(n) } })
const list = (n) => ({ type: 'object', required: ['data', 'meta'], properties: { data: { type: 'array', items: ref(n) }, meta: ref('Page') } })
const array = (n) => ({ type: 'object', required: ['data'], properties: { data: { type: 'array', items: ref(n) } } })
const q = (name, schema = { type: 'string' }, description) => ({ name, in: 'query', required: false, schema, ...(description ? { description } : {}) })
const paging = [q('limit', { type: 'integer', minimum: 1, maximum: 100, default: 25 }), q('offset', { type: 'integer', minimum: 0, default: 0 })]
const idParam = (name = 'id') => ({ name, in: 'path', required: true, schema: { type: 'string' } })

const E = { 400: 'VALIDATION_FAILED', 403: 'FORBIDDEN', 404: 'NOT_FOUND', 409: 'CONFLICT' }
const paths = {}
function op(method, p, tag, summary, o = {}) {
  const params = [...(p.match(/\{(\w+)\}/g) ?? []).map((m) => idParam(m.slice(1, -1))), ...(o.query ?? []), ...(o.list ? paging : [])]
  const okCode = o.status ?? 200
  const responses = {}
  responses[okCode] = o.noContent ? { description: 'Done' } : { description: o.note ?? 'OK', content: { 'application/json': { schema: o.response } } }
  for (const c of o.errors ?? []) responses[c] = { description: E[c], content: { 'application/json': { schema: ref('ErrorResponse') } } }
  paths[p] ??= {}
  paths[p][method] = {
    tags: [tag],
    summary,
    ...(o.description ? { description: o.description } : {}),
    ...(params.length ? { parameters: params } : {}),
    ...(o.body ? { requestBody: { required: true, content: { 'application/json': { schema: typeof o.body === 'string' ? ref(o.body) : o.body } } } } : {}),
    responses,
  }
}

// Identity
op('get', '/me', 'Identity', 'The signed-in employee, with profile and roles', { response: item('Me') })
op('patch', '/me/profile', 'Identity', 'Update the signed-in employee\'s profile', { body: 'ProfileUpdate', response: item('EmployeeProfile'), errors: [400] })
op('get', '/communities', 'Identity', 'Communities', { list: true, response: list('Community') })
op('get', '/employees', 'Identity', 'Find colleagues (public fields only)', { list: true, query: [q('q'), q('community_id')], response: list('EmployeePublic') })
op('get', '/employees/{id}', 'Identity', 'One colleague (public fields only)', { response: item('EmployeePublic'), errors: [404] })
// Guilds
op('get', '/guild-categories', 'Guilds', 'Guild categories', { response: array('GuildCategory') })
op('get', '/guilds', 'Guilds', 'Guilds', { list: true, query: [q('q'), q('category_code', { type: 'string', enum: ['TECHNOLOGY', 'PROFESSIONAL', 'SPORTS', 'CREATIVE', 'GAMING', 'SOCIAL'] }), q('status', { type: 'string', enum: ['ACTIVE', 'SUSPENDED', 'ARCHIVED'] }), q('mine', { type: 'boolean' }, 'Only guilds the caller is an ACTIVE member of')], response: list('GuildListItem') })
op('get', '/guilds/{id}', 'Guilds', 'One guild', { response: item('GuildDetail'), errors: [404] })
op('post', '/guilds/{id}/memberships', 'Guilds', 'Join a guild', { status: 201, response: item('GuildMembership'), errors: [404, 409] })
op('delete', '/guilds/{id}/memberships/me', 'Guilds', 'Leave a guild (status becomes LEFT, XP is kept)', { response: item('GuildMembership'), errors: [404, 409] })
op('get', '/guilds/{id}/members', 'Guilds', 'Members of a guild', { list: true, response: list('GuildMember'), errors: [404] })
op('get', '/guilds/{id}/groups', 'Guilds', 'Chapters and squads', { list: true, response: list('GuildGroup'), errors: [404] })
op('get', '/guilds/{id}/leaderboard', 'Guilds', 'Leaderboard', { description: 'Only employees with leaderboard_visibility = true appear.', query: [q('period_start', { type: 'string', format: 'date-time' }), q('period_end', { type: 'string', format: 'date-time' })], response: array('LeaderboardRow'), errors: [404] })
op('get', '/me/memberships', 'Guilds', 'The caller\'s memberships', { list: true, response: list('GuildMembership') })
op('get', '/guild-proposals', 'Guilds', 'The caller\'s guild proposals', { list: true, response: list('GuildProposal') })
op('post', '/guild-proposals', 'Guilds', 'Propose a new guild (status PENDING_APPROVAL)', { body: 'GuildProposalCreate', status: 201, response: item('GuildProposal'), errors: [400] })
// Activities
op('get', '/activities', 'Activities', 'Activities and events', { list: true, query: [q('guild_id'), q('community_id'), q('status', { type: 'string', enum: ['DRAFT', 'PENDING_APPROVAL', 'PUBLISHED', 'COMPLETED', 'CANCELLED'] }), q('participation_mode', { type: 'string', enum: ['VIRTUAL', 'HYBRID', 'IN_PERSON'] }), q('from', { type: 'string', format: 'date-time' }), q('to', { type: 'string', format: 'date-time' }), q('q'), q('registered', { type: 'boolean' }, 'Only activities the caller is REGISTERED for')], response: list('ActivityDetail') })
op('get', '/activities/{id}', 'Activities', 'One activity', { response: item('ActivityDetail'), errors: [404] })
op('post', '/activities/{id}/registrations', 'Activities', 'Register for an activity', { status: 201, response: item('ActivityRegistration'), errors: [404, 409], description: '409 when already registered, full, or registration has closed.' })
op('delete', '/activities/{id}/registrations/me', 'Activities', 'Cancel the caller\'s registration', { response: item('ActivityRegistration'), errors: [404, 409] })
op('post', '/activities/{id}/registrations/{employee_id}/attendance', 'Activities', 'Record attendance (organiser only)', { body: 'AttendanceVerification', response: item('ActivityRegistration'), errors: [403, 404], description: 'Sets ATTENDED or NOT_ATTENDED, attended_at and verified_by. Verified attendance can award XP.' })
op('get', '/me/registrations', 'Activities', 'The caller\'s registrations', { list: true, response: list('ActivityRegistration') })
// Learning
op('get', '/courses', 'Learning', 'Courses', { list: true, query: [q('guild_id'), q('q'), q('status')], response: list('Course') })
op('get', '/courses/{id}', 'Learning', 'One course with modules, lessons and cohorts', { response: item('CourseDetail'), errors: [404] })
op('post', '/courses/{id}/enrolments', 'Learning', 'Enrol in a course', { body: 'EnrolmentCreate', status: 201, response: item('CourseEnrolment'), errors: [403, 404, 409], description: 'Needs an ACTIVE membership of the course\'s guild (403 otherwise). One enrolment per employee and course (409).' })
op('get', '/me/enrolments', 'Learning', 'The caller\'s enrolments with progress', { list: true, response: list('MyEnrolment') })
op('post', '/enrolments/{id}/lesson-completions', 'Learning', 'Mark a lesson complete', { body: 'LessonCompletionCreate', status: 201, response: item('LessonCompletion'), errors: [400, 404] })
op('get', '/quizzes/{id}', 'Learning', 'A quiz (answers are never included)', { response: item('QuizDetail'), errors: [404] })
op('post', '/quizzes/{id}/attempts', 'Learning', 'Submit a quiz attempt', { body: 'QuizAttemptCreate', status: 201, response: item('QuizAttemptResult'), errors: [400, 404] })
// XP
op('get', '/me/progression', 'XP and progress', 'XP, level and progress in each guild', { description: 'Calculated from VERIFIED XP transactions (view v_guild_progression). Never stored.', response: array('GuildProgression') })
op('get', '/me/xp-transactions', 'XP and progress', 'The caller\'s XP ledger', { list: true, query: [q('guild_id')], response: list('XpTransaction') })
op('get', '/xp-levels', 'XP and progress', 'Levels', { response: array('XpLevel') })
op('get', '/xp-rules', 'XP and progress', 'XP rules', { response: array('XpRule') })
op('get', '/achievements', 'XP and progress', 'Achievements, with the caller\'s unlocks', { query: [q('guild_id')], response: array('AchievementItem') })
op('get', '/me/engagement-events', 'XP and progress', 'The caller\'s own engagement events', { list: true, query: [q('guild_id'), q('event_type')], response: list('EngagementEvent') })
// Notifications
op('get', '/me/notifications', 'Notifications', 'Notifications', { list: true, query: [q('unread', { type: 'boolean' })], response: list('Notification') })
op('post', '/me/notifications/{id}/read', 'Notifications', 'Mark one read', { response: item('Notification'), errors: [404] })
op('post', '/me/notifications/read-all', 'Notifications', 'Mark all read', { response: { type: 'object', required: ['data'], properties: { data: { type: 'object', required: ['updated'], properties: { updated: { type: 'integer' } } } } } })
// Copilot
op('get', '/agents', 'Copilot', 'Agents', { response: array('Agent') })
op('get', '/conversations', 'Copilot', 'The caller\'s conversations', { list: true, query: [q('agent_id')], response: list('Conversation') })
op('post', '/conversations', 'Copilot', 'Start a conversation', { body: 'ConversationCreate', status: 201, response: item('Conversation'), errors: [400] })
op('delete', '/conversations/{id}', 'Copilot', 'Delete a conversation (sets deleted_at)', { noContent: true, status: 204, errors: [404] })
op('get', '/conversations/{id}/messages', 'Copilot', 'Messages in a conversation', { list: true, response: list('ConversationMessage'), errors: [404] })
op('post', '/conversations/{id}/messages', 'Copilot', 'Send a message; returns it with the reply', { body: 'MessageCreate', status: 201, response: item('MessageExchange'), errors: [400, 404] })
op('get', '/agent-actions', 'Copilot', 'The caller\'s agent actions', { list: true, query: [q('status', { type: 'string', enum: ['RECOMMENDED', 'PROPOSED', 'AWAITING_APPROVAL', 'APPROVED', 'EXECUTING', 'COMPLETED', 'FAILED', 'DECLINED', 'CANCELLED', 'DEPENDENCY_SKIPPED'] }), q('conversation_id')], response: list('AgentAction') })
op('post', '/agent-actions', 'Copilot', 'Propose an action', { body: 'AgentActionCreate', status: 201, response: item('AgentActionDetail'), errors: [400], description: 'Idempotent on idempotency_key: sending the same key again returns the existing action with 200.' })
op('get', '/agent-actions/{id}', 'Copilot', 'One action with its history', { response: item('AgentActionDetail'), errors: [404] })
op('post', '/agent-actions/{id}/approval', 'Copilot', 'Approve, decline or cancel an action', { body: 'AgentActionApprovalCreate', response: item('AgentActionDetail'), errors: [404, 409], description: 'reviewed_parameters records exactly what the person saw. PREVIEW actions cannot reach COMPLETED.' })
// Forms
op('get', '/me/form-assignments', 'Forms', 'Forms assigned to the caller', { list: true, response: list('MyFormAssignment') })
op('put', '/form-assignments/{id}/responses', 'Forms', 'Save a draft', { body: 'FormResponseUpdate', response: item('MyFormAssignment'), errors: [400, 404] })
op('post', '/form-assignments/{id}/submission', 'Forms', 'Submit (mock adapter; nothing leaves the system)', { status: 201, response: item('FormSubmission'), errors: [404, 409] })
// Recognition and connections
op('get', '/me/appreciation-allowance', 'Recognition', 'Appreciation left this period', { response: item('AppreciationAllowance') })
op('get', '/recognitions', 'Recognition', 'Recognitions the caller sent or received', { list: true, query: [q('direction', { type: 'string', enum: ['received', 'sent'], default: 'received' }), q('guild_id')], response: list('RecognitionItem') })
op('post', '/recognitions', 'Recognition', 'Give recognition', { body: 'RecognitionCreate', status: 201, response: item('RecognitionCreated'), errors: [400, 409], description: '400 if the recipient is the sender. 409 when the allowance is used up. Idempotent on idempotency_key.' })
op('get', '/topics', 'Connections', 'Conversation topics', { list: true, response: list('Topic') })
op('put', '/topics/{id}/interest', 'Connections', 'Mark a topic interested or skipped', { body: 'TopicInterestUpdate', response: item('Topic'), errors: [404] })
op('get', '/introductions', 'Connections', 'Introductions the caller is part of', { list: true, response: list('IntroductionDetail') })
op('post', '/introductions', 'Connections', 'Request an introduction', { body: 'IntroductionCreate', status: 201, response: item('IntroductionDetail'), errors: [400, 403], description: '403 unless matching_consent is on for both profiles. Starts as CONSENT_PENDING.' })
op('post', '/introductions/{id}/response', 'Connections', 'The recipient accepts or declines', { body: 'IntroductionResponse', response: item('IntroductionDetail'), errors: [403, 404, 409] })
// Insights
const minGroup = { type: 'object', required: ['min_group_size'], properties: { min_group_size: { type: 'integer', example: 5 } } }
op('get', '/insights/live-kpis', 'Insights', 'Live engagement KPIs', { response: item('LiveKpis') })
op('get', '/insights/recognition', 'Insights', 'Live recognition counts', { response: item('LiveRecognitionMetrics') })
op('get', '/insights/agent-execution', 'Insights', 'Copilot completion rates', { response: array('AgentExecutionMetric') })
op('get', '/insights/participation-by-arrangement', 'Insights', 'Participation by work arrangement', { description: 'Groups smaller than meta.min_group_size are returned with suppressed = true and null counts.', response: { type: 'object', required: ['data', 'meta'], properties: { data: { type: 'array', items: ref('ParticipationByArrangement') }, meta: minGroup } } })
op('get', '/insights/accepted-introductions', 'Insights', 'Accepted introductions and how many cross teams', { response: item('AcceptedIntroductionPairs') })

// ======== SECONDARY, PREVIEW and admin (everything below was added after the core set)
const ADMIN = 'PLATFORM_ADMIN'
// Identity and admin
op('get', '/employees/{id}/roles', 'Identity', 'Roles of an employee', { description: `Only ${ADMIN}.`, response: array('RoleAssignment'), errors: [403, 404] })
op('put', '/employees/{id}/roles', 'Identity', 'Replace an employee\'s roles', { description: `Only ${ADMIN}.`, body: 'RolesUpdate', response: array('RoleAssignment'), errors: [400, 403, 404] })
op('get', '/communities/{id}/announcements', 'Identity', 'Community announcements', { list: true, response: list('CommunityAnnouncement'), errors: [404] })
op('post', '/communities/{id}/announcements', 'Identity', 'Post a community announcement', { description: `Only ${ADMIN}.`, body: 'AnnouncementCreate', status: 201, response: item('CommunityAnnouncement'), errors: [400, 403, 404] })
// Guild admin
op('patch', '/guilds/{id}', 'Guilds', 'Edit a guild', { description: `Captain, co-captain or ${ADMIN}.`, body: 'GuildUpdate', response: item('Guild'), errors: [400, 403, 404] })
op('put', '/guilds/{id}/members/{employee_id}/role', 'Guilds', 'Change a member\'s guild role', { description: `Captain or ${ADMIN}. Only one CAPTAIN and one CO_CAPTAIN per guild (409).`, body: 'GuildRoleUpdate', response: item('GuildMembership'), errors: [403, 404, 409] })
op('post', '/guild-proposals/{id}/review', 'Guilds', 'Approve or reject a guild proposal', { description: `Only ${ADMIN}. Approving creates the guild and sets created_guild_id.`, body: 'ReviewDecision', response: item('GuildProposal'), errors: [403, 404, 409] })
op('post', '/guilds/{id}/groups', 'Guilds', 'Create a chapter or squad', { description: 'Captain, co-captain or admin.', body: 'GuildGroupCreate', status: 201, response: item('GuildGroup'), errors: [400, 403, 404, 409] })
op('get', '/guild-groups/{id}/members', 'Guilds', 'Members of a chapter or squad', { list: true, response: list('GuildGroupMember'), errors: [404] })
op('post', '/guild-groups/{id}/members', 'Guilds', 'Join a chapter or squad (needs an ACTIVE guild membership)', { status: 201, response: item('GuildGroupMember'), errors: [403, 404, 409] })
op('delete', '/guild-groups/{id}/members/me', 'Guilds', 'Leave a chapter or squad', { noContent: true, status: 204, errors: [404] })
// Activities admin
op('post', '/activities', 'Activities', 'Create an activity', { description: 'Guild activities with approval_required start as PENDING_APPROVAL.', body: 'ActivityCreate', status: 201, response: item('ActivityDetail'), errors: [400, 403] })
op('patch', '/activities/{id}', 'Activities', 'Edit, complete or cancel an activity', { body: 'ActivityUpdate', response: item('ActivityDetail'), errors: [400, 403, 404] })
op('post', '/activities/{id}/review', 'Activities', 'Approve or reject a pending activity', { description: `Only ${ADMIN} or the guild captain.`, body: 'ReviewDecision', response: item('ActivityDetail'), errors: [403, 404, 409] })
// Learning
op('get', '/learning-paths', 'Learning', 'Learning paths', { list: true, query: [q('guild_id')], response: list('LearningPath') })
op('get', '/learning-paths/{id}', 'Learning', 'One learning path with its courses in order', { response: item('LearningPathDetail'), errors: [404] })
op('post', '/courses', 'Learning', 'Create a course', { description: 'Captain, co-captain or admin of the course\'s guild.', body: 'CourseCreate', status: 201, response: item('Course'), errors: [400, 403] })
op('post', '/courses/{id}/cohorts', 'Learning', 'Add a cohort', { body: 'CohortCreate', status: 201, response: item('Cohort'), errors: [400, 403, 404] })
op('get', '/quiz-attempts/{id}', 'Learning', 'One of the caller\'s quiz attempts with the answers given', { response: item('QuizAttemptDetail'), errors: [404] })
// Feed
op('get', '/guilds/{id}/posts', 'Community feed', 'Guild feed', { list: true, query: [q('post_type')], response: list('PostItem'), errors: [404] })
op('post', '/guilds/{id}/posts', 'Community feed', 'Write a post', { body: 'PostCreate', status: 201, response: item('PostItem'), errors: [400, 403, 404] })
op('put', '/posts/{id}/reaction', 'Community feed', 'React to a post (one reaction per person)', { body: 'ReactionUpdate', response: item('PostItem'), errors: [400, 404] })
op('delete', '/posts/{id}/reaction', 'Community feed', 'Remove your reaction', { response: item('PostItem'), errors: [404] })
op('get', '/posts/{id}/comments', 'Community feed', 'Comments on a post', { list: true, response: list('PostCommentItem'), errors: [404] })
op('post', '/posts/{id}/comments', 'Community feed', 'Comment on a post', { body: 'CommentCreate', status: 201, response: item('PostCommentItem'), errors: [400, 404] })
// Q&A
op('get', '/questions', 'Questions and answers', 'Questions', { list: true, query: [q('guild_id'), q('q'), q('tag'), q('unanswered', { type: 'boolean' })], response: list('QuestionItem') })
op('get', '/questions/{id}', 'Questions and answers', 'One question with its answers', { response: item('QuestionDetail'), errors: [404] })
op('post', '/guilds/{id}/questions', 'Questions and answers', 'Ask a question', { body: 'QuestionCreate', status: 201, response: item('QuestionItem'), errors: [400, 403, 404] })
op('post', '/questions/{id}/answers', 'Questions and answers', 'Answer a question', { body: 'AnswerCreate', status: 201, response: item('AnswerItem'), errors: [400, 404] })
op('post', '/answers/{id}/accept', 'Questions and answers', 'Accept an answer (the question\'s author only)', { description: 'Only one accepted answer per question. The first acceptance can award XP.', response: item('AnswerItem'), errors: [403, 404, 409] })
op('put', '/questions/{id}/vote', 'Questions and answers', 'Vote on a question', { body: 'VoteUpdate', response: item('QuestionItem'), errors: [400, 404] })
op('put', '/answers/{id}/vote', 'Questions and answers', 'Vote on an answer', { body: 'VoteUpdate', response: item('AnswerItem'), errors: [400, 404] })
// Challenges
op('get', '/challenges', 'Challenges', 'Challenges', { list: true, query: [q('guild_id'), q('status'), q('format', { type: 'string', enum: ['INDIVIDUAL', 'TEAM'] })], response: list('ChallengeDetail') })
op('get', '/challenges/{id}', 'Challenges', 'One challenge', { response: item('ChallengeDetail'), errors: [404] })
op('post', '/guilds/{id}/challenges', 'Challenges', 'Create a challenge', { description: 'Captain, co-captain or admin.', body: 'ChallengeCreate', status: 201, response: item('ChallengeDetail'), errors: [400, 403, 404] })
op('post', '/challenges/{id}/entries', 'Challenges', 'Join a challenge', { status: 201, response: item('ChallengeEntryDetail'), errors: [403, 404, 409] })
op('patch', '/challenge-entries/{id}', 'Challenges', 'Save a draft or submit an entry', { body: 'ChallengeEntryUpdate', response: item('ChallengeEntryDetail'), errors: [400, 403, 404, 409] })
op('post', '/challenge-entries/{id}/members', 'Challenges', 'Add a team member (TEAM challenges)', { body: 'EntryMemberAdd', response: item('ChallengeEntryDetail'), errors: [400, 403, 404, 409] })
op('post', '/challenge-entries/{id}/evaluation', 'Challenges', 'Evaluate an entry', { description: 'Evaluator only. A verified evaluation awards the challenge XP.', body: 'EvaluationCreate', status: 201, response: item('ChallengeEntryDetail'), errors: [400, 403, 404, 409] })
// Projects
op('get', '/projects', 'Projects', 'Projects', { list: true, query: [q('guild_id'), q('stage', { type: 'string', enum: ['IDEA', 'TEAM_FORMATION', 'IN_PROGRESS', 'DEMO_READY', 'COMPLETED'] }), q('skill')], response: list('ProjectDetail') })
op('get', '/projects/{id}', 'Projects', 'One project', { response: item('ProjectDetail'), errors: [404] })
op('post', '/guilds/{id}/projects', 'Projects', 'Start a project', { body: 'ProjectCreate', status: 201, response: item('ProjectDetail'), errors: [400, 403, 404] })
op('patch', '/projects/{id}', 'Projects', 'Edit a project (creator only)', { body: 'ProjectUpdateInput', response: item('ProjectDetail'), errors: [400, 403, 404] })
op('post', '/projects/{id}/members', 'Projects', 'Ask to join a project', { body: 'ProjectJoinRequest', status: 201, response: item('ProjectDetail'), errors: [403, 404, 409] })
op('patch', '/projects/{id}/members/{employee_id}', 'Projects', 'Accept, decline or complete a member (creator only)', { body: 'ProjectMemberDecision', response: item('ProjectDetail'), errors: [403, 404, 409] })
op('post', '/projects/{id}/milestones', 'Projects', 'Add a milestone', { body: 'MilestoneCreate', status: 201, response: item('ProjectMilestone'), errors: [400, 403, 404] })
op('patch', '/project-milestones/{id}', 'Projects', 'Mark a milestone done or not done', { body: 'MilestoneUpdate', response: item('ProjectMilestone'), errors: [403, 404] })
op('get', '/projects/{id}/updates', 'Projects', 'Project updates', { list: true, response: list('ProjectUpdate'), errors: [404] })
op('post', '/projects/{id}/updates', 'Projects', 'Post a project update', { body: 'ProjectUpdateCreate', status: 201, response: item('ProjectUpdate'), errors: [400, 403, 404] })
// Mentorship
op('get', '/mentors', 'Mentorship', 'Mentors', { description: 'Only employees with mentor_discovery turned on.', list: true, query: [q('guild_id'), q('expertise')], response: list('MentorItem') })
op('get', '/mentors/{id}', 'Mentorship', 'One mentor', { response: item('MentorItem'), errors: [404] })
op('post', '/mentors/{id}/requests', 'Mentorship', 'Ask a mentor', { body: 'MentorshipRequestCreate', status: 201, response: item('MentorshipRequestDetail'), errors: [400, 404, 409] })
op('get', '/me/mentorship-requests', 'Mentorship', 'Mentorship requests the caller sent or received', { list: true, query: [q('role', { type: 'string', enum: ['mentee', 'mentor'] })], response: list('MentorshipRequestDetail') })
op('patch', '/mentorship-requests/{id}', 'Mentorship', 'Accept, decline, start, finish or cancel', { body: 'MentorshipRequestUpdate', response: item('MentorshipRequestDetail'), errors: [403, 404, 409] })
op('post', '/mentorship-requests/{id}/milestones', 'Mentorship', 'Add a goal', { body: 'MentorshipMilestoneCreate', status: 201, response: item('MentorshipMilestone'), errors: [400, 403, 404] })
op('patch', '/mentorship-milestones/{id}', 'Mentorship', 'Mark a goal done or not done', { body: 'MentorshipMilestoneUpdate', response: item('MentorshipMilestone'), errors: [403, 404] })
// Resources, polls, opportunities
op('get', '/resources', 'Resources and polls', 'Resources', { list: true, query: [q('guild_id'), q('resource_type'), q('tag'), q('q'), q('bookmarked', { type: 'boolean' })], response: list('ResourceItem') })
op('post', '/guilds/{id}/resources', 'Resources and polls', 'Share a resource', { body: 'ResourceCreate', status: 201, response: item('ResourceItem'), errors: [400, 403, 404] })
op('put', '/resources/{id}/bookmark', 'Resources and polls', 'Bookmark a resource', { response: item('ResourceItem'), errors: [404] })
op('delete', '/resources/{id}/bookmark', 'Resources and polls', 'Remove a bookmark', { response: item('ResourceItem'), errors: [404] })
op('get', '/polls', 'Resources and polls', 'Polls', { list: true, query: [q('guild_id'), q('open', { type: 'boolean' })], response: list('PollDetail') })
op('post', '/guilds/{id}/polls', 'Resources and polls', 'Create a poll', { body: 'PollCreate', status: 201, response: item('PollDetail'), errors: [400, 403, 404] })
op('post', '/polls/{id}/votes', 'Resources and polls', 'Vote in a poll (one vote per person)', { body: 'PollVoteCreate', status: 201, response: item('PollDetail'), errors: [400, 404, 409] })
op('get', '/opportunities', 'Resources and polls', 'Opportunities', { list: true, query: [q('guild_id'), q('opportunity_type'), q('status')], response: list('OpportunityItem') })
op('put', '/opportunities/{id}/interest', 'Resources and polls', 'Show interest in an opportunity', { response: item('OpportunityItem'), errors: [404] })
op('delete', '/opportunities/{id}/interest', 'Resources and polls', 'Withdraw interest', { response: item('OpportunityItem'), errors: [404] })
// Missions
op('get', '/missions', 'Missions', 'Missions', { list: true, query: [q('guild_id')], response: list('MissionItem') })
op('post', '/missions/{id}/participation', 'Missions', 'Start a mission', { status: 201, response: item('MissionItem'), errors: [404, 409] })
op('get', '/me/missions', 'Missions', 'The caller\'s missions', { list: true, response: list('MissionItem') })
// Copilot extras
op('post', '/agent-plans', 'Copilot', 'Create a plan for a goal', { body: 'AgentPlanCreate', status: 201, response: item('AgentPlanDetail'), errors: [400] })
op('get', '/agent-plans/{id}', 'Copilot', 'A plan with its actions', { response: item('AgentPlanDetail'), errors: [404] })
op('get', '/knowledge/documents', 'Copilot', 'Knowledge documents', { list: true, query: [q('category')], response: list('KnowledgeDocument') })
op('get', '/knowledge/documents/{id}', 'Copilot', 'A knowledge document with its sections', { response: item('KnowledgeDocumentDetail'), errors: [404] })
op('get', '/knowledge/search', 'Copilot', 'Full-text search over knowledge sections', { query: [{ ...q('q'), required: true }, q('limit', { type: 'integer', default: 10 })], response: array('KnowledgeSearchHit'), errors: [400] })
op('get', '/forms', 'Forms', 'Forms', { list: true, response: list('Form') })
op('post', '/introductions/{id}/meeting-proposals', 'Connections', 'Propose a meeting once both people have accepted', { body: 'MeetingProposalCreate', status: 201, response: item('MeetingProposal'), errors: [400, 403, 404, 409] })
// Rewards (PREVIEW)
op('get', '/me/reward-balances', 'Rewards (preview)', 'Reward points in each guild', { response: array('RewardBalance') })
op('get', '/me/reward-transactions', 'Rewards (preview)', 'The caller\'s reward point history', { list: true, query: [q('guild_id')], response: list('RewardPointTransaction') })
op('get', '/reward-catalogue', 'Rewards (preview)', 'What points could be spent on. There is no redemption endpoint: the schema has none.', { list: true, response: list('RewardCatalogueItem') })
op('get', '/guilds/{id}/reward-budgets', 'Rewards (preview)', 'Reward budget of a guild', { description: 'Only PLATFORM_ADMIN and BUSINESS_VIEWER.', response: array('GuildRewardBudget'), errors: [403, 404] })
// Games (PREVIEW)
op('get', '/games', 'Games (preview)', 'Games', { list: true, response: list('Game') })
op('get', '/game-rooms', 'Games (preview)', 'Game rooms', { list: true, query: [q('guild_id'), q('community_id'), q('game_id')], response: list('GameRoomDetail') })
op('post', '/game-rooms', 'Games (preview)', 'Open a game room', { body: 'GameRoomCreate', status: 201, response: item('GameRoomDetail'), errors: [400] })
op('put', '/game-rooms/{id}/membership', 'Games (preview)', 'Show interest, join or leave a room', { body: 'GameRoomMembershipUpdate', response: item('GameRoomDetail'), errors: [400, 404, 409] })
// Insights extra
op('get', '/insights/sample-metrics', 'Insights', 'Labelled sample chart data (not real employees)', { query: [q('metric_code'), q('from', { type: 'string', format: 'date' }), q('to', { type: 'string', format: 'date' })], response: array('SampleMetric') })

// ---- components: envelopes and examples
schemas.Page = schemas.Page ?? { type: 'object', properties: { total: { type: 'integer' }, limit: { type: 'integer' }, offset: { type: 'integer' } }, required: ['total', 'limit', 'offset'] }
paths['/me'].get.responses[200].content['application/json'].example = { data: { id: 'emp-alex-morgan', full_name: 'Alex Morgan', first_name: 'Alex', job_title: 'Software Engineer', organisation: 'DGS', work_arrangement: 'REMOTE', is_active: true, profile: { employee_id: 'emp-alex-morgan', interests: ['Generative AI', 'Photography'], skills: ['TypeScript'], leaderboard_visibility: true }, roles: ['EMPLOYEE'] } }
paths['/me/progression'].get.responses[200].content['application/json'].example = { data: [{ employee_id: 'emp-alex-morgan', guild_id: 'guild-ai-generative-ai', lifetime_xp: 850, level_name: 'Contributor', min_xp: 500, next_level_xp: 1500, progress_percent: 35, xp_remaining: 650 }] }
paths['/guilds'].get.responses[200].content['application/json'].example = { data: [{ id: 'guild-photography', name: 'Photography', category_code: 'CREATIVE', status: 'ACTIVE', tags: ['photo'], member_count: 312, upcoming_activity_count: 2 }], meta: { total: 12, limit: 25, offset: 0 } }

// Idempotent creates answer 200 (not 201) when the same idempotency_key is sent again.
for (const route of ['/agent-actions', '/recognitions']) {
  const created = paths[route].post.responses[201]
  paths[route].post.responses[200] = { ...created, description: 'Same idempotency_key as an earlier request: the existing result' }
}

const spec = {
  openapi: '3.0.3',
  info: { title: 'GrowSphere API', version: '1.0.0', description: 'Core API. Field names and values follow GrowSphere_PostgreSQL_Schema.sql. Generated from src/server/contract.ts. Authentication is not defined: the caller is always the signed-in employee ("me").' },
  servers: [{ url: 'http://localhost:3000/api' }],
  paths,
  components: { schemas },
}
fs.mkdirSync(path.join(root, 'docs'), { recursive: true })
fs.writeFileSync(path.join(root, 'docs/openapi.json'), JSON.stringify(spec, null, 2))
console.log(`schemas: ${Object.keys(schemas).length}, paths: ${Object.keys(paths).length}, operations: ${Object.values(paths).reduce((n, p) => n + Object.keys(p).length, 0)}`)
