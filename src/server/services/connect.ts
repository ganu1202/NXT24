import type { Db, Row } from '../db/engine'
import { badRequest, conflict, forbidden, notFound } from '../http'
import { notify, recordEvent } from './xp'
import { isMember, must, newId, newest, nowIso, oneOfValue, optText, pub, text } from './util'

// ------------------------------------------------------------ forms (mock organisational adapters)
export const listForms = (db: Db): Row[] => db.rows('forms')

function assignmentItem(db: Db, a: Row): Row {
  return {
    ...a,
    form: db.get('forms', a.form_id as string)!,
    responses: (db.get('form_responses', a.id as string)?.responses as Row | undefined) ?? null,
    submission: db.findOne('form_submissions', (s) => s.assignment_id === a.id) ?? null,
  }
}
function ownAssignment(db: Db, me: string, id: string): Row {
  const a = must(db, 'form_assignments', id, 'Form assignment')
  if (a.employee_id !== me) throw forbidden('This form is assigned to someone else')
  return a
}
export const myAssignments = (db: Db, me: string): Row[] => newest(db.find('form_assignments', (a) => a.employee_id === me), 'assigned_at').map((a) => assignmentItem(db, a))

export function saveResponses(db: Db, me: string, id: string, body: Record<string, unknown>): Row {
  const a = ownAssignment(db, me, id)
  if (a.status === 'MOCK_SUBMITTED') throw conflict('This form was already submitted')
  const responses = body.responses
  if (typeof responses !== 'object' || responses === null || Array.isArray(responses)) throw badRequest('responses must be an object')
  const existing = db.get('form_responses', id)
  if (existing) db.update('form_responses', existing, { responses, updated_at: nowIso() })
  else db.insert('form_responses', { assignment_id: id, responses, updated_at: nowIso() })
  db.update('form_assignments', a, { status: 'DRAFT_SAVED' })
  return assignmentItem(db, a)
}

/** Nothing is sent anywhere: the submission is stored with a mock confirmation id. */
export function submitForm(db: Db, me: string, id: string): Row {
  const a = ownAssignment(db, me, id)
  if (a.status === 'MOCK_SUBMITTED') throw conflict('This form was already submitted')
  const responses = (db.get('form_responses', id)?.responses ?? {}) as Row
  const fields = ((db.get('forms', a.form_id as string)!.schema_json as Row).fields ?? []) as { key: string; label?: string }[]
  const missing = fields.filter((f) => responses[f.key] === undefined || responses[f.key] === null || responses[f.key] === '').map((f) => f.key)
  if (!fields.length && !Object.keys(responses).length) throw badRequest('Nothing to submit yet')
  if (missing.length) throw badRequest(`Answer these first: ${missing.join(', ')}`, { missing })
  const s = db.insert('form_submissions', { id: `submission-${newId()}`, assignment_id: id, action_id: null, submitted_responses: responses, confirmation_id: `MOCK-FORM-${newId().slice(0, 8).toUpperCase()}`, submitted_at: nowIso(), execution_mode: 'MOCK_ADAPTER' })
  db.update('form_assignments', a, { status: 'MOCK_SUBMITTED' })
  const event = recordEvent(db, { employeeId: me, type: 'FORM_SUBMITTED', module: 'Forms', entityType: 'form_assignment', entityId: id, outcome: 'Mock submitted', dedupeKey: `form-${id}` })
  db.update('engagement_events', event as unknown as Row, { execution_mode: 'MOCK_ADAPTER', provenance: 'MOCK_EXTERNAL_TRANSACTION' })
  return s
}

// ------------------------------------------------------------ recognition
const today = () => nowIso().slice(0, 10)

function allowance(db: Db, me: string): Row {
  const a = db.findOne('appreciation_allowances', (x) => x.employee_id === me && (x.period_start as string) <= today() && today() < (x.period_end as string))
  if (!a) throw notFound('Appreciation allowance for this period')
  const used = db.find('recognitions', (r) => r.sender_id === me && r.allowance_period_start === a.period_start).length
  return { ...a, remaining: (a.allowance as number) - used }
}
export const myAllowance = allowance

