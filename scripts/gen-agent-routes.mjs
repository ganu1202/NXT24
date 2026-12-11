// Builds docs/AGENT-ROUTES.md: every place a screen connects to an agent, and the
// request / response of each endpoint that agent uses.
// Run (dev server running, for real GET responses): node scripts/gen-agent-routes.mjs
// GET responses are real seeded data from the running app (trimmed). POST/PUT responses are
// shape examples built from docs/openapi.json, because calling them would change data/tables.json.
import fs from 'node:fs'
import path from 'node:path'

const root = path.resolve(import.meta.dirname, '..')
const spec = JSON.parse(fs.readFileSync(path.join(root, 'docs/openapi.json'), 'utf8'))
const schemas = spec.components.schemas
const BASE = process.env.API_BASE ?? 'http://localhost:3000/api'

// ------------------------------------------------------------------ live data
async function get(p) {
  try {
    const r = await fetch(BASE + p, { signal: AbortSignal.timeout(4000) })
    if (!r.ok) return null
    return await r.json()
  } catch { return null }
}
const live = (await get('/me')) !== null
const first = async (p, pick = (x) => x.id) => { const j = await get(p); const a = j?.data; return Array.isArray(a) && a[0] ? pick(a[0]) : null }
const GUILD = (await first('/guilds')) ?? 'guild-ai-generative-ai'
const ids = {
  guild: GUILD,
  course: (await first(`/courses?guild_id=${GUILD}`)) ?? 'course-1',
  question: (await first(`/questions?guild_id=${GUILD}`)) ?? 'question-1',
  activity: (await first('/activities')) ?? 'activity-1',
  project: (await first('/projects')) ?? 'project-1',
  member: (await first(`/guilds/${GUILD}/members`, (x) => x.employee_id)) ?? 'emp-priya-sharma',
  conversation: (await first('/conversations')) ?? 'conv-1',
  assignment: (await first('/me/form-assignments')) ?? 'assign-annual-engagement-survey',
  topic: (await first('/topics')) ?? 'topic-ai-work',
  introduction: (await first('/introductions')) ?? 'intro-1',
  action: (await first('/agent-actions')) ?? 'action-1',
}

// ------------------------------------------------------------------ helpers
const ops = new Map()
for (const [p, item] of Object.entries(spec.paths))
  for (const m of ['get', 'post', 'put', 'patch', 'delete']) if (item[m]) ops.set(`${m.toUpperCase()} ${p}`, { method: m.toUpperCase(), path: p, op: item[m] })

const deref = (s) => (s?.$ref ? schemas[s.$ref.split('/').pop()] : s)
function example(s, prop = '', depth = 0) {
  if (!s) return null
  if (s.example !== undefined) return s.example
  if (s.allOf) return example(s.allOf[0], prop, depth)
  if (s.$ref) return depth > 5 ? {} : example(schemas[s.$ref.split('/').pop()], prop, depth + 1)
  if (s.oneOf) return example(s.oneOf[0], prop, depth)
  if (s.enum) return s.enum[0]
  switch (s.type) {
    case 'string':
      if (s.format === 'date-time') return '2026-12-10T09:00:00.000Z'
      if (s.format === 'date') return '2026-12-10'
      if (/employee_id$|_by$|^recipient_id|^sender_id|^author_id|^requester_id/.test(prop)) return 'emp-alex-morgan'
      if (prop === 'guild_id') return ids.guild
      if (prop === 'id') return 'id-1'
      if (/_id$/.test(prop)) return prop.replace(/_id$/, '') + '-1'
      return 'string'
    case 'integer': case 'number': return 1
    case 'boolean': return true
    case 'array': return prop === 'depends_on' ? [] : [example(s.items, prop, depth + 1)]
    case 'object': return s.properties ? Object.fromEntries(Object.entries(s.properties).map(([k, v]) => [k, example(v, k, depth + 1)])) : {}
    default: return {}
  }
}
function trim(v, depth = 0) {
  if (Array.isArray(v)) return v.slice(0, depth === 0 ? 1 : 2).map((x) => trim(x, depth + 1))
  if (v && typeof v === 'object') return Object.fromEntries(Object.entries(v).map(([k, x]) => [k, trim(x, depth + 1)]))
  if (typeof v === 'string' && v.length > 120) return v.slice(0, 117) + '...'
  return v
}
const json = (o) => '```json\n' + JSON.stringify(o, null, 2) + '\n```'
const anchor = (key) => 'ep-' + key.toLowerCase().replace(/[{}]/g, '').replace(/[^a-z0-9_]+/g, '-').replace(/^-|-$/g, '')

