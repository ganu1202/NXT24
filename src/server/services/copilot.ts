import type { Db, Row } from '../db/engine'
import { ApiError, badRequest, conflict, forbidden } from '../http'
import { joinGuild } from './guilds'
import { register } from './activities'
import { recordEvent } from './xp'
import { contains, must, newId, newest, nowIso, oldest, oneOfValue, optText, text } from './util'
import { askAgent } from './agentcore'

// ------------------------------------------------------------ agents and conversations
export const listAgents = (db: Db): Row[] => db.rows('agents')

function ownConversation(db: Db, me: string, id: string): Row {
  const c = must(db, 'conversations', id, 'Conversation')
  if (c.employee_id !== me || c.deleted_at) throw forbidden('This conversation is not yours')
  return c
}

export function listConversations(db: Db, me: string, q: URLSearchParams): Row[] {
  const agent = q.get('agent_id')
  return newest(db.find('conversations', (c) => c.employee_id === me && !c.deleted_at && (!agent || c.agent_id === agent)), 'updated_at')
}

export function createConversation(db: Db, me: string, body: Record<string, unknown>): Row {
  const agent = must(db, 'agents', text(body, 'agent_id'), 'Agent')
  if (!agent.enabled) throw conflict('This agent is turned off')
  const context = body.context
  if (context !== undefined && (typeof context !== 'object' || context === null || Array.isArray(context))) throw badRequest('context must be an object')
  const now = nowIso()
  return db.insert('conversations', { id: `conv-${newId()}`, employee_id: me, agent_id: agent.id, title: optText(body, 'title'), context: context ?? {}, created_at: now, updated_at: now, deleted_at: null })
}

export function deleteConversation(db: Db, me: string, id: string): void {
  db.update('conversations', ownConversation(db, me, id), { deleted_at: nowIso() })
}

export function listMessages(db: Db, me: string, id: string): Row[] {
  ownConversation(db, me, id)
  return oldest(db.find('conversation_messages', (m) => m.conversation_id === id))
}

// ------------------------------------------------------------ knowledge
const words = (s: string) => s.toLowerCase().split(/[^a-z0-9]+/).filter((w) => w.length > 2)

export function searchKnowledge(db: Db, q: string | null, limit: number): Row[] {
  if (!q || !q.trim()) throw badRequest('q is required')
  const terms = new Set(words(q))
  return db
    .rows('knowledge_sections')
    .map((s) => ({ s, hits: words(`${String(s.heading ?? '')} ${String(s.content)}`).filter((w) => terms.has(w)).length }))
    .filter((x) => x.hits > 0)
    .sort((a, b) => b.hits - a.hits)
    .slice(0, limit)
    .map(({ s }) => {
      const doc = db.get('knowledge_documents', s.document_id as string)!
      const text = String(s.content)
      const first = [...terms].map((t) => text.toLowerCase().indexOf(t)).filter((i) => i >= 0).sort((a, b) => a - b)[0] ?? 0
      const from = Math.max(0, first - 40)
      return { document_id: doc.id, document_title: doc.title, section_id: s.id, heading: s.heading ?? null, snippet: `${from > 0 ? '…' : ''}${text.slice(from, from + 160)}${from + 160 < text.length ? '…' : ''}` }
    })
}
export const listDocuments = (db: Db, q: URLSearchParams): Row[] => db.find('knowledge_documents', (d) => !q.get('category') || d.category === q.get('category'))
export function documentDetail(db: Db, id: string): Row {
  const d = must(db, 'knowledge_documents', id, 'Document')
  return { ...d, sections: oldest(db.find('knowledge_sections', (s) => s.document_id === id), 'position') }
}

/**
 * The real reply: ask the GrowSphereBuddy AgentCore runtime, routed by this
 * conversation's agent_id (AGENT-ROUTES.md step 1 already picked it from the
 * page's `agent` query param when the conversation was created). Falls back
 * to the old scripted knowledge-base lookup if the runtime is unreachable
 * (e.g. `agentcore dev` is not running), so local UI work never hard-fails.
 */
