import type { Db, Row } from '../db/engine'
import { badRequest, conflict } from '../http'
import { isMember, must, newId, newest, nowIso, oneOfValue, optNumber, optText, optTime, requireMember, requireStaff, text } from './util'

// ------------------------------------------------------------ achievements and missions
export function listAchievements(db: Db, me: string, q: URLSearchParams): Row[] {
  const guild = q.get('guild_id')
  return db.find('achievement_definitions', (d) => !guild || d.guild_id === guild).map((d) => ({
    ...d,
    unlocked_at: (db.get('employee_achievements', me, d.id as string)?.unlocked_at as string | undefined) ?? null,
  }))
}

const missionItem = (db: Db, me: string, m: Row): Row => {
  const mine = db.get('employee_missions', me, m.id as string)
  return { ...m, my_status: (mine?.status as string | undefined) ?? null, my_completed_at: (mine?.completed_at as string | undefined) ?? null }
}
export function listMissions(db: Db, me: string, q: URLSearchParams): Row[] {
  const guild = q.get('guild_id')
  return db.find('missions', (m) => !guild || m.guild_id === guild).map((m) => missionItem(db, me, m))
}
export function joinMission(db: Db, me: string, id: string): Row {
  const m = must(db, 'missions', id, 'Mission')
  requireMember(db, m.guild_id as string, me)
  if (m.ends_at && (m.ends_at as string) < nowIso()) throw conflict('This mission has ended')
  if (db.get('employee_missions', me, id)) throw conflict('You are already on this mission')
  db.insert('employee_missions', { employee_id: me, mission_id: id, status: 'IN_PROGRESS', completed_at: null })
  return missionItem(db, me, m)
}
export const myMissions = (db: Db, me: string): Row[] => db.find('employee_missions', (e) => e.employee_id === me).map((e) => missionItem(db, me, db.get('missions', e.mission_id as string)!))

// ------------------------------------------------------------ rewards (preview: points only)
export function rewardBalances(db: Db, me: string): Row[] {
  return db.find('reward_wallets', (w) => w.employee_id === me).map((w) => ({
    employee_id: me,
    guild_id: w.guild_id,
    reward_points: db.find('reward_point_transactions', (t) => t.employee_id === me && t.guild_id === w.guild_id).reduce((s, t) => s + (t.amount as number), 0),
  }))
}
export function rewardTransactions(db: Db, me: string, q: URLSearchParams): Row[] {
  const guild = q.get('guild_id')
  return newest(db.find('reward_point_transactions', (t) => t.employee_id === me && (!guild || t.guild_id === guild)))
}
export const rewardCatalogue = (db: Db): Row[] => db.rows('reward_catalogue')
export function rewardBudgets(db: Db, me: string, guildId: string): Row[] {
  requireStaff(db, me)
  must(db, 'guilds', guildId, 'Guild')
  return db.find('guild_reward_budgets', (b) => b.guild_id === guildId)
}

// ------------------------------------------------------------ games (preview)
export const listGames = (db: Db): Row[] => db.rows('games')

function roomDetail(db: Db, me: string, r: Row): Row {
  const members = db.find('game_room_members', (m) => m.room_id === r.id)
  return {
    ...r,
    game: db.get('games', r.game_id as string)!,
    member_count: members.filter((m) => m.status === 'JOINED').length,
    my_membership: members.find((m) => m.employee_id === me) ?? null,
  }
}
export function listRooms(db: Db, me: string, q: URLSearchParams): Row[] {
  const guild = q.get('guild_id')
  const community = q.get('community_id')
  const game = q.get('game_id')
  return newest(db.find('game_rooms', (r) => (!guild || r.guild_id === guild) && (!community || r.community_id === community) && (!game || r.game_id === game)), 'starts_at').map((r) => roomDetail(db, me, r))
}
export function createRoom(db: Db, me: string, body: Record<string, unknown>): Row {
  must(db, 'games', text(body, 'game_id'), 'Game')
  const guildId = optText(body, 'guild_id')
  const communityId = optText(body, 'community_id')
  if (guildId && communityId) throw badRequest('A room belongs to a guild or a community, not both')
  if (guildId) {
    must(db, 'guilds', guildId, 'Guild')
    if (!isMember(db, guildId, me)) requireMember(db, guildId, me)
  }
  if (communityId) must(db, 'communities', communityId, 'Community')
  const room = db.insert('game_rooms', { id: `room-${newId()}`, game_id: body.game_id, guild_id: guildId, community_id: communityId, host_id: me, title: text(body, 'title'), starts_at: optTime(body, 'starts_at'), capacity: optNumber(body, 'capacity'), visibility: optText(body, 'visibility'), status: 'PREVIEW' })
  db.insert('game_room_members', { room_id: room.id, employee_id: me, status: 'JOINED' })
  return roomDetail(db, me, room)
}
export function setRoomMembership(db: Db, me: string, id: string, body: Record<string, unknown>): Row {
  const room = must(db, 'game_rooms', id, 'Game room')
  const status = oneOfValue(body.status, 'status', ['INTERESTED', 'JOINED', 'LEFT'] as const)
  const existing = db.get('game_room_members', id, me)
  if (status === 'JOINED' && existing?.status !== 'JOINED' && room.capacity !== null && room.capacity !== undefined) {
    if (db.find('game_room_members', (m) => m.room_id === id && m.status === 'JOINED').length >= (room.capacity as number)) throw conflict('This room is full')
  }
  if (existing) db.update('game_room_members', existing, { status })
  else db.insert('game_room_members', { room_id: id, employee_id: me, status })
  return roomDetail(db, me, room)
}