function recognitionItem(db: Db, r: Row): Row {
  return { ...r, sender: pub(db, r.sender_id as string), recipient: pub(db, r.recipient_id as string) }
}
export function listRecognitions(db: Db, me: string, q: URLSearchParams): Row[] {
  const direction = q.get('direction') === 'sent' ? 'sent' : 'received'
  const guild = q.get('guild_id')
  return newest(db.find('recognitions', (r) => (direction === 'sent' ? r.sender_id === me : r.recipient_id === me) && (!guild || r.guild_id === guild))).map((r) => recognitionItem(db, r))
}
export function createRecognition(db: Db, me: string, body: Record<string, unknown>): { value: Row; created: boolean } {
  const key = text(body, 'idempotency_key')
  const existing = db.findOne('recognitions', (r) => r.sender_id === me && r.idempotency_key === key)
  if (existing) return { value: { recognition: existing, allowance: allowance(db, me) }, created: false }
  const recipient = text(body, 'recipient_id')
  if (recipient === me) throw badRequest('You cannot recognise yourself')
  const person = must(db, 'employees', recipient, 'Employee')
  if (!person.is_active) throw badRequest('That person is no longer active')
  const guildId = optText(body, 'guild_id')
  if (guildId) {
    must(db, 'guilds', guildId, 'Guild')
    if (!isMember(db, guildId, me)) throw forbidden('Join this guild first')
  }
  const current = allowance(db, me)
  if ((current.remaining as number) <= 0) throw conflict('You have used all your appreciations for this period')
  const r = db.insert('recognitions', {
    id: `recognition-${newId()}`,
    sender_id: me,
    recipient_id: recipient,
    guild_id: guildId,
    category: text(body, 'category'),
    message: text(body, 'message'),
    visibility: text(body, 'visibility'),
    allowance_period_start: current.period_start,
    idempotency_key: key,
    is_seeded: false,
    created_at: nowIso(),
  })
  const event = recordEvent(db, { employeeId: me, type: 'RECOGNITION_GIVEN', module: 'Recognition', entityType: 'recognition', entityId: r.id as string, guildId, outcome: 'Sent', dedupeKey: `recognition-${String(r.id)}` })
  notify(db, recipient, 'RECOGNITION', `${String(db.get('employees', me)!.full_name)} appreciated you`, r.category as string, '/profile', event.id)
  return { value: { recognition: r, allowance: allowance(db, me) }, created: true }
}

// ------------------------------------------------------------ topics and introductions
const topicItem = (db: Db, me: string, t: Row): Row => ({ ...t, my_interest: (db.get('topic_interests', t.id as string, me)?.status as string | undefined) ?? null })
export const listTopics = (db: Db, me: string): Row[] => newest(db.rows('topics')).map((t) => topicItem(db, me, t))
export function setTopicInterest(db: Db, me: string, id: string, body: Record<string, unknown>): Row {
  const t = must(db, 'topics', id, 'Topic')
  const status = oneOfValue(body.status, 'status', ['INTERESTED', 'SKIPPED'] as const)
  const existing = db.get('topic_interests', id, me)
  if (existing) db.update('topic_interests', existing, { status, updated_at: nowIso() })
  else db.insert('topic_interests', { topic_id: id, employee_id: me, status, updated_at: nowIso() })
  return topicItem(db, me, t)
}

