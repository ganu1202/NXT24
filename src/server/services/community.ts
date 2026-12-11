import type { Db, Row } from '../db/engine'
import { badRequest, conflict, forbidden } from '../http'
import { canRunGuild, isAdmin } from './identity'
import { awardXp, notify, recordEvent } from './xp'
import { contains, hasTag, isMember, must, newId, newest, nowIso, oldest, oneOfValue, optList, optNumber, optText, optTime, pub, requireMember, text } from './util'

// ------------------------------------------------------------ announcements
export function listAnnouncements(db: Db, communityId: string): Row[] {
  must(db, 'communities', communityId, 'Community')
  return newest(db.find('community_announcements', (a) => a.community_id === communityId))
}
export function createAnnouncement(db: Db, me: string, communityId: string, body: Record<string, unknown>): Row {
  must(db, 'communities', communityId, 'Community')
  if (!isAdmin(db, me)) throw forbidden('Only a platform admin can post announcements')
  return db.insert('community_announcements', { id: `announce-${newId()}`, community_id: communityId, author_id: me, title: text(body, 'title'), body: optText(body, 'body'), created_at: nowIso() })
}

// ------------------------------------------------------------ feed
function postItem(db: Db, me: string, p: Row): Row {
  const reactions = db.find('post_reactions', (r) => r.post_id === p.id)
  const counts: Record<string, number> = {}
  for (const r of reactions) counts[r.reaction as string] = (counts[r.reaction as string] ?? 0) + 1
  return {
    ...p,
    author: pub(db, p.author_id as string),
    reaction_counts: counts,
    comment_count: db.find('post_comments', (c) => c.post_id === p.id).length,
    my_reaction: (reactions.find((r) => r.employee_id === me)?.reaction as string | undefined) ?? null,
  }
}
export function listPosts(db: Db, me: string, guildId: string, q: URLSearchParams): Row[] {
  must(db, 'guilds', guildId, 'Guild')
  const type = q.get('post_type')
  return newest(db.find('guild_posts', (p) => p.guild_id === guildId && (!type || p.post_type === type))).map((p) => postItem(db, me, p))
}
export function createPost(db: Db, me: string, guildId: string, body: Record<string, unknown>): Row {
  must(db, 'guilds', guildId, 'Guild')
  requireMember(db, guildId, me)
  const post = db.insert('guild_posts', {
    id: `post-${newId()}`,
    guild_id: guildId,
    author_id: me,
    post_type: optText(body, 'post_type') ?? 'DISCUSSION',
    body: text(body, 'body'),
    related_entity_type: optText(body, 'related_entity_type'),
    related_entity_id: optText(body, 'related_entity_id'),
    created_at: nowIso(),
  })
  return postItem(db, me, post)
}
export function setReaction(db: Db, me: string, postId: string, body: Record<string, unknown> | null): Row {
  const post = must(db, 'guild_posts', postId, 'Post')
  const existing = db.get('post_reactions', postId, me)
  if (body === null) {
    if (existing) db.remove('post_reactions', existing)
  } else {
    requireMember(db, post.guild_id as string, me)
    const reaction = text(body, 'reaction')
    if (existing) db.update('post_reactions', existing, { reaction })
    else db.insert('post_reactions', { post_id: postId, employee_id: me, reaction, created_at: nowIso() })
  }
  return postItem(db, me, post)
}
export function listComments(db: Db, postId: string): Row[] {
  must(db, 'guild_posts', postId, 'Post')
  return oldest(db.find('post_comments', (c) => c.post_id === postId)).map((c) => ({ ...c, author: pub(db, c.author_id as string) }))
}
export function createComment(db: Db, me: string, postId: string, body: Record<string, unknown>): Row {
  const post = must(db, 'guild_posts', postId, 'Post')
  requireMember(db, post.guild_id as string, me)
  const c = db.insert('post_comments', { id: `comment-${newId()}`, post_id: postId, author_id: me, body: text(body, 'body'), created_at: nowIso() })
  return { ...c, author: pub(db, me) }
}

// ------------------------------------------------------------ questions and answers
const score = (db: Db, table: string, col: string, id: string) => db.find(table, (v) => v[col] === id).reduce((s, v) => s + (v.vote as number), 0)