// ------------------------------------------------------------------ endpoint samples
// url = the exact call shown in the doc. body = realistic request body for writes.
const G = ids.guild
const E = {
  'GET /agents': { url: '/agents' },
  'POST /conversations': { url: '/conversations', body: { agent_id: 'guild', title: 'Ask Nova about this Guild', context: { guild_id: G, source: 'Guild header' } } },
  'GET /conversations': { url: '/conversations?agent_id=guild' },
  'DELETE /conversations/{id}': { url: `/conversations/${ids.conversation}` },
  'GET /conversations/{id}/messages': { url: `/conversations/${ids.conversation}/messages` },
  'POST /conversations/{id}/messages': { url: `/conversations/${ids.conversation}/messages`, body: { body: 'Help me find a Guild based on my interests' } },
  'POST /agent-actions': { url: '/agent-actions', body: { agent_id: 'guild', action_type: 'JOIN_GUILD', idempotency_key: 'act-2026-12-10-001', conversation_id: ids.conversation, guild_id: G, source: 'copilot', target_entity_type: 'GUILD', target_entity_id: G, parameters: { guild_id: G }, execution_mode: 'LOCAL' } },
  'GET /agent-actions': { url: '/agent-actions?status=AWAITING_APPROVAL' },
  'GET /agent-actions/{id}': { url: `/agent-actions/${ids.action}` },
  'POST /agent-actions/{id}/approval': { url: `/agent-actions/${ids.action}/approval`, body: { decision: 'APPROVED', reviewed_parameters: { guild_id: G } } },
  'POST /agent-plans': { url: '/agent-plans', body: { goal: 'Get started in the AI & Generative AI Guild', conversation_id: ids.conversation } },
  'GET /agent-plans/{id}': { url: '/agent-plans/plan-1' },
  'GET /guilds': { url: '/guilds?q=ai&limit=25' },
  'GET /guilds/{id}': { url: `/guilds/${G}` },
  'GET /guilds/{id}/members': { url: `/guilds/${G}/members?limit=25` },
  'GET /game-rooms': { url: '/game-rooms' },
  'GET /activities': { url: `/activities?guild_id=${G}&status=PUBLISHED` },
  'GET /activities/{id}': { url: `/activities/${ids.activity}` },
  'GET /courses': { url: `/courses?guild_id=${G}` },
  'GET /courses/{id}': { url: `/courses/${ids.course}` },
  'GET /me/enrolments': { url: '/me/enrolments' },
  'GET /opportunities': { url: `/opportunities?guild_id=${G}` },
  'GET /topics': { url: '/topics' },
  'GET /employees': { url: '/employees?q=priya' },
  'GET /employees/{id}': { url: `/employees/${ids.member}` },
  'GET /projects/{id}': { url: `/projects/${ids.project}` },
  'GET /introductions': { url: '/introductions' },
  'POST /introductions': { url: '/introductions', body: { recipient_id: 'emp-priya-sharma', topic: 'Career conversations', topic_id: 'topic-culture', message: 'Would love to hear about your path.' } },
  'POST /introductions/{id}/response': { url: `/introductions/${ids.introduction}/response`, body: { consent: 'ACCEPTED' } },
  'GET /knowledge/search': { url: '/knowledge/search?q=leave%20policy&limit=5' },
  'GET /questions': { url: `/questions?guild_id=${G}&unanswered=true` },
  'GET /questions/{id}': { url: `/questions/${ids.question}` },
  'GET /me/appreciation-allowance': { url: '/me/appreciation-allowance' },
  'POST /recognitions': { url: '/recognitions', body: { idempotency_key: 'rec-2026-12-10-001', recipient_id: 'emp-priya-sharma', category: 'Knowledge Sharing', message: 'Thanks for walking me through the agent prototype.', visibility: 'Visible in Guild', guild_id: G } },
  'GET /me/form-assignments': { url: '/me/form-assignments' },
  'PUT /form-assignments/{id}/responses': { url: `/form-assignments/${ids.assignment}/responses`, body: { responses: { 'question-1': ['Learning', 'Mentoring'], 'question-2': ['Remote-friendly'] } } },
  'POST /form-assignments/{id}/submission': { url: `/form-assignments/${ids.assignment}/submission` },
}
for (const k of Object.keys(E)) if (!ops.has(k)) { console.error('Unknown endpoint ' + k); process.exit(1) }