function introDetail(db: Db, me: string, i: Row): Row {
  const everyone = db.find('introduction_participants', (p) => p.introduction_id === i.id)
  // The requester chose the recipient, so they can see who it is and whether they answered.
  const visible = everyone
  return {
    ...i,
    requester: pub(db, i.requester_id as string),
    participants: visible.map((p) => ({ employee_id: p.employee_id, consent_status: p.consent_status, responded_at: p.responded_at ?? null })),
    meeting_proposal: newest(db.find('meeting_proposals', (m) => m.introduction_id === i.id), 'proposed_start')[0] ?? null,
  }
}
function involved(db: Db, me: string, i: Row): boolean {
  return i.requester_id === me || !!db.get('introduction_participants', i.id as string, me)
}
export function listIntroductions(db: Db, me: string): Row[] {
  return newest(db.find('introductions', (i) => involved(db, me, i))).map((i) => introDetail(db, me, i))
}
export function createIntroduction(db: Db, me: string, body: Record<string, unknown>): Row {
  const recipient = text(body, 'recipient_id')
  if (recipient === me) throw badRequest('You cannot introduce yourself to yourself')
  must(db, 'employees', recipient, 'Employee')
  if (!db.get('employee_profiles', me)?.matching_consent || !db.get('employee_profiles', recipient)?.matching_consent) {
    throw conflict('Both people need to turn on matching consent first')
  }
  const topicId = optText(body, 'topic_id')
  if (topicId) must(db, 'topics', topicId, 'Topic')
  const topic = text(body, 'topic')
  const open = db.find('introductions', (i) => i.requester_id === me && i.topic === topic && ['CONSENT_PENDING', 'ACCEPTED', 'MEETING_PROPOSED'].includes(i.status as string)).find((i) => db.get('introduction_participants', i.id as string, recipient))
  if (open) throw conflict('You already have an open introduction with this person on this topic')
  const i = db.insert('introductions', { id: `intro-${newId()}`, requester_id: me, topic_id: topicId, topic, message: optText(body, 'message'), status: 'CONSENT_PENDING', execution_mode: 'MOCK_ADAPTER', created_at: nowIso(), completed_at: null })
  db.insert('introduction_participants', { introduction_id: i.id, employee_id: recipient, consent_status: 'PENDING', responded_at: null })
  notify(db, recipient, 'CONNECTION', `${String(db.get('employees', me)!.full_name)} would like to connect`, topic, '/profile')
  return introDetail(db, me, i)
}
export function respondIntroduction(db: Db, me: string, id: string, body: Record<string, unknown>): Row {
  const i = must(db, 'introductions', id, 'Introduction')
  const p = db.get('introduction_participants', id, me)
  if (!p) throw forbidden('This introduction is not for you')
  if (p.consent_status !== 'PENDING' || i.status !== 'CONSENT_PENDING') throw conflict('You have already answered this introduction')
  const consent = oneOfValue(body.consent, 'consent', ['ACCEPTED', 'DECLINED'] as const)
  db.update('introduction_participants', p, { consent_status: consent, responded_at: nowIso() })
  db.update('introductions', i, { status: consent })
  notify(db, i.requester_id as string, 'CONNECTION', consent === 'ACCEPTED' ? 'Your introduction was accepted' : 'Your introduction was declined', i.topic as string, '/profile')
  return introDetail(db, me, i)
}
export function proposeMeeting(db: Db, me: string, id: string, body: Record<string, unknown>): Row {
  const i = must(db, 'introductions', id, 'Introduction')
  if (!involved(db, me, i)) throw forbidden('This introduction is not yours')
  if (i.status !== 'ACCEPTED') throw conflict('A meeting can be proposed once the introduction is accepted')
  if (db.findOne('meeting_proposals', (m) => m.introduction_id === id)) throw conflict('A meeting was already proposed')
  const start = body.proposed_start
  if (typeof start !== 'string' || Number.isNaN(Date.parse(start))) throw badRequest('proposed_start must be an ISO 8601 date and time')
  const minutes = body.duration_minutes
  if (typeof minutes !== 'number' || !(minutes > 0)) throw badRequest('duration_minutes must be a positive number')
  const m = db.insert('meeting_proposals', { id: `meeting-${newId()}`, introduction_id: id, proposed_start: new Date(start).toISOString(), duration_minutes: minutes, mode: optText(body, 'mode'), agenda: optText(body, 'agenda'), status: 'PROPOSED', is_mock: true, external_reference: `MOCK-CAL-${newId().slice(0, 8).toUpperCase()}` })
  db.update('introductions', i, { status: 'MEETING_PROPOSED' })
  const other = i.requester_id === me ? (db.find('introduction_participants', (p) => p.introduction_id === id)[0].employee_id as string) : (i.requester_id as string)
  notify(db, other, 'CONNECTION', 'A meeting was proposed', i.topic as string, '/profile')
  return m
}