function answerItem(db: Db, me: string, a: Row): Row {
  return { ...a, author: pub(db, a.author_id as string), vote_score: score(db, 'answer_votes', 'answer_id', a.id as string), my_vote: (db.get('answer_votes', a.id as string, me)?.vote as number | undefined) ?? null }
}
function questionItem(db: Db, me: string, q: Row): Row {
  const answers = db.find('answers', (a) => a.question_id === q.id)
  return {
    ...q,
    author: pub(db, q.author_id as string),
    answer_count: answers.length,
    vote_score: score(db, 'question_votes', 'question_id', q.id as string),
    my_vote: (db.get('question_votes', q.id as string, me)?.vote as number | undefined) ?? null,
    has_accepted_answer: answers.some((a) => a.accepted_at !== null && a.accepted_at !== undefined),
  }
}
export function listQuestions(db: Db, me: string, q: URLSearchParams): Row[] {
  const guild = q.get('guild_id')
  const term = q.get('q')
  const tag = q.get('tag')
  const unanswered = q.get('unanswered') === 'true'
  return newest(
    db.find('questions', (x) => (!guild || x.guild_id === guild) && (contains(x.title, term) || contains(x.description, term)) && hasTag(x.tags, tag)),
  )
    .map((x) => questionItem(db, me, x))
    .filter((x) => !unanswered || x.answer_count === 0)
}
export function questionDetail(db: Db, me: string, id: string): Row {
  const q = must(db, 'questions', id, 'Question')
  const answers = db.find('answers', (a) => a.question_id === id).map((a) => answerItem(db, me, a))
  answers.sort((a, b) => Number(!!b.accepted_at) - Number(!!a.accepted_at) || (b.vote_score as number) - (a.vote_score as number))
  return { ...questionItem(db, me, q), answers }
}
export function createQuestion(db: Db, me: string, guildId: string, body: Record<string, unknown>): Row {
  must(db, 'guilds', guildId, 'Guild')
  requireMember(db, guildId, me)
  const q = db.insert('questions', { id: `question-${newId()}`, guild_id: guildId, author_id: me, title: text(body, 'title'), description: text(body, 'description'), tags: optList(body, 'tags'), created_at: nowIso() })
  recordEvent(db, { employeeId: me, type: 'QUESTION_PUBLISHED', module: 'Guild Q&A', entityType: 'question', entityId: q.id as string, guildId, outcome: 'Published', meaningful: true, dedupeKey: `question-${String(q.id)}` })
  return questionItem(db, me, q)
}
export function createAnswer(db: Db, me: string, questionId: string, body: Record<string, unknown>): Row {
  const q = must(db, 'questions', questionId, 'Question')
  requireMember(db, q.guild_id as string, me)
  const a = db.insert('answers', { id: `answer-${newId()}`, question_id: questionId, author_id: me, body: text(body, 'body'), accepted_at: null, created_at: nowIso() })
  recordEvent(db, { employeeId: me, type: 'ANSWER_PUBLISHED', module: 'Guild Q&A', entityType: 'answer', entityId: a.id as string, guildId: q.guild_id as string, outcome: 'Published', meaningful: true, dedupeKey: `answer-${String(a.id)}` })
  if (q.author_id !== me) notify(db, q.author_id as string, 'QA', 'Your question has a new answer', q.title as string, '/guilds')
  return answerItem(db, me, a)
}
export function acceptAnswer(db: Db, me: string, answerId: string): Row {
  const a = must(db, 'answers', answerId, 'Answer')
  const q = db.get('questions', a.question_id as string)!
  if (q.author_id !== me) throw forbidden('Only the person who asked can accept an answer')
  if (a.accepted_at) throw conflict('This answer is already accepted')
  db.update('answers', a, { accepted_at: nowIso() })
  if (a.author_id !== me) {
    const event = recordEvent(db, { employeeId: a.author_id as string, type: 'ANSWER_ACCEPTED', module: 'Guild Q&A', entityType: 'answer', entityId: answerId, guildId: q.guild_id as string, outcome: 'Accepted', meaningful: true, dedupeKey: `accepted-${answerId}` })
    awardXp(db, { employeeId: a.author_id as string, guildId: q.guild_id as string, ruleCode: 'ACCEPTED_ANSWER', businessKey: `accepted-${answerId}`, sourceActivityId: answerId, reason: 'Your answer was accepted', eventId: event.id })
    notify(db, a.author_id as string, 'QA', 'Your answer was accepted', q.title as string, '/guilds', event.id)
  }
  return answerItem(db, me, a)
}
function vote(db: Db, me: string, table: 'question_votes' | 'answer_votes', col: string, ownerId: unknown, id: string, body: Record<string, unknown>): void {
  const v = body.vote
  if (v !== 1 && v !== -1) throw badRequest('vote must be 1 or -1')
  if (ownerId === me) throw badRequest('You cannot vote on your own post')
  const existing = db.get(table, id, me)
  if (existing) db.update(table, existing, { vote: v })
  else db.insert(table, { [col]: id, employee_id: me, vote: v })
}
export function voteQuestion(db: Db, me: string, id: string, body: Record<string, unknown>): Row {
  const q = must(db, 'questions', id, 'Question')
  vote(db, me, 'question_votes', 'question_id', q.author_id, id, body)
  return questionItem(db, me, q)
}
export function voteAnswer(db: Db, me: string, id: string, body: Record<string, unknown>): Row {
  const a = must(db, 'answers', id, 'Answer')
  vote(db, me, 'answer_votes', 'answer_id', a.author_id, id, body)
  return answerItem(db, me, a)
}