export async function postMessage(db: Db, me: string, id: string, body: Record<string, unknown>): Promise<Row> {
  const conversation = ownConversation(db, me, id)
  const message = text(body, 'body')
  const user = db.insert('conversation_messages', { id: `msg-${newId()}`, conversation_id: id, agent_id: null, role: 'USER', body: message, structured_content: {}, created_at: nowIso() })
  const agent = db.get('agents', conversation.agent_id as string)!

  let replyBody: string
  let structured: Record<string, unknown> = {}
  try {
    const result = await askAgent(me, agent.id as string, message)
    replyBody = result.reply
    structured = result.proposed?.length ? { proposed_actions: result.proposed } : {}
  } catch {
    const hit = searchKnowledge(db, message, 1)[0]
    replyBody = hit
      ? String(db.get('knowledge_sections', hit.section_id as string)!.content)
      : `${String(agent.name)} here. I can help with ${String(agent.purpose ?? 'your questions').toLowerCase()}. Try asking about guilds, XP or events.`
    structured = hit ? { sources: [{ document_id: hit.document_id, section_id: hit.section_id }] } : {}
  }

  const reply = db.insert('conversation_messages', {
    id: `msg-${newId()}`,
    conversation_id: id,
    agent_id: agent.id,
    role: 'ASSISTANT',
    body: replyBody,
    structured_content: structured,
    created_at: nowIso(),
  })
  db.update('conversations', conversation, { updated_at: nowIso() })
  return { user_message: user, reply }
}

// ------------------------------------------------------------ plans and actions
const MODES = ['LOCAL', 'MOCK_ADAPTER', 'PREVIEW'] as const

function transition(db: Db, action: Row, to: string, detail: string | null = null, patch: Row = {}): void {
  const next = db.rows('agent_action_transitions').reduce((m, t) => Math.max(m, t.id as number), 0) + 1
  db.insert('agent_action_transitions', { id: next, action_id: action.id, from_status: action.status ?? null, to_status: to, detail, created_at: nowIso() })
  db.update('agent_actions', action, { status: to, ...patch })
}

function actionDetail(db: Db, a: Row): Row {
  return {
    ...a,
    depends_on: db.find('agent_action_dependencies', (d) => d.action_id === a.id).map((d) => d.depends_on_id as string),
    transitions: oldest(db.find('agent_action_transitions', (t) => t.action_id === a.id), 'id'),
  }
}

function ownAction(db: Db, me: string, id: string): Row {
  const a = must(db, 'agent_actions', id, 'Action')
  if (a.employee_id !== me) throw forbidden('This action is not yours')
  return a
}

export function listActions(db: Db, me: string, q: URLSearchParams): Row[] {
  const status = q.get('status')
  const conversation = q.get('conversation_id')
  return newest(db.find('agent_actions', (a) => a.employee_id === me && (!status || a.status === status) && (!conversation || a.conversation_id === conversation)))
}

export const getAction = (db: Db, me: string, id: string): Row => actionDetail(db, ownAction(db, me, id))

/** Repeating the same idempotency_key returns the action that already exists. */
export function createAction(db: Db, me: string, body: Record<string, unknown>): { value: Row; created: boolean } {
  const key = text(body, 'idempotency_key')
  const existing = db.findOne('agent_actions', (a) => a.employee_id === me && a.idempotency_key === key)
  if (existing) return { value: actionDetail(db, existing), created: false }
  const agent = must(db, 'agents', text(body, 'agent_id'), 'Agent')
  const type = text(body, 'action_type')
  const conversationId = optText(body, 'conversation_id')
  if (conversationId) ownConversation(db, me, conversationId)
  const planId = optText(body, 'plan_id')
  if (planId && db.get('agent_plans', planId)?.employee_id !== me) throw badRequest('plan_id is not one of your plans')
  const params = body.parameters ?? {}
  if (typeof params !== 'object' || params === null || Array.isArray(params)) throw badRequest('parameters must be an object')
  const mode = body.execution_mode === undefined ? 'LOCAL' : oneOfValue(body.execution_mode, 'execution_mode', MODES)
  const depends = body.depends_on === undefined ? [] : body.depends_on
  if (!Array.isArray(depends) || depends.some((d) => typeof d !== 'string')) throw badRequest('depends_on must be a list of action ids')
  for (const d of depends as string[]) ownAction(db, me, d)
  const needsApproval = !type.startsWith('RECOMMEND')
  const action = db.insert('agent_actions', {
    id: `action-${newId()}`,
    employee_id: me,
    agent_id: agent.id,
    conversation_id: conversationId,
    plan_id: planId,
    guild_id: optText(body, 'guild_id'),
    action_type: type,
    source: optText(body, 'source'),
    target_entity_type: optText(body, 'target_entity_type'),
    target_entity_id: optText(body, 'target_entity_id'),
    parameters: params,
    approval_required: needsApproval,
    execution_mode: mode,
    status: needsApproval ? 'AWAITING_APPROVAL' : 'RECOMMENDED',
    idempotency_key: key,
    result: null,
    message: needsApproval ? 'Waiting for your approval' : null,
    created_at: nowIso(),
    completed_at: null,
  })
  for (const d of depends as string[]) db.insert('agent_action_dependencies', { action_id: action.id, depends_on_id: d })
  db.insert('agent_action_transitions', { id: db.rows('agent_action_transitions').reduce((m, t) => Math.max(m, t.id as number), 0) + 1, action_id: action.id, from_status: null, to_status: action.status, detail: null, created_at: nowIso() })
  return { value: actionDetail(db, action), created: true }
}