// ------------------------------------------------------------------ agents and their entry routes
// route rows: [from screen, trigger, route, query params]
const AGENTS = [
  {
    id: 'core', title: 'Every agent (conversation, actions, plans)', agent: 'all',
    about: 'Whatever agent is chosen, a chat is a conversation, each message is a message exchange, and anything the agent wants to *do* becomes an action the person approves.',
    routes: [],
    endpoints: ['GET /agents', 'POST /conversations', 'GET /conversations', 'DELETE /conversations/{id}', 'GET /conversations/{id}/messages', 'POST /conversations/{id}/messages', 'POST /agent-actions', 'GET /agent-actions', 'GET /agent-actions/{id}', 'POST /agent-actions/{id}/approval', 'POST /agent-plans', 'GET /agent-plans/{id}'],
  },
  {
    id: 'nova', title: 'Nova / Auto: opened from any screen', agent: 'auto',
    about: 'No agent in the URL: Auto picks the agent from the prompt. Opened in place with `openNova(prompt)` or by navigating to `/copilot` with a stored prompt.',
    routes: [
      ['Any screen', 'Floating Nova companion', '`openNova()` (route unchanged)', '—'],
      ['Home `/home`', 'Copilot hero prompt box and 4 suggestion chips', '`openNova(prompt)`', 'prompt'],
      ['Home `/home`', 'Quick AI chips: Discover a mentor, Find a relevant Guild activity, Check pending organisational forms', '`openNova(prompt)`', 'prompt'],
      ['Discover `/discover`', 'Button "Help me find a Guild"', '`/copilot?prompt=Help me find a Guild`', 'prompt'],
      ['Discover `/discover`', 'Button "Help me find a Guild based on my interests"', '`/copilot` + sessionStorage `growsphere-copilot-prompt`', 'prompt (stored)'],
      ['Game Rooms `/games`', 'Button "Find a recreational activity for my remote team"', '`/copilot` + sessionStorage `growsphere-copilot-prompt`', 'prompt (stored)'],
      ['Guild Events, one event', 'Ask Copilot about this event', '`/copilot?context=<activityId>`', 'context'],
    ],
    endpoints: [],
  },
  {
    id: 'guild', title: 'Guild Agent', agent: 'guild',
    about: 'Answers about one Guild, its learning and its opportunities.',
    routes: [
      ['Guild header, every guild tab', 'Ask Nova about this Guild', '`/copilot?agent=guild&context=<ctx>&guildId=<guildId>`', 'agent, context, guildId'],
      ['Guild Overview', 'Ask Nova card', '`/copilot?agent=guild&context=<guild> Guild&guildId=<guildId>`', 'agent, context, guildId'],
      ['Guild Learning', 'Learning guidance', '`/copilot?agent=guild&context=<guild> learning`', 'agent, context'],
      ['Guild Learning, one lesson', 'Ask about this lesson', '`/copilot?agent=guild&context=<lesson>&courseId=<id>&lessonId=<id>`', 'agent, context, courseId, lessonId'],
      ['Guild Opportunities', 'Find opportunities', '`/copilot?agent=guild&context=<guild> opportunities`', 'agent, context'],
    ],
    endpoints: [],
  },
  {
    id: 'connection', title: 'Connection Agent', agent: 'connection',
    about: 'Finds a colleague to talk to and sets up an introduction. Needs matching consent on both profiles.',
    routes: [
      ['Join for Tea `/tea`', 'Per topic: "Find someone to discuss: <topic>"', '`/copilot` + sessionStorage `growsphere-copilot-prompt`', 'prompt (stored)'],
      ['Guild Members', 'Find a connection in this Guild', '`/copilot?agent=connection&context=<guild> Guild`', 'agent, context'],
      ['Guild Members', 'Per member: introduce me', '`/copilot?agent=connection&context=<employeeId>`', 'agent, context'],
      ['Guild Projects, one project', 'Find collaborators', '`/copilot?agent=connection&context=<projectId>`', 'agent, context'],
      ['Notification "Introduction request created"', 'Click the notification', '`/copilot?agent=connection`', 'agent'],
    ],
    endpoints: [],
  },
  {
    id: 'support', title: 'Support Agent', agent: 'support',
    about: 'Answers from the knowledge base and from the Guild Q&A.',
    routes: [
      ['Guild Q&A', 'Ask knowledge base (two buttons)', '`/copilot?agent=support&context=<guild> Knowledge Q&A`', 'agent, context'],
      ['Guild Q&A, one question', 'Get help with this question', '`/copilot?agent=support&context=<questionId>`', 'agent, context'],
    ],
    endpoints: [],
  },
  {
    id: 'recognition', title: 'Recognition Agent', agent: 'recognition',
    about: 'Helps write and send recognition within the monthly appreciation allowance.',
    routes: [
      ['Guild Rewards and Recognition', 'Give recognition', '`/copilot?agent=recognition&context=<guildId>`', 'agent, context'],
    ],
    endpoints: [],
  },
  {
    id: 'forms', title: 'Forms Agent', agent: 'forms',
    about: 'Fills assigned forms and submits them (mock adapter: nothing leaves the system).',
    routes: [
      ['Notification "Sample form submitted"', 'Click the notification', '`/copilot?agent=forms`', 'agent'],
      ['Home `/home`', 'Quick AI chip "Check pending organisational forms"', '`openNova(prompt)`', 'prompt'],
    ],
    endpoints: [],
  },
]