// ------------------------------------------------------------ challenges
const myEntry = (db: Db, me: string, challengeId: string): Row | null => {
  const own = db.findOne('challenge_entries', (e) => e.challenge_id === challengeId && e.owner_id === me)
  if (own) return own
  const joined = db.find('challenge_entry_members', (m) => m.employee_id === me).map((m) => db.get('challenge_entries', m.entry_id as string)).find((e) => e?.challenge_id === challengeId)
  return joined ?? null
}
function challengeDetail(db: Db, me: string, c: Row): Row {
  return {
    ...c,
    collaborating_guild_ids: db.find('challenge_collaborating_guilds', (x) => x.challenge_id === c.id).map((x) => x.guild_id as string),
    entry_count: db.find('challenge_entries', (e) => e.challenge_id === c.id).length,
    my_entry: myEntry(db, me, c.id as string),
  }
}
export function listChallenges(db: Db, me: string, q: URLSearchParams): Row[] {
  const guild = q.get('guild_id')
  const status = q.get('status')
  const format = q.get('format')
  return newest(db.find('challenges', (c) => (!guild || c.guild_id === guild) && (!status || c.status === status) && (!format || c.format === format)), 'deadline_at').map((c) => challengeDetail(db, me, c))
}
export const getChallenge = (db: Db, me: string, id: string): Row => challengeDetail(db, me, must(db, 'challenges', id, 'Challenge'))
export function createChallenge(db: Db, me: string, guildId: string, body: Record<string, unknown>): Row {
  must(db, 'guilds', guildId, 'Guild')
  if (!canRunGuild(db, guildId, me)) throw forbidden('Only a captain, co-captain, driver or admin can create a challenge')
  const c = db.insert('challenges', {
    id: `challenge-${newId()}`,
    guild_id: guildId,
    title: text(body, 'title'),
    description: optText(body, 'description'),
    challenge_type: optText(body, 'challenge_type'),
    difficulty: optText(body, 'difficulty'),
    format: oneOfValue(body.format, 'format', ['INDIVIDUAL', 'TEAM'] as const),
    starts_at: optTime(body, 'starts_at'),
    deadline_at: optTime(body, 'deadline_at'),
    xp_award: optNumber(body, 'xp_award') ?? 100,
    reward_points: optNumber(body, 'reward_points') ?? 0,
    evaluation_mode: body.evaluation_mode === undefined ? 'MANUAL' : oneOfValue(body.evaluation_mode, 'evaluation_mode', ['MANUAL', 'EXTERNAL', 'MOCK'] as const),
    rules: typeof body.rules === 'object' && body.rules && !Array.isArray(body.rules) ? body.rules : {},
    status: 'OPEN',
    created_by: me,
  })
  for (const g of optList(body, 'collaborating_guild_ids')) {
    must(db, 'guilds', g, 'Guild')
    db.insert('challenge_collaborating_guilds', { challenge_id: c.id, guild_id: g })
  }
  return challengeDetail(db, me, c)
}
function entryDetail(db: Db, e: Row): Row {
  const evaluation = newest(db.find('challenge_evaluations', (x) => x.entry_id === e.id), 'evaluated_at')[0] ?? null
  return { ...e, member_ids: db.find('challenge_entry_members', (m) => m.entry_id === e.id).map((m) => m.employee_id as string), evaluation }
}
export function joinChallenge(db: Db, me: string, challengeId: string): Row {
  const c = must(db, 'challenges', challengeId, 'Challenge')
  requireMember(db, c.guild_id as string, me)
  if (c.status !== 'OPEN') throw conflict('This challenge is closed')
  if (c.deadline_at && (c.deadline_at as string) < nowIso()) throw conflict('The deadline has passed')
  if (myEntry(db, me, challengeId)) throw conflict('You have already joined this challenge')
  const e = db.insert('challenge_entries', { id: `entry-${newId()}`, challenge_id: challengeId, owner_id: me, title: null, description: null, submission_url: null, status: 'JOINED', joined_at: nowIso(), submitted_at: null })
  if (c.format === 'TEAM') db.insert('challenge_entry_members', { entry_id: e.id, employee_id: me })
  return entryDetail(db, e)
}
export function updateEntry(db: Db, me: string, id: string, body: Record<string, unknown>): Row {
  const e = must(db, 'challenge_entries', id, 'Entry')
  if (e.owner_id !== me) throw forbidden('Only the owner can change this entry')
  if (!['JOINED', 'DRAFT'].includes(e.status as string)) throw conflict('This entry can no longer be changed')
  const patch: Row = {}
  for (const k of ['title', 'description', 'submission_url']) if (body[k] !== undefined) patch[k] = optText(body, k)
  const status = body.status === undefined ? 'DRAFT' : oneOfValue(body.status, 'status', ['DRAFT', 'SUBMITTED'] as const)
  patch.status = status
  if (status === 'SUBMITTED') {
    const title = patch.title !== undefined ? patch.title : e.title
    if (!title) throw badRequest('title is needed to submit')
    patch.submitted_at = nowIso()
  }
  return entryDetail(db, db.update('challenge_entries', e, patch))
}
export function addEntryMember(db: Db, me: string, id: string, body: Record<string, unknown>): Row {
  const e = must(db, 'challenge_entries', id, 'Entry')
  const c = db.get('challenges', e.challenge_id as string)!
  if (e.owner_id !== me) throw forbidden('Only the owner can add team members')
  if (c.format !== 'TEAM') throw badRequest('Only team challenges have team members')
  if (!['JOINED', 'DRAFT'].includes(e.status as string)) throw conflict('This entry can no longer be changed')
  const who = text(body, 'employee_id')
  must(db, 'employees', who, 'Employee')
  if (!isMember(db, c.guild_id as string, who)) throw badRequest('That person is not in this guild')
  if (db.get('challenge_entry_members', id, who)) throw conflict('Already on this team')
  if (myEntry(db, who, c.id as string)) throw conflict('That person is already in another entry')
  const size = (c.rules as Record<string, unknown>)?.team_size
  if (typeof size === 'number' && db.find('challenge_entry_members', (m) => m.entry_id === id).length >= size) throw conflict('The team is full')
  db.insert('challenge_entry_members', { entry_id: id, employee_id: who })
  notify(db, who, 'CHALLENGE', `You were added to a team for ${String(c.title)}`, null, '/guilds')
  return entryDetail(db, e)
}
export function evaluateEntry(db: Db, me: string, id: string, body: Record<string, unknown>): Row {
  const e = must(db, 'challenge_entries', id, 'Entry')
  const c = db.get('challenges', e.challenge_id as string)!
  if (!canRunGuild(db, c.guild_id as string, me)) throw forbidden('Only a captain, co-captain, driver or admin can evaluate')
  const members = db.find('challenge_entry_members', (m) => m.entry_id === id).map((m) => m.employee_id as string)
  if (e.owner_id === me || members.includes(me)) throw forbidden('You cannot evaluate your own entry')
  if (!['SUBMITTED', 'UNDER_EVALUATION'].includes(e.status as string)) throw conflict('Only submitted entries can be evaluated')
  if (typeof body.verified !== 'boolean') throw badRequest('verified must be true or false')
  const scoreValue = optNumber(body, 'score')
  if (scoreValue !== null && (scoreValue < 0 || scoreValue > 100)) throw badRequest('score must be between 0 and 100')
  db.insert('challenge_evaluations', { id: `eval-${newId()}`, entry_id: id, evaluator_id: me, score: scoreValue, feedback: optText(body, 'feedback'), evaluation_mode: c.evaluation_mode, external_reference: null, verified: body.verified, evaluated_at: nowIso() })
  db.update('challenge_entries', e, { status: body.verified ? 'COMPLETED' : 'EVALUATED' })
  if (body.verified) {
    for (const who of new Set([e.owner_id as string, ...members])) {
      const event = recordEvent(db, { employeeId: who, type: 'CHALLENGE_COMPLETED', module: 'Guild Challenges', entityType: 'challenge', entityId: c.id as string, guildId: c.guild_id as string, outcome: 'Verified', meaningful: true, dedupeKey: `challenge-${String(c.id)}-${who}` })
      awardXp(db, { employeeId: who, guildId: c.guild_id as string, ruleCode: 'CHALLENGE_COMPLETE', businessKey: `challenge-${String(c.id)}`, sourceActivityId: c.id as string, reason: `Completed ${String(c.title)}`, eventId: event.id, amount: c.xp_award as number })
      notify(db, who, 'CHALLENGE', `Your entry for ${String(c.title)} was verified`, null, '/guilds', event.id)
    }
  }
  return entryDetail(db, e)
}