/** What an approved action does. Only joining a guild and registering are real (local); the rest is mocked. */
function execute(db: Db, me: string, a: Row, params: Record<string, unknown>): Record<string, unknown> {
  if (a.action_type === 'JOIN_GUILD') {
    const m = joinGuild(db, me, text(params, 'guild_id'))
    return { guild_id: m.guild_id, status: m.status }
  }
  if (a.action_type === 'REGISTER_ACTIVITY') {
    const r = register(db, me, text(params, 'activity_id'))
    return { activity_id: r.activity_id, status: r.status }
  }
  return { mock: true, note: 'Nothing was sent to a real system' }
}

export function decideAction(db: Db, me: string, id: string, body: Record<string, unknown>): Row {
  const a = ownAction(db, me, id)
  const decision = oneOfValue(body.decision, 'decision', ['APPROVED', 'DECLINED', 'CANCELLED'] as const)
  const reviewed = body.reviewed_parameters
  if (typeof reviewed !== 'object' || reviewed === null || Array.isArray(reviewed)) throw badRequest('reviewed_parameters must be an object')
  if (a.status !== 'AWAITING_APPROVAL') throw conflict(`This action is ${String(a.status)}, not waiting for approval`)

  if (decision === 'APPROVED') {
    const deps = db.find('agent_action_dependencies', (d) => d.action_id === id).map((d) => db.get('agent_actions', d.depends_on_id as string)!)
    if (deps.some((d) => ['DECLINED', 'CANCELLED', 'FAILED', 'DEPENDENCY_SKIPPED'].includes(d.status as string))) {
      transition(db, a, 'DEPENDENCY_SKIPPED', 'A step it depends on did not complete')
      db.update('agent_actions', a, { message: 'Skipped because an earlier step did not complete' })
      return actionDetail(db, a)
    }
    if (deps.some((d) => d.status !== 'COMPLETED')) throw conflict('Finish the steps this action depends on first')
  }

  db.insert('agent_action_approvals', { id: `approval-${newId()}`, action_id: id, employee_id: me, decision, reviewed_parameters: reviewed, decided_at: nowIso() })
  if (decision !== 'APPROVED') {
    transition(db, a, decision, `You ${decision.toLowerCase()} this action`)
    db.update('agent_actions', a, { message: `You ${decision.toLowerCase()} this action` })
    return actionDetail(db, a)
  }
  transition(db, a, 'APPROVED')
  if (a.execution_mode === 'PREVIEW') {
    db.update('agent_actions', a, { message: 'Preview only: nothing was run' })
    return actionDetail(db, a)
  }
  transition(db, a, 'EXECUTING')
  try {
    const result = execute(db, me, a, reviewed as Record<string, unknown>)
    transition(db, a, 'COMPLETED', null, { result, message: 'Done', completed_at: nowIso() })
    const event = recordEvent(db, { employeeId: me, type: 'AGENT_ACTION_COMPLETED', module: 'Copilot', entityType: 'agent_action', entityId: id, guildId: (a.guild_id as string | null) ?? null, outcome: 'Completed', dedupeKey: `agent-action-${id}` })
    db.update('engagement_events', event as unknown as Row, { agent_action_id: id, ...(a.execution_mode === 'LOCAL' ? {} : { execution_mode: a.execution_mode, provenance: 'MOCK_EXTERNAL_TRANSACTION' }) })
  } catch (error) {
    if (!(error instanceof ApiError)) throw error
    transition(db, a, 'FAILED', error.message)
    db.update('agent_actions', a, { message: error.message })
  }
  return actionDetail(db, a)
}

export function createPlan(db: Db, me: string, body: Record<string, unknown>): Row {
  const conversationId = optText(body, 'conversation_id')
  if (conversationId) ownConversation(db, me, conversationId)
  const plan = db.insert('agent_plans', { id: `plan-${newId()}`, conversation_id: conversationId, employee_id: me, goal: text(body, 'goal'), created_at: nowIso() })
  return { ...plan, actions: [] }
}

export function getPlan(db: Db, me: string, id: string): Row {
  const plan = must(db, 'agent_plans', id, 'Plan')
  if (plan.employee_id !== me) throw forbidden('This plan is not yours')
  return { ...plan, actions: oldest(db.find('agent_actions', (a) => a.plan_id === id)) }
}

export { contains }