// ------------------------------------------------------------ insights (read models, staff only, never person-level)
export const MIN_GROUP = 5
const live = (db: Db) => db.find('engagement_events', (e) => e.provenance === 'LIVE_PROTOTYPE')

export function liveKpis(db: Db, me: string): Row {
  requireStaff(db, me)
  const events = live(db)
  const meaningful = events.filter((e) => e.meaningful === true)
  const of = (type: string) => meaningful.filter((e) => e.event_type === type)
  return {
    meaningful_employees: new Set(meaningful.map((e) => e.employee_id)).size,
    learning_modules_completed: of('LEARNING_MODULE_COMPLETED').length,
    courses_completed: of('COURSE_COMPLETED').length,
    employees_quizzes_passed: new Set(of('QUIZ_PASSED').map((e) => `${String(e.employee_id)}|${String(e.related_entity_id)}`)).size,
    verified_attendances: of('ACTIVITY_ATTENDED').length,
  }
}
export function recognitionMetrics(db: Db, me: string): Row {
  requireStaff(db, me)
  const rows = db.find('recognitions', (r) => r.is_seeded !== true)
  return { appreciation_count: rows.length, employees_giving: new Set(rows.map((r) => r.sender_id)).size, employees_recognised: new Set(rows.map((r) => r.recipient_id)).size }
}
export function agentExecution(db: Db, me: string): Row[] {
  requireStaff(db, me)
  const groups = new Map<string, Row[]>()
  for (const a of db.find('agent_actions', (x) => x.execution_mode !== 'PREVIEW')) {
    const k = `${String(a.agent_id)}|${String(a.execution_mode)}`
    groups.set(k, [...(groups.get(k) ?? []), a])
  }
  return [...groups.entries()].map(([k, rows]) => {
    const [agent_id, execution_mode] = k.split('|')
    const completed = rows.filter((r) => r.status === 'COMPLETED').length
    const attempted = rows.filter((r) => ['EXECUTING', 'COMPLETED', 'FAILED'].includes(r.status as string)).length
    return { agent_id, execution_mode, completed, attempted, completion_rate: attempted ? Math.round((10000 * completed) / attempted) / 100 : null }
  })
}
/** Groups smaller than 5 people come back suppressed so nobody can be singled out. */
export function participationByArrangement(db: Db, me: string): Row[] {
  requireStaff(db, me)
  const active = new Set(live(db).filter((e) => e.meaningful === true).map((e) => e.employee_id))
  const groups = new Map<string | null, Row[]>()
  for (const e of db.find('employees', (x) => x.is_active === true)) {
    const k = (e.work_arrangement as string | null | undefined) ?? null
    groups.set(k, [...(groups.get(k) ?? []), e])
  }
  return [...groups.entries()].map(([work_arrangement, people]) => {
    if (people.length < MIN_GROUP) return { work_arrangement, suppressed: true, eligible_employees: null, active_employees: null, participation_rate: null }
    const n = people.filter((p) => active.has(p.id)).length
    return { work_arrangement, suppressed: false, eligible_employees: people.length, active_employees: n, participation_rate: Math.round((10000 * n) / people.length) / 100 }
  })
}
export function acceptedIntroductions(db: Db, me: string): Row {
  requireStaff(db, me)
  const pairs = db
    .rows('introduction_participants')
    .filter((p) => p.consent_status === 'ACCEPTED')
    .map((p) => ({ p, i: db.get('introductions', p.introduction_id as string)! }))
    .filter(({ i }) => ['ACCEPTED', 'MEETING_PROPOSED', 'COMPLETED'].includes(i.status as string))
  const known = pairs.filter(({ p, i }) => db.get('employees', i.requester_id as string)?.team && db.get('employees', p.employee_id as string)?.team)
  const cross = known.filter(({ p, i }) => db.get('employees', i.requester_id as string)!.team !== db.get('employees', p.employee_id as string)!.team).length
  return { total: pairs.length, cross_team: known.length ? cross : null }
}
export function sampleMetrics(db: Db, me: string, q: URLSearchParams): Row[] {
  requireStaff(db, me)
  const code = q.get('metric_code')
  const from = q.get('from')
  const to = q.get('to')
  return db.find('sample_metric_history', (m) => (!code || m.metric_code === code) && (!from || (m.period_start as string) >= from) && (!to || (m.period_end as string) <= to))
}