// ------------------------------------------------------------ projects
function projectDetail(db: Db, me: string, p: Row): Row {
  const members = db.find('project_members', (m) => m.project_id === p.id)
  return {
    ...p,
    collaborating_guild_ids: db.find('project_collaborating_guilds', (x) => x.project_id === p.id).map((x) => x.guild_id as string),
    members: oldest(members, 'requested_at').map((m) => ({ ...m, employee: pub(db, m.employee_id as string) })),
    milestones: oldest(db.find('project_milestones', (m) => m.project_id === p.id), 'due_at'),
    my_membership: members.find((m) => m.employee_id === me) ?? null,
  }
}
export function listProjects(db: Db, me: string, q: URLSearchParams): Row[] {
  const guild = q.get('guild_id')
  const stage = q.get('stage')
  const skill = q.get('skill')
  return newest(db.find('projects', (p) => (!guild || p.guild_id === guild) && (!stage || p.stage === stage) && hasTag(p.required_skills, skill))).map((p) => projectDetail(db, me, p))
}
export const getProject = (db: Db, me: string, id: string): Row => projectDetail(db, me, must(db, 'projects', id, 'Project'))
export function createProject(db: Db, me: string, guildId: string, body: Record<string, unknown>): Row {
  must(db, 'guilds', guildId, 'Guild')
  requireMember(db, guildId, me)
  const p = db.insert('projects', {
    id: `project-${newId()}`,
    guild_id: guildId,
    creator_id: me,
    title: text(body, 'title'),
    description: optText(body, 'description'),
    problem_statement: optText(body, 'problem_statement'),
    expected_outcome: optText(body, 'expected_outcome'),
    required_skills: optList(body, 'required_skills'),
    stage: 'IDEA',
    openings: optNumber(body, 'openings'),
    repository_url: optText(body, 'repository_url'),
    created_at: nowIso(),
  })
  for (const g of optList(body, 'collaborating_guild_ids')) {
    must(db, 'guilds', g, 'Guild')
    db.insert('project_collaborating_guilds', { project_id: p.id, guild_id: g })
  }
  db.insert('project_members', { project_id: p.id, employee_id: me, role: 'LEAD', status: 'ACTIVE', requested_at: nowIso() })
  return projectDetail(db, me, p)
}
export function updateProject(db: Db, me: string, id: string, body: Record<string, unknown>): Row {
  const p = must(db, 'projects', id, 'Project')
  if (p.creator_id !== me) throw forbidden('Only the project creator can change it')
  const patch: Row = {}
  if (body.title !== undefined) patch.title = text(body, 'title')
  for (const k of ['description', 'repository_url']) if (body[k] !== undefined) patch[k] = optText(body, k)
  if (body.openings !== undefined) patch.openings = optNumber(body, 'openings')
  if (body.stage !== undefined) patch.stage = oneOfValue(body.stage, 'stage', ['IDEA', 'TEAM_FORMATION', 'IN_PROGRESS', 'DEMO_READY', 'COMPLETED'] as const)
  return projectDetail(db, me, db.update('projects', p, patch))
}
export function requestToJoin(db: Db, me: string, id: string, body: Record<string, unknown>): Row {
  const p = must(db, 'projects', id, 'Project')
  const guilds = [p.guild_id as string, ...db.find('project_collaborating_guilds', (x) => x.project_id === id).map((x) => x.guild_id as string)]
  if (!guilds.some((g) => isMember(db, g, me))) throw forbidden('Join one of the guilds on this project first')
  if (p.stage === 'COMPLETED') throw conflict('This project is finished')
  if (db.get('project_members', id, me)) throw conflict('You have already asked to join this project')
  db.insert('project_members', { project_id: id, employee_id: me, role: optText(body, 'role') ?? 'CONTRIBUTOR', status: 'JOIN_REQUESTED', requested_at: nowIso() })
  notify(db, p.creator_id as string, 'PROJECT', 'Someone wants to join your project', p.title as string, '/guilds')
  return projectDetail(db, me, p)
}
const NEXT: Record<string, string[]> = { JOIN_REQUESTED: ['ACCEPTED', 'DECLINED'], ACCEPTED: ['ACTIVE', 'DECLINED'], ACTIVE: ['COMPLETED'], INTERESTED: ['ACCEPTED', 'DECLINED'] }
export function decideMember(db: Db, me: string, id: string, employeeId: string, body: Record<string, unknown>): Row {
  const p = must(db, 'projects', id, 'Project')
  if (p.creator_id !== me) throw forbidden('Only the project creator can decide')
  const m = db.get('project_members', id, employeeId)
  if (!m) throw badRequest(`${employeeId} has not asked to join`)
  const status = oneOfValue(body.status, 'status', ['ACCEPTED', 'ACTIVE', 'DECLINED', 'COMPLETED'] as const)
  if (!(NEXT[m.status as string] ?? []).includes(status)) throw conflict(`A member who is ${String(m.status)} cannot become ${status}`)
  if (status === 'ACCEPTED' && p.openings !== null && p.openings !== undefined) {
    const taken = db.find('project_members', (x) => x.employee_id !== p.creator_id && ['ACCEPTED', 'ACTIVE'].includes(x.status as string) && x.project_id === id).length
    if (taken >= (p.openings as number)) throw conflict('There are no openings left')
  }
  db.update('project_members', m, { status })
  notify(db, employeeId, 'PROJECT', `Your request to join ${String(p.title)} is ${status.toLowerCase()}`, null, '/guilds')
  return projectDetail(db, me, p)
}
export function createMilestone(db: Db, me: string, id: string, body: Record<string, unknown>): Row {
  const p = must(db, 'projects', id, 'Project')
  if (p.creator_id !== me) throw forbidden('Only the project creator can add milestones')
  return db.insert('project_milestones', { id: `milestone-${newId()}`, project_id: id, title: text(body, 'title'), due_at: optTime(body, 'due_at'), completed_at: null, verified_by: null })
}
export function updateMilestone(db: Db, me: string, id: string, body: Record<string, unknown>): Row {
  const m = must(db, 'project_milestones', id, 'Milestone')
  const p = db.get('projects', m.project_id as string)!
  if (p.creator_id !== me) throw forbidden('Only the project creator can verify milestones')
  if (typeof body.completed !== 'boolean') throw badRequest('completed must be true or false')
  db.update('project_milestones', m, body.completed ? { completed_at: nowIso(), verified_by: me } : { completed_at: null, verified_by: null })
  if (body.completed) {
    const active = db.find('project_members', (x) => x.project_id === p.id && x.status === 'ACTIVE')
    for (const a of active) {
      recordEvent(db, { employeeId: a.employee_id as string, type: 'PROJECT_CONTRIBUTION_RECORDED', module: 'Guild Projects', entityType: 'project_milestone', entityId: id, guildId: p.guild_id as string, outcome: 'Verified', meaningful: true, dedupeKey: `milestone-${id}-${String(a.employee_id)}` })
    }
  }
  return m
}
export function listProjectUpdates(db: Db, id: string): Row[] {
  must(db, 'projects', id, 'Project')
  return newest(db.find('project_updates', (u) => u.project_id === id))
}
export function createProjectUpdate(db: Db, me: string, id: string, body: Record<string, unknown>): Row {
  const p = must(db, 'projects', id, 'Project')
  const m = db.get('project_members', id, me)
  if (p.creator_id !== me && m?.status !== 'ACTIVE') throw forbidden('Only project members can post updates')
  return db.insert('project_updates', { id: `pupdate-${newId()}`, project_id: id, author_id: me, body: text(body, 'body'), created_at: nowIso() })
}