// each endpoint is written in full once (first agent that lists it); other agents link to it
const firstOwner = new Map()
for (const a of AGENTS) for (const k of a.endpoints) if (!firstOwner.has(k)) firstOwner.set(k, a.id)
const usedBy = new Map()
for (const a of AGENTS) for (const k of a.endpoints) usedBy.set(k, [...(usedBy.get(k) ?? []), a])


// ------------------------------------------------------------------ backend rules (from src/server/services/copilot.ts)
const RULES = {
  'GET /agents': ['Returns every agent, including ones with enabled = false. No paging.'],
  'POST /conversations': ['owner = caller (employee_id is never sent).', '`agent_id` must exist (404) and be enabled (409 "This agent is turned off").', '`context`, when sent, must be a JSON object (400). It carries what the screen passed on the route, for example { guild_id, source }.', 'Created with deleted_at = null, created_at = updated_at = now.'],
  'GET /conversations': ['Only the caller\'s conversations that are not deleted, newest updated_at first.', 'Filter: agent_id. Paged.'],
  'DELETE /conversations/{id}': ['Soft delete: sets deleted_at. The row stays.', '403 if it belongs to someone else or is already deleted. 404 if the id is unknown.'],
  'GET /conversations/{id}/messages': ['Oldest first. Paged.', '403 if the conversation is not the caller\'s or is deleted.'],
  'POST /conversations/{id}/messages': ['`body` is required and must be non-empty text (400).', 'Stores the USER message (agent_id = null), then the ASSISTANT reply (agent_id = the conversation\'s agent), then sets conversation.updated_at = now. Both rows come back in one response.', 'Prototype reply is scripted: it searches knowledge_sections for the message; on a hit the reply body is that section and structured_content = { sources: [{ document_id, section_id }] }. No hit: a generic "<Agent> here. I can help with …" text and structured_content = {}.', 'A real agent would put cards and proposed actions in structured_content (see the column notes). The prototype never does.', 'role values: USER, ASSISTANT, TOOL.'],
  'POST /agent-actions': ['Idempotent per (employee, idempotency_key). Same key again returns the existing action with 200 and creates nothing. A new one returns 201.', '`agent_id` must exist (404). `conversation_id` must be the caller\'s conversation (403). `plan_id`, when sent, must be the caller\'s plan (400). `parameters` must be an object (400). `depends_on` must be a list of the caller\'s own action ids (403 / 404).', '`execution_mode` defaults to LOCAL. Values: LOCAL (really runs), MOCK_ADAPTER (runs, result is mocked), PREVIEW (never runs).', 'approval_required = NOT action_type starts with "RECOMMEND". Needs approval: status AWAITING_APPROVAL, message "Waiting for your approval". Recommendation: status RECOMMENDED, nothing more happens.', 'Writes the first row in agent_action_transitions (from_status null).'],
  'GET /agent-actions': ['Only the caller\'s actions, newest first. Filters: status, conversation_id. Paged.'],
  'GET /agent-actions/{id}': ['403 if not the caller\'s. Adds depends_on (ids) and transitions (status history, oldest first).'],
  'POST /agent-actions/{id}/approval': ['The action must be AWAITING_APPROVAL, otherwise 409.', '`decision` is APPROVED, DECLINED or CANCELLED. `reviewed_parameters` is required and must be an object (400). It is stored in agent_action_approvals and **is what gets executed**, not the original parameters.', 'DECLINED / CANCELLED: status becomes that value, message "You declined this action". Nothing runs.', 'APPROVED, dependencies: if any dependency is DECLINED, CANCELLED, FAILED or DEPENDENCY_SKIPPED the action becomes DEPENDENCY_SKIPPED and the call returns 200 (not an error). If a dependency is not yet COMPLETED the call is 409 "Finish the steps this action depends on first".', 'APPROVED, execution_mode PREVIEW: status stops at APPROVED, message "Preview only: nothing was run". It can never reach COMPLETED.', 'APPROVED, other modes: APPROVED → EXECUTING → COMPLETED (result, completed_at, message "Done") or FAILED (message = the error). The call returns 200 in both cases: read status.', 'On COMPLETED an engagement_events row is written (type AGENT_ACTION_COMPLETED, module Copilot, dedupe key agent-action-<id>). For non-LOCAL modes it is tagged provenance MOCK_EXTERNAL_TRANSACTION.', 'Every status change writes a row in agent_action_transitions.'],
  'POST /agent-plans': ['`goal` is required (400). `conversation_id`, when sent, must be the caller\'s (403).', 'Response has actions = [] because actions join a plan later by sending plan_id to POST /agent-actions.'],
  'GET /agent-plans/{id}': ['403 if not the caller\'s. actions are the plan\'s actions, oldest first.'],
}
const NOTES = {
  'Agent.enabled': 'false = cannot start a conversation (409)',
  'Agent.suggested_prompts': 'chips shown in the Copilot UI',
  'Agent.tone': 'UI colour token (violet, green, indigo, blue, orange, pink, gold)',
  'Conversation.context': 'JSON object, free shape. UI sends { guild_id, source, … }',
  'Conversation.deleted_at': 'set by DELETE; hidden from lists',
  'ConversationMessage.agent_id': 'null on USER messages',
  'ConversationMessage.structured_content': 'cards and proposed actions; { sources: [...] } for knowledge replies; {} when none',
  'ConversationMessage.role': 'USER | ASSISTANT | TOOL',
  'AgentAction.action_type': 'free text. JOIN_GUILD and REGISTER_ACTIVITY really run; a RECOMMEND* prefix means no approval; anything else is mocked',
  'AgentAction.idempotency_key': 'unique per employee; repeats return the same action',
  'AgentAction.parameters': 'what the agent proposed. Executed values come from the approval, not from here',
  'AgentAction.approval_required': 'false only when action_type starts with RECOMMEND',
  'AgentAction.execution_mode': 'LOCAL | MOCK_ADAPTER | PREVIEW. PREVIEW can never reach COMPLETED',
  'AgentAction.result': 'null until COMPLETED. JOIN_GUILD: { guild_id, status }. REGISTER_ACTIVITY: { activity_id, status }. Others: { mock: true, note }',
  'AgentAction.completed_at': 'required when status is COMPLETED',
  'AgentAction.message': 'text for the UI card, for example "Waiting for your approval"',
  'AgentActionCreate.action_type': 'JOIN_GUILD | REGISTER_ACTIVITY run for real; a RECOMMEND* prefix skips approval; anything else is mocked',
  'AgentActionCreate.idempotency_key': 'client-generated, unique per employee. Same key = same action',
  'AgentActionCreate.execution_mode': 'default LOCAL',
  'AgentActionCreate.depends_on': 'ids of the caller\'s own actions',
  'AgentActionCreate.parameters': 'JOIN_GUILD needs guild_id, REGISTER_ACTIVITY needs activity_id',
  'AgentActionApprovalCreate.reviewed_parameters': 'exactly what the person saw and confirmed. Executed as-is',
  'AgentActionDetail.depends_on': 'ids of actions that must be COMPLETED first',
  'AgentActionDetail.transitions': 'status history, oldest first',
  'AgentPlanDetail.actions': 'actions with this plan_id',
}
function typeOf(v) {
  if (!v) return ''
  if (v.$ref) return v.$ref.split('/').pop()
  if (v.allOf) return typeOf(v.allOf[0]) + (v.nullable ? ' or null' : '')
  const n = v.nullable ? ' or null' : ''
  if (v.enum) return v.enum.map((e) => '`' + e + '`').join(' / ') + n
  if (v.type === 'array') return typeOf(v.items) + '[]'
  if (v.type === 'string' && v.format) return 'string (' + v.format + ')' + n
  if (v.type === 'object' && !v.properties) return 'object (free shape)' + n
  return (v.type ?? 'object') + n
}
function fieldTables(schema, title) {
  const out = []
  const seen = new Set()
  const walk = (sch, name) => {
    const s0 = deref(sch)
    if (!s0) return
    // unwrap { data: X } and { data: X[] }
    if (s0.properties?.data && !name) {
      const d = s0.properties.data
      const inner = d.type === 'array' ? d.items : d
      return walk(inner, inner.$ref ? inner.$ref.split('/').pop() : null)
    }
    if (name && seen.has(name)) return
    if (name) seen.add(name)
    const req = new Set(s0.required ?? [])
    const rows = Object.entries(s0.properties ?? {}).map(([k, v]) => '| `' + k + '` | ' + (k === 'depends_on' ? 'string[] (action ids)' : typeOf(v)) + ' | ' + (req.has(k) ? 'yes' : 'no') + ' | ' + (NOTES[(name ?? '') + '.' + k] ?? NOTES[(name ?? '').replace(/Detail$/, '') + '.' + k] ?? '') + ' |')
    if (rows.length) out.push('**' + (name ?? title) + '**\n\n| Field | Type | Required | Notes |\n|---|---|---|---|\n' + rows.join('\n'))
    for (const v of Object.values(s0.properties ?? {})) {
      const t = v.type === 'array' ? v.items : v
      const inner = t?.allOf ? t.allOf[0] : t
      if (inner?.$ref) walk(inner, inner.$ref.split('/').pop())
    }
  }
  walk(schema, null)
  return out
}