// ------------------------------------------------------------ mentorship
const discoverable = (db: Db, m: Row) => m.active === true && db.get('employee_profiles', m.employee_id as string)?.mentor_discovery === true
const mentorItem = (db: Db, m: Row): Row => ({ ...m, employee: pub(db, m.employee_id as string) })
export function listMentors(db: Db, q: URLSearchParams): Row[] {
  const guild = q.get('guild_id')
  const skill = q.get('expertise')
  return db.find('mentors', (m) => discoverable(db, m) && (!guild || m.guild_id === guild) && hasTag(m.expertise, skill)).map((m) => mentorItem(db, m))
}
export function getMentor(db: Db, id: string): Row {
  const m = must(db, 'mentors', id, 'Mentor')
  if (!discoverable(db, m)) throw badRequest('This person is not taking mentees')
  return mentorItem(db, m)
}
function requestDetail(db: Db, r: Row): Row {
  return { ...r, mentor: mentorItem(db, db.get('mentors', r.mentor_id as string)!), milestones: oldest(db.find('mentorship_milestones', (m) => m.request_id === r.id), 'due_at') }
}
export function requestMentor(db: Db, me: string, mentorId: string, body: Record<string, unknown>): Row {
  const mentor = getMentor(db, mentorId)
  if (mentor.employee_id === me) throw badRequest('You cannot mentor yourself')
  requireMember(db, mentor.guild_id as string, me)
  const open = db.findOne('mentorship_requests', (r) => r.mentor_id === mentorId && r.employee_id === me && ['AWAITING_RESPONSE', 'ACCEPTED', 'ACTIVE'].includes(r.status as string))
  if (open) throw conflict('You already have an open request with this mentor')
  const r = db.insert('mentorship_requests', { id: `mreq-${newId()}`, mentor_id: mentorId, employee_id: me, objective: text(body, 'objective'), status: 'AWAITING_RESPONSE', created_at: nowIso() })
  notify(db, mentor.employee_id as string, 'MENTORSHIP', 'New mentorship request', r.objective as string, '/guilds')
  return requestDetail(db, r)
}
export function myMentorship(db: Db, me: string, q: URLSearchParams): Row[] {
  const asMentor = q.get('role') === 'mentor'
  const mine = new Set(db.find('mentors', (m) => m.employee_id === me).map((m) => m.id))
  return newest(db.find('mentorship_requests', (r) => (asMentor ? mine.has(r.mentor_id) : r.employee_id === me))).map((r) => requestDetail(db, r))
}
const MENTOR_STEPS: Record<string, string[]> = { AWAITING_RESPONSE: ['ACCEPTED', 'DECLINED'], ACCEPTED: ['ACTIVE', 'COMPLETED'], ACTIVE: ['COMPLETED'] }
function participantOf(db: Db, me: string, r: Row): 'mentor' | 'mentee' {
  if (r.employee_id === me) return 'mentee'
  if (db.get('mentors', r.mentor_id as string)?.employee_id === me) return 'mentor'
  throw forbidden('This is not your mentorship')
}
export function updateMentorship(db: Db, me: string, id: string, body: Record<string, unknown>): Row {
  const r = must(db, 'mentorship_requests', id, 'Mentorship request')
  const side = participantOf(db, me, r)
  const status = oneOfValue(body.status, 'status', ['ACCEPTED', 'DECLINED', 'ACTIVE', 'COMPLETED', 'CANCELLED'] as const)
  const allowed = status === 'CANCELLED' ? ['AWAITING_RESPONSE', 'ACCEPTED', 'ACTIVE'] : null
  if (allowed ? !allowed.includes(r.status as string) : !(MENTOR_STEPS[r.status as string] ?? []).includes(status)) throw conflict(`A request that is ${String(r.status)} cannot become ${status}`)
  if ((status === 'ACCEPTED' || status === 'DECLINED') && side !== 'mentor') throw forbidden('Only the mentor can answer a request')
  db.update('mentorship_requests', r, { status })
  const other = side === 'mentor' ? (r.employee_id as string) : (db.get('mentors', r.mentor_id as string)!.employee_id as string)
  notify(db, other, 'MENTORSHIP', `Mentorship ${status.toLowerCase()}`, null, '/guilds')
  return requestDetail(db, r)
}
export function createMentorshipMilestone(db: Db, me: string, id: string, body: Record<string, unknown>): Row {
  const r = must(db, 'mentorship_requests', id, 'Mentorship request')
  participantOf(db, me, r)
  if (!['ACCEPTED', 'ACTIVE'].includes(r.status as string)) throw conflict('Milestones can be added once the mentorship is accepted')
  return db.insert('mentorship_milestones', { id: `mm-${newId()}`, request_id: id, goal: text(body, 'goal'), due_at: optTime(body, 'due_at'), completed_at: null })
}
export function updateMentorshipMilestone(db: Db, me: string, id: string, body: Record<string, unknown>): Row {
  const m = must(db, 'mentorship_milestones', id, 'Milestone')
  participantOf(db, me, db.get('mentorship_requests', m.request_id as string)!)
  if (typeof body.completed !== 'boolean') throw badRequest('completed must be true or false')
  return db.update('mentorship_milestones', m, { completed_at: body.completed ? nowIso() : null })
}

// ------------------------------------------------------------ resources
const resourceItem = (db: Db, me: string, r: Row): Row => ({ ...r, bookmarked: !!db.get('resource_bookmarks', r.id as string, me) })
export function listResources(db: Db, me: string, q: URLSearchParams): Row[] {
  const guild = q.get('guild_id')
  const type = q.get('resource_type')
  const tag = q.get('tag')
  const term = q.get('q')
  const saved = q.get('bookmarked') === 'true'
  return newest(db.find('resources', (r) => (!guild || r.guild_id === guild) && (!type || r.resource_type === type) && hasTag(r.tags, tag) && (contains(r.title, term) || contains(r.description, term))))
    .map((r) => resourceItem(db, me, r))
    .filter((r) => !saved || r.bookmarked)
}
export function createResource(db: Db, me: string, guildId: string, body: Record<string, unknown>): Row {
  must(db, 'guilds', guildId, 'Guild')
  requireMember(db, guildId, me)
  const r = db.insert('resources', { id: `resource-${newId()}`, guild_id: guildId, contributor_id: me, title: text(body, 'title'), resource_type: text(body, 'resource_type'), description: optText(body, 'description'), url: optText(body, 'url'), tags: optList(body, 'tags'), created_at: nowIso() })
  recordEvent(db, { employeeId: me, type: 'RESOURCE_CONTRIBUTED', module: 'Guild Resources', entityType: 'resource', entityId: r.id as string, guildId, outcome: 'Published', meaningful: true, dedupeKey: `resource-${String(r.id)}` })
  return resourceItem(db, me, r)
}
export function setBookmark(db: Db, me: string, id: string, on: boolean): Row {
  const r = must(db, 'resources', id, 'Resource')
  const existing = db.get('resource_bookmarks', id, me)
  if (on && !existing) db.insert('resource_bookmarks', { resource_id: id, employee_id: me, created_at: nowIso() })
  if (!on && existing) db.remove('resource_bookmarks', existing)
  return resourceItem(db, me, r)
}