// ------------------------------------------------------------------ render
let md = ''
const w = (s = '') => { md += s + '\n' }

function paramTable(op, sample) {
  const ps = (op.parameters ?? []).filter((x) => !['limit', 'offset'].includes(x.name))
  if (!ps.length) return ''
  const rows = ps.map((p) => {
    const t = p.schema?.enum ? p.schema.enum.map((e) => `\`${e}\``).join(' / ') : (p.schema?.type ?? 'string')
    return `| \`${p.name}\` | ${p.in} | ${t} |${p.required ? ' yes' : ' no'} |`
  })
  return '| Name | In | Type | Required |\n|---|---|---|---|\n' + rows.join('\n')
}

async function renderEndpoint(key, agent) {
  const { method, path: p, op } = ops.get(key)
  const s = E[key]
  w(`<a id="${anchor(key)}"></a>`)
  w(`#### \`${key}\``)
  w()
  w(`${op.summary}.` + (op.description ? ` ${op.description}` : ''))
  const others = (usedBy.get(key) ?? []).filter((a) => a.id !== agent.id)
  w()
  w('**Also used by:** ' + (agent.id === 'core' ? 'all agents' : others.length ? others.map((a) => `[${a.title}](#agent-${a.id})`).join(', ') : 'only this agent'))
  w()
  if (RULES[key]) { w('**Rules**'); w(); for (const r of RULES[key]) w('- ' + r); w() }
  w('**Request**')
  w()
  w('```http\n' + `${method} ${BASE}${s.url}` + (s.body ? '\nContent-Type: application/json' : '') + '\n```')
  w()
  const pt = paramTable(op, s)
  if (pt) { w(pt); w() }
  const bodySchema = op.requestBody?.content?.['application/json']?.schema
  if (s.body) {
    const req = new Set(deref(bodySchema)?.required ?? [])
    w('Body (`*` in the list below = required):')
    w()
    w(json(s.body))
    w()
    w('Required: ' + ([...req].map((x) => `\`${x}\``).join(', ') || 'none'))
    w()
    for (const t of fieldTables(bodySchema, 'Request body')) { w(t); w() }
  }
  w('**Response**')
  w()
  const okCode = Object.keys(op.responses).find((c) => c.startsWith('2'))
  let real = null
  if (method === 'GET' && live) real = await get(s.url)
  const schema = op.responses[okCode]?.content?.['application/json']?.schema
  const body = real ? trim(real) : (schema ? example(schema) : null)
  w(`\`${okCode}\` ${op.summary.length ? '' : ''}${real ? 'real seeded data, first item only' : method === 'GET' ? 'shape example' : 'shape example (write, not executed)'}`)
  w()
  if (body) w(json(body))
  else w('Empty body.')
  w()
  if (schema) for (const t of fieldTables(schema, 'Response data')) { w(t); w() }
  const errs = Object.keys(op.responses).filter((c) => !c.startsWith('2'))
  if (errs.length) { w('Errors: ' + errs.map((c) => `\`${c}\` ${op.responses[c].description}`).join(', ')); w() }
}