// ------------------------------------------------------------ polls
function pollDetail(db: Db, me: string, p: Row): Row {
  const votes = db.find('poll_votes', (v) => v.poll_id === p.id)
  return {
    ...p,
    options: db.find('poll_options', (o) => o.poll_id === p.id).map((o) => ({ ...o, vote_count: votes.filter((v) => v.option_id === o.id).length })),
    my_option_id: (votes.find((v) => v.employee_id === me)?.option_id as string | undefined) ?? null,
  }
}
export function listPolls(db: Db, me: string, q: URLSearchParams): Row[] {
  const guild = q.get('guild_id')
  const open = q.get('open')
  const now = nowIso()
  return newest(db.find('polls', (p) => (!guild || p.guild_id === guild) && (open === null || (!p.closes_at || (p.closes_at as string) > now) === (open === 'true')))).map((p) => pollDetail(db, me, p))
}
export function createPoll(db: Db, me: string, guildId: string, body: Record<string, unknown>): Row {
  must(db, 'guilds', guildId, 'Guild')
  requireMember(db, guildId, me)
  const options = optList(body, 'options').map((o) => o.trim()).filter(Boolean)
  if (options.length < 2) throw badRequest('A poll needs at least two options')
  const p = db.insert('polls', { id: `poll-${newId()}`, guild_id: guildId, author_id: me, question: text(body, 'question'), anonymous: body.anonymous === true, closes_at: optTime(body, 'closes_at'), created_at: nowIso() })
  options.forEach((label, i) => db.insert('poll_options', { id: `${String(p.id)}-o${i}`, poll_id: p.id, label }))
  return pollDetail(db, me, p)
}
export function votePoll(db: Db, me: string, id: string, body: Record<string, unknown>): Row {
  const p = must(db, 'polls', id, 'Poll')
  requireMember(db, p.guild_id as string, me)
  if (p.closes_at && (p.closes_at as string) <= nowIso()) throw conflict('This poll is closed')
  if (db.get('poll_votes', id, me)) throw conflict('You have already voted')
  const option = text(body, 'option_id')
  if (db.get('poll_options', option)?.poll_id !== id) throw badRequest('option_id is not an option of this poll')
  db.insert('poll_votes', { poll_id: id, employee_id: me, option_id: option, voted_at: nowIso() })
  return pollDetail(db, me, p)
}

// ------------------------------------------------------------ opportunities
const oppItem = (db: Db, me: string, o: Row): Row => ({ ...o, my_interest: (db.get('opportunity_interests', o.id as string, me)?.status as string | undefined) ?? null })
export function listOpportunities(db: Db, me: string, q: URLSearchParams): Row[] {
  const guild = q.get('guild_id')
  const type = q.get('opportunity_type')
  const status = q.get('status')
  return db.find('opportunities', (o) => (!guild || o.guild_id === guild) && (!type || o.opportunity_type === type) && (!status || o.status === status)).map((o) => oppItem(db, me, o))
}
export function setInterest(db: Db, me: string, id: string, on: boolean): Row {
  const o = must(db, 'opportunities', id, 'Opportunity')
  const existing = db.get('opportunity_interests', id, me)
  if (on) {
    requireMember(db, o.guild_id as string, me)
    if (o.status !== 'OPEN') throw conflict('This opportunity is closed')
    if (!existing) db.insert('opportunity_interests', { opportunity_id: id, employee_id: me, status: 'INTERESTED', created_at: nowIso() })
  } else if (existing) db.remove('opportunity_interests', existing)
  return oppItem(db, me, o)
}