w('# GrowSphere: agent routes, requests and responses')
w()
w('Where a screen connects to an agent, and the request and response of the agent endpoints.')
w()
w(`Generated by \`scripts/gen-agent-routes.mjs\` on ${new Date().toISOString().slice(0, 10)}${live ? ' against the running app' : ' (app was not running: all responses are shape examples)'}. Do not edit by hand.`)
w()
w('## How to read this')
w()
w('- **Route** is the URL the screen navigates to. `/copilot` is handled in `App.tsx` (Home layout + Nova panel), so every agent runs through the Nova panel.')
w('- Query params on `/copilot`: `agent` (agent id), `context` (free text or an entity id), `prompt`, and `guildId`, `courseId`, `lessonId`.')
w('- Base URL `' + BASE + '`. Success: `{ "data": … }`; lists add `"meta": { "total", "limit", "offset" }` and take `limit` / `offset`. Errors: `{ "error": { "code", "message" } }`.')
w('- Act as another person with header `x-employee-id` (`emp-samir-gupta` admin, `emp-priya-sharma` AI captain). Default is Alex Morgan.')
w('- **Responses:** GET responses are real seeded data (first item of a list). Write responses are shape examples with placeholder values.')
w('- Only the agent API is documented here (agents, conversations, messages, actions, plans, knowledge search). Business endpoints an agent acts on (guilds, courses, introductions, recognitions, forms) are in `docs/openapi.json`.')
w('- The pages still use mock data. This is the target contract.')
w()
w('## Quick map')
w()
w('| Agent | Opened from | Route | Endpoints |')
w('|---|---|---|---|')
for (const a of AGENTS) {
  if (a.id === 'core') { w(`| [${a.title}](#agent-${a.id}) | all agents | — | ${a.endpoints.map((k) => `[\`${k}\`](#${anchor(k)})`).join('<br>')} |`); continue }
  const from = a.routes.map((r) => r[0]).filter((x, i, arr) => arr.indexOf(x) === i).join('<br>')
  const routes = a.routes.map((r) => r[2]).join('<br>')
  w(`| [${a.title}](#agent-${a.id}) | ${from} | ${routes} | ${a.endpoints.length ? a.endpoints.map((k) => `[\`${k}\`](#${anchor(k)})`).join('<br>') : 'core endpoints only'} |`)
}
w()

// ------------------------------------------------------------------ backend sections
const UI_AGENTS = [
  ['auto', 'Auto', 'sparkles', 'violet', 'Intelligently routes your request to the right GrowSphere capability.', 'Help me get started at DGS; What’s happening this week?'],
  ['buddy', 'Buddy Agent', 'heart', 'green', 'Get connected and build a meaningful onboarding journey.', 'Create my onboarding journey; Help me meet new colleagues; Find communities for me'],
  ['guild', 'Guild Agent', 'layers', 'indigo', 'Discover Guilds, learning, mentors and ways to contribute.', 'Recommend Guilds; Find learning cohorts; Show upcoming Guild challenges'],
  ['support', 'Support Agent', 'message', 'blue', 'Find answers from authorised organisational knowledge.', 'How do I access learning resources?; Where can I find policies?; Help me understand DGS processes'],
  ['forms', 'Forms Agent', 'book', 'orange', 'Discover pending forms and complete sample flows conversationally.', 'Show my pending forms; Help with the annual survey; Review my saved form'],
  ['connection', 'Connection Agent', 'users', 'green', 'Find colleagues, mentors and potential collaborators.', 'Find people interested in AI; Connect me outside my team; Find a virtual tea partner'],
  ['activity', 'Activity Agent', 'calendar', 'pink', 'Discover Guild activities, events and social experiences.', 'What is happening this week?; Find an online meetup; Help me register for an event'],
  ['recognition', 'Recognition Agent', 'award', 'gold', 'Appreciate colleagues and recognise meaningful contributions.', 'Appreciate someone who helped me; Write a recognition message; Show recent appreciation'],
]
w('## 1. The agents')
w()
w('Eight agents. The UI (`src/growsphere/level2Data.ts`) is the source of truth for the values below; they are what `GET /agents` should return.')
w()
w('| id | name | icon | tone | purpose | suggested prompts |')
w('|---|---|---|---|---|---|')
for (const a of UI_AGENTS) w(`| \`${a[0]}\` | ${a[1]} | ${a[2]} | ${a[3]} | ${a[4]} | ${a[5]} |`)
w()
const seedAgents = (await get('/agents'))?.data
if (seedAgents) {
  const diff = seedAgents.filter((x) => { const u = UI_AGENTS.find((y) => y[0] === x.id); return !u || u[3] !== x.tone || u[4] !== x.purpose })
  if (diff.length) w('> **Seed differs from the UI.** The running API returns tone `' + seedAgents[0].tone + '`, a different `purpose` and generic prompts such as "' + seedAgents[0].suggested_prompts[0] + '" for ' + diff.length + ' of ' + seedAgents.length + ' agents. Align `data/tables.json` / the seed with the table above before the pages switch to `GET /agents`.')
  w()
}
w('Agent behaviour today: the reply is scripted (knowledge-base lookup or a generic line). Nothing yet routes a prompt from `auto` to another agent, and the agents do not create actions on their own. The BE needs to decide who does that (LLM service, rules) before the screens can rely on it.')
w()
w('## 2. How a screen reaches an agent')
w()
w('The route is a UI URL, not an API call. When `/copilot?…` opens, the client should do this:')
w()
w('1. `agent` query param (default `auto`) → `agent_id`.')
w('2. `POST /conversations` with `agent_id`, a `title`, and every other query param (`context`, `guildId`, `courseId`, `lessonId`, `prompt` source) packed into the `context` object, for example `{ "guild_id": "guild-ai-generative-ai", "source": "Guild header", "text": "AI & Generative AI Guild" }`.')
w('3. If `prompt` (query or sessionStorage `growsphere-copilot-prompt`) exists: `POST /conversations/{id}/messages` with it as `body`.')
w('4. Render the reply. If the agent proposes an action: `POST /agent-actions`, show the card, then `POST /agent-actions/{id}/approval` on Approve / Decline.')
w()
w('`context` has no fixed shape (free JSON object); agree the keys with the UI. Keys used by the routes in this file: `guild_id`, `course_id`, `lesson_id`, `activity_id`, `project_id`, `question_id`, `employee_id`, `text`.')
w()
w('## 3. Action lifecycle')
w()
w('```text')
w('POST /agent-actions')
w('  action_type starts with RECOMMEND ─► RECOMMENDED                      (final, no approval)')
w('  otherwise ─────────────────────────► AWAITING_APPROVAL')
w('')
w('POST /agent-actions/{id}/approval   (only while AWAITING_APPROVAL, otherwise 409)')
w('  DECLINED ────────────────────────────► DECLINED                        (final)')
w('  CANCELLED ───────────────────────────► CANCELLED                       (final)')
w('  APPROVED, a dependency failed ───────► DEPENDENCY_SKIPPED              (final, still HTTP 200)')
w('  APPROVED, a dependency not done ─────► HTTP 409, status unchanged')
w('  APPROVED, execution_mode = PREVIEW ──► APPROVED                        (final, nothing ran)')
w('  APPROVED, LOCAL or MOCK_ADAPTER ─────► APPROVED ─► EXECUTING ─► COMPLETED | FAILED')
w('```')
w()
w('`PROPOSED` exists in the status list but nothing sets it yet. Every change adds a row to `agent_action_transitions` (from_status, to_status, detail, created_at).')
w()
w('| action_type | Needs approval | What approval does | result |')
w('|---|---|---|---|')
w('| `JOIN_GUILD` | yes | joins the guild in `reviewed_parameters.guild_id` (real) | `{ guild_id, status }` |')
w('| `REGISTER_ACTIVITY` | yes | registers for `reviewed_parameters.activity_id` (real) | `{ activity_id, status }` |')
w('| `RECOMMEND_*` | no | nothing (status RECOMMENDED) | null |')
w('| any other value | yes | nothing real is sent | `{ "mock": true, "note": "Nothing was sent to a real system" }` |')
w()
w('> **To agree with the UI:** the pages create actions typed `EVENT_REGISTRATION` and `AI_GUILD_ONBOARDING` (Agent journeys, Copilot page). With the current service both would be mocked, because only `JOIN_GUILD` and `REGISTER_ACTIVITY` execute. Either rename them in the UI or add them to the service.')
w()
w('## 4. Tables and ownership')
w()
w('| Table | Written by |')
w('|---|---|')
w('| `agents` | seed (read only through the API) |')
w('| `conversations` | POST /conversations, DELETE (soft), POST messages (updated_at) |')
w('| `conversation_messages` | POST /conversations/{id}/messages |')
w('| `agent_plans` | POST /agent-plans |')
w('| `agent_actions` | POST /agent-actions, approval |')
w('| `agent_action_dependencies` | POST /agent-actions (depends_on) |')
w('| `agent_action_transitions` | POST /agent-actions, approval |')
w('| `agent_action_approvals` | approval |')
w('| `engagement_events` | approval, when an action reaches COMPLETED |')
w()
w('Column definitions are in the field tables under each endpoint and in `GrowSphere_PostgreSQL_Schema.sql`.')
w()
w('**Security rule for every endpoint:** conversations, messages, actions and plans belong to the caller (`x-employee-id`, default Alex Morgan). Reading or changing another person\'s record is 403. There is no admin override.')
w()
w('**Errors** are `{ "error": { "code", "message", … } }`: 400 VALIDATION_FAILED, 403 FORBIDDEN, 404 NOT_FOUND, 409 CONFLICT.')
w()
w('## 5. Endpoints')
w()
for (const a of AGENTS) {
  w(`<a id="agent-${a.id}"></a>`)
  w(`## ${a.title}`)
  w()
  w(a.about)
  w()
  if (a.routes.length) {
    w(`Agent id: \`${a.agent}\``)
    w()
    w('| From screen | Trigger | Route | Query params |')
    w('|---|---|---|---|')
    for (const r of a.routes) w(`| ${r[0]} | ${r[1]} | ${r[2]} | ${r[3]} |`)
    w()
  }
  if (a.endpoints.length) w('Endpoints: ' + a.endpoints.map((k) => (firstOwner.get(k) === a.id ? `[\`${k}\`](#${anchor(k)})` : `[\`${k}\`](#${anchor(k)}) (described under ${AGENTS.find((x) => x.id === firstOwner.get(k)).title})`)).join(', '))
  w()
  for (const k of a.endpoints) if (firstOwner.get(k) === a.id) await renderEndpoint(k, a)
}

fs.writeFileSync(path.join(root, 'docs/AGENT-ROUTES.md'), md)
console.log(`live: ${live}, agents: ${AGENTS.length}, endpoints: ${firstOwner.size}, lines: ${md.split('\n').length}`)
