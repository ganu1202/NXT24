// Builds docs/API-BY-SCREEN.md from docs/openapi.json plus the screen mapping below.
// Run: node scripts/gen-openapi.mjs && node scripts/gen-api-by-screen.mjs
// The doc has three views of the same data:
//   1. Screen index   (find a screen, jump to its endpoints)
//   2. Endpoint index (find an endpoint, see which screens use it)
//   3. Endpoint reference (request + response for every endpoint, written once)
import fs from 'node:fs'
import path from 'node:path'

const root = path.resolve(import.meta.dirname, '..')
const spec = JSON.parse(fs.readFileSync(path.join(root, 'docs/openapi.json'), 'utf8'))
const schemas = spec.components.schemas

// ---------------------------------------------------------------- screens
// ui = the part of the screen; ops = "METHOD /path" keys exactly as in openapi.json
const SHELL = {
  id: 'shell', title: 'App shell (every screen)', route: 'all', file: 'App.tsx',
  groups: [
    { ui: 'Signed-in user chip, persona, role-based menu', ops: ['GET /me'] },
    { ui: 'Header search box', ops: ['GET /guilds', 'GET /employees'] },
    { ui: 'Notification bell: list', ops: ['GET /me/notifications'] },
    { ui: 'Notification bell: click one / "Mark all read"', ops: ['POST /me/notifications/{id}/read', 'POST /me/notifications/read-all'] },
    { ui: 'Nova companion (floating helper)', ops: ['GET /agents', 'POST /conversations', 'POST /conversations/{id}/messages'] },
  ],
}
const SCREENS = [
  SHELL,
  {
    id: 'home', title: 'Home', route: '/home', file: 'App.tsx',
    groups: [
      { ui: 'Explore GrowSphere (agent cards)', ops: ['GET /agents'] },
      { ui: 'Continue your journey', ops: ['GET /me/enrolments', 'GET /me/missions', 'GET /missions', 'POST /missions/{id}/participation', 'GET /me/registrations'] },
      { ui: 'Opportunities worth exploring', ops: ['GET /opportunities', 'GET /guilds', 'PUT /opportunities/{id}/interest'] },
      { ui: 'Latest activity', ops: ['GET /me/engagement-events', 'GET /me/xp-transactions'] },
      { ui: 'Upcoming activities', ops: ['GET /activities'] },
      { ui: 'My Guilds card', ops: ['GET /guilds', 'GET /me/progression'] },
      { ui: 'Recent achievements', ops: ['GET /achievements'] },
    ],
  },
  {
    id: 'discover', title: 'Discover Guilds', route: '/discover', file: 'Modules.tsx (DiscoverPage)',
    groups: [
      { ui: 'Category filter chips', ops: ['GET /guild-categories'] },
      { ui: 'Recommended / Trending / Explore all (search + filters)', ops: ['GET /guilds'] },
      { ui: 'Join button on a guild card', ops: ['POST /guilds/{id}/memberships'] },
      { ui: 'Propose a Guild drawer', ops: ['POST /guild-proposals', 'GET /guild-proposals'] },
    ],
  },
  {
    id: 'my-guilds', title: 'My Guilds', route: '/guilds', file: 'Modules.tsx (MyGuildsPage)',
    groups: [
      { ui: 'Your Guild spaces (cards with level and XP)', ops: ['GET /me/memberships', 'GET /guilds', 'GET /me/progression'] },
      { ui: 'Upcoming activities', ops: ['GET /activities', 'GET /me/registrations'] },
      { ui: 'Continue participating', ops: ['GET /me/enrolments', 'GET /me/missions'] },
      { ui: 'Leave a guild', ops: ['DELETE /guilds/{id}/memberships/me'] },
    ],
  },
  {
    id: 'g-overview', title: 'Guild: Overview', route: '/guilds/:guildId/overview', file: 'GuildWorkspace.tsx (OverviewPage)',
    groups: [
      { ui: 'Guild header and about', ops: ['GET /guilds/{id}'] },
      { ui: 'Join / Leave button', ops: ['POST /guilds/{id}/memberships', 'DELETE /guilds/{id}/memberships/me'] },
      { ui: 'Upcoming guild activities', ops: ['GET /activities'] },
      { ui: 'Community feed', ops: ['GET /guilds/{id}/posts', 'POST /guilds/{id}/posts'] },
      { ui: 'React to a post', ops: ['PUT /posts/{id}/reaction', 'DELETE /posts/{id}/reaction'] },
      { ui: 'Comments on a post', ops: ['GET /posts/{id}/comments', 'POST /posts/{id}/comments'] },
    ],
  },
  {
    id: 'g-members', title: 'Guild: Members', route: '/guilds/:guildId/members', file: 'GuildWorkspace.tsx (MembersPage)',
    groups: [
      { ui: 'Member list', ops: ['GET /guilds/{id}/members'] },
      { ui: 'Chapters and squads', ops: ['GET /guilds/{id}/groups', 'GET /guild-groups/{id}/members'] },
      { ui: 'Join / leave a chapter or squad', ops: ['POST /guild-groups/{id}/members', 'DELETE /guild-groups/{id}/members/me'] },
      { ui: 'Member profile card', ops: ['GET /employees/{id}'] },
    ],
  },
  {
    id: 'g-learning', title: 'Guild: Learning', route: '/guilds/:guildId/learning[/:courseId[/lessons/:lessonId]]', file: 'GuildWorkspace.tsx (LearningPage)',
    groups: [
      { ui: 'Course list', ops: ['GET /courses'] },
      { ui: 'Learning paths', ops: ['GET /learning-paths', 'GET /learning-paths/{id}'] },
      { ui: 'Course detail (modules, lessons, cohorts)', ops: ['GET /courses/{id}'] },
      { ui: 'Enrol button', ops: ['POST /courses/{id}/enrolments'] },
      { ui: 'My progress bar', ops: ['GET /me/enrolments'] },
      { ui: 'Mark lesson complete', ops: ['POST /enrolments/{id}/lesson-completions'] },
      { ui: 'Quiz: load questions', ops: ['GET /quizzes/{id}'] },
      { ui: 'Quiz: submit and see score', ops: ['POST /quizzes/{id}/attempts', 'GET /quiz-attempts/{id}'] },
      { ui: 'Captain: create course / add cohort', ops: ['POST /courses', 'POST /courses/{id}/cohorts'] },
    ],
  },
  {
    id: 'g-qa', title: 'Guild: Q&A', route: '/guilds/:guildId/qa[/:questionId]', file: 'GuildWorkspace.tsx (QAPage)',
    groups: [
      { ui: 'Question list (search, tag, unanswered)', ops: ['GET /questions'] },
      { ui: 'Question detail with answers', ops: ['GET /questions/{id}'] },
      { ui: 'Ask a question', ops: ['POST /guilds/{id}/questions'] },
      { ui: 'Post an answer', ops: ['POST /questions/{id}/answers'] },
      { ui: 'Accept answer', ops: ['POST /answers/{id}/accept'] },
      { ui: 'Up/down vote', ops: ['PUT /questions/{id}/vote', 'PUT /answers/{id}/vote'] },
    ],
  },
  {
    id: 'g-events', title: 'Guild: Events', route: '/guilds/:guildId/events[/:eventId]', file: 'GuildWorkspace.tsx (EventsGuildPage)',
    groups: [
      { ui: 'Event list', ops: ['GET /activities'] },
      { ui: 'Event detail', ops: ['GET /activities/{id}'] },
      { ui: 'Register / Cancel registration', ops: ['POST /activities/{id}/registrations', 'DELETE /activities/{id}/registrations/me'] },
      { ui: 'Organiser: create / edit / cancel event', ops: ['POST /activities', 'PATCH /activities/{id}'] },
      { ui: 'Organiser: record attendance', ops: ['POST /activities/{id}/registrations/{employee_id}/attendance'] },
    ],
  },
  {
    id: 'g-challenges', title: 'Guild: Challenges', route: '/guilds/:guildId/challenges[/:challengeId]', file: 'GuildWorkspace.tsx (ChallengesPage)',
    groups: [
      { ui: 'Challenge list and detail', ops: ['GET /challenges', 'GET /challenges/{id}'] },
      { ui: 'Join challenge', ops: ['POST /challenges/{id}/entries'] },
      { ui: 'Save draft / submit entry', ops: ['PATCH /challenge-entries/{id}'] },
      { ui: 'Add team member', ops: ['POST /challenge-entries/{id}/members'] },
      { ui: 'Captain: create challenge', ops: ['POST /guilds/{id}/challenges'] },
      { ui: 'Evaluator: score an entry', ops: ['POST /challenge-entries/{id}/evaluation'] },
    ],
  },
  {
    id: 'g-projects', title: 'Guild: Projects', route: '/guilds/:guildId/projects[/:projectId]', file: 'GuildWorkspace.tsx (ProjectsPage)',
    groups: [
      { ui: 'Project list (stage, skill filter) and detail', ops: ['GET /projects', 'GET /projects/{id}'] },
      { ui: 'Start a project', ops: ['POST /guilds/{id}/projects'] },
      { ui: 'Edit project (creator)', ops: ['PATCH /projects/{id}'] },
      { ui: 'Ask to join', ops: ['POST /projects/{id}/members'] },
      { ui: 'Accept / decline / complete a member', ops: ['PATCH /projects/{id}/members/{employee_id}'] },
      { ui: 'Milestones', ops: ['POST /projects/{id}/milestones', 'PATCH /project-milestones/{id}'] },
      { ui: 'Updates timeline', ops: ['GET /projects/{id}/updates', 'POST /projects/{id}/updates'] },
    ],
  },
  {
    id: 'g-mentorship', title: 'Guild: Mentorship', route: '/guilds/:guildId/mentorship', file: 'GuildWorkspace.tsx (MentorshipPage)',
    groups: [
      { ui: 'Find a mentor', ops: ['GET /mentors', 'GET /mentors/{id}'] },
      { ui: 'Ask a mentor', ops: ['POST /mentors/{id}/requests'] },
      { ui: 'My requests (as mentee / mentor)', ops: ['GET /me/mentorship-requests'] },
      { ui: 'Accept, decline, start, finish, cancel', ops: ['PATCH /mentorship-requests/{id}'] },
      { ui: 'Goals', ops: ['POST /mentorship-requests/{id}/milestones', 'PATCH /mentorship-milestones/{id}'] },
    ],
  },
  {
    id: 'g-resources', title: 'Guild: Resources', route: '/guilds/:guildId/resources', file: 'GuildWorkspace.tsx (ResourcesPage)',
    groups: [
      { ui: 'Resource list (type, tag, search, bookmarked)', ops: ['GET /resources'] },
      { ui: 'Share a resource', ops: ['POST /guilds/{id}/resources'] },
      { ui: 'Bookmark / remove bookmark', ops: ['PUT /resources/{id}/bookmark', 'DELETE /resources/{id}/bookmark'] },
    ],
  },
  {
    id: 'g-polls', title: 'Guild: Polls', route: '/guilds/:guildId/polls', file: 'GuildWorkspace.tsx (PollsPage)',
    groups: [
      { ui: 'Poll list with results', ops: ['GET /polls'] },
      { ui: 'Create poll', ops: ['POST /guilds/{id}/polls'] },
      { ui: 'Vote', ops: ['POST /polls/{id}/votes'] },
    ],
  },
  {
    id: 'g-games', title: 'Guild: Games', route: '/guilds/:guildId/games', file: 'GuildWorkspace.tsx (GamesGuildPage)',
    groups: [
      { ui: 'Games and rooms of this guild', ops: ['GET /games', 'GET /game-rooms'] },
      { ui: 'Open a room / join / leave', ops: ['POST /game-rooms', 'PUT /game-rooms/{id}/membership'] },
    ],
  },
  {
    id: 'g-opportunities', title: 'Guild: Opportunities and Cross-guild', route: '/guilds/:guildId/opportunities, /cross-guild', file: 'GuildWorkspace.tsx (OpportunitiesPage)',
    groups: [
      { ui: 'Opportunity list', ops: ['GET /opportunities'] },
      { ui: 'I am interested / withdraw', ops: ['PUT /opportunities/{id}/interest', 'DELETE /opportunities/{id}/interest'] },
    ],
  },
  {
    id: 'g-leaderboard', title: 'Guild: Leaderboard', route: '/guilds/:guildId/leaderboard', file: 'GuildWorkspace.tsx (LeaderboardPage)',
    groups: [{ ui: 'Ranking table (period filter)', ops: ['GET /guilds/{id}/leaderboard'] }],
  },
  {
    id: 'g-achievements', title: 'Guild: Achievements', route: '/guilds/:guildId/achievements', file: 'GuildWorkspace.tsx (GuildAchievementsPage)',
    groups: [
      { ui: 'Badges and unlock state', ops: ['GET /achievements'] },
      { ui: 'Level and XP for this guild', ops: ['GET /me/progression', 'GET /xp-levels'] },
    ],
  },
  {
    id: 'g-rewards', title: 'Guild: Rewards and Recognition', route: '/guilds/:guildId/rewards', file: 'GuildWorkspace.tsx (RewardsRecognitionPage)',
    groups: [
      { ui: 'Appreciation left this period', ops: ['GET /me/appreciation-allowance'] },
      { ui: 'Recognition wall', ops: ['GET /recognitions'] },
      { ui: 'Give recognition', ops: ['POST /recognitions', 'GET /employees'] },
      { ui: 'Guild reward budget (admin / business viewer)', ops: ['GET /guilds/{id}/reward-budgets'] },
    ],
  },
  {
    id: 'g-manage', title: 'Guild: Manage', route: '/guilds/:guildId/manage', file: 'GuildWorkspace.tsx (ManageGuildPage)',
    groups: [
      { ui: 'Edit guild details', ops: ['PATCH /guilds/{id}'] },
      { ui: 'Change a member role', ops: ['PUT /guilds/{id}/members/{employee_id}/role', 'GET /guilds/{id}/members'] },
      { ui: 'Create chapter / squad', ops: ['POST /guilds/{id}/groups'] },
      { ui: 'Pending activities', ops: ['GET /activities', 'POST /activities/{id}/review'] },
      { ui: 'Guild proposals (admin)', ops: ['GET /guild-proposals', 'POST /guild-proposals/{id}/review'] },
    ],
  },
  {
    id: 'copilot', title: 'Copilot', route: '/copilot[?agent=&context=&prompt=]', file: 'Modules.tsx (CopilotPage) + AgentJourneys.tsx',
    groups: [
      { ui: 'Agent picker', ops: ['GET /agents'] },
      { ui: 'Conversation history sidebar', ops: ['GET /conversations', 'DELETE /conversations/{id}'] },
      { ui: 'Open a conversation', ops: ['GET /conversations/{id}/messages'] },
      { ui: 'New conversation and send a prompt', ops: ['POST /conversations', 'POST /conversations/{id}/messages'] },
      { ui: 'Action card: proposed action', ops: ['POST /agent-actions', 'GET /agent-actions', 'GET /agent-actions/{id}'] },
      { ui: 'Action card: Approve / Decline / Cancel', ops: ['POST /agent-actions/{id}/approval'] },
      { ui: 'Multi-step plan', ops: ['POST /agent-plans', 'GET /agent-plans/{id}'] },
      { ui: 'Support agent: knowledge answers', ops: ['GET /knowledge/search', 'GET /knowledge/documents', 'GET /knowledge/documents/{id}'] },
      { ui: 'Forms agent', ops: ['GET /forms', 'GET /me/form-assignments', 'PUT /form-assignments/{id}/responses', 'POST /form-assignments/{id}/submission'] },
      { ui: 'Connection agent', ops: ['GET /topics', 'PUT /topics/{id}/interest', 'GET /introductions', 'POST /introductions', 'POST /introductions/{id}/response', 'POST /introductions/{id}/meeting-proposals'] },
      { ui: 'Recognition agent', ops: ['GET /me/appreciation-allowance', 'POST /recognitions'] },
      { ui: 'Guild / Activity / Buddy agents', ops: ['GET /guilds', 'GET /activities', 'GET /mentors', 'GET /courses'] },
    ],
  },
  {
    id: 'profile', title: 'My Profile', route: '/profile', file: 'Modules.tsx (ProfilePage)',
    groups: [
      { ui: 'Overview: about, interests, skills', ops: ['GET /me'] },
      { ui: 'Edit your Engagement Passport drawer; Preferences tab (consents, visibility)', ops: ['PATCH /me/profile'] },
      { ui: 'Overview: Guild progression; My Guilds tab', ops: ['GET /me/progression', 'GET /me/memberships'] },
      { ui: 'Overview: Recent activity; engagement journey', ops: ['GET /me/engagement-events', 'GET /me/xp-transactions'] },
      { ui: 'Learning tab', ops: ['GET /me/enrolments'] },
      { ui: 'Contributions tab', ops: ['GET /me/registrations', 'GET /me/mentorship-requests'] },
      { ui: 'Recognition tab / Recent recognition', ops: ['GET /recognitions'] },
      { ui: 'Achievements tab', ops: ['GET /achievements'] },
    ],
  },
  {
    id: 'achievements', title: 'My Achievements', route: '/achievements', file: 'Modules.tsx (AchievementsPage)',
    groups: [
      { ui: 'Badge grid (locked / unlocked, filter by guild)', ops: ['GET /achievements'] },
      { ui: 'Level and XP per guild', ops: ['GET /me/progression', 'GET /xp-levels'] },
      { ui: 'How XP is earned', ops: ['GET /xp-rules'] },
      { ui: 'XP history', ops: ['GET /me/xp-transactions'] },
    ],
  },
  {
    id: 'rewards', title: 'My Rewards (preview)', route: '/rewards', file: 'Modules.tsx (RewardsPage)',
    groups: [
      { ui: 'Points per guild', ops: ['GET /me/reward-balances'] },
      { ui: 'Explore future rewards', ops: ['GET /reward-catalogue'] },
      { ui: 'Recent wallet activity', ops: ['GET /me/reward-transactions'] },
    ],
  },
  {
    id: 'insights', title: 'Engagement Insights (demo)', route: '/insights', file: 'Modules.tsx (InsightsPage)',
    groups: [
      { ui: 'KPI tiles and Activation funnel', ops: ['GET /insights/live-kpis'] },
      { ui: 'Bridging the engagement gap (sample history chart)', ops: ['GET /insights/sample-metrics'] },
      { ui: 'Guild engagement', ops: ['GET /insights/participation-by-arrangement', 'GET /guilds'] },
      { ui: 'Agentic AI impact', ops: ['GET /insights/agent-execution'] },
      { ui: 'Recognition and collaboration', ops: ['GET /insights/recognition', 'GET /insights/accepted-introductions'] },
      { ui: 'Recent prototype activity', ops: ['GET /me/engagement-events'] },
    ],
  },
  {
    id: 'communities', title: 'Communities', route: '/communities', file: 'Modules.tsx (CommunitiesPage)',
    groups: [
      { ui: 'All DGS Communities (read-only directory)', ops: ['GET /communities'] },
      { ui: 'Community announcements', ops: ['GET /communities/{id}/announcements'] },
      { ui: 'Admin: post announcement', ops: ['POST /communities/{id}/announcements'] },
      { ui: 'People in a community', ops: ['GET /employees'] },
    ],
  },
  {
    id: 'events', title: 'Events', route: '/events', file: 'Modules.tsx (EventsPage)',
    groups: [
      { ui: 'Find your next activity (filters)', ops: ['GET /activities', 'GET /guilds', 'GET /communities'] },
      { ui: 'Event detail', ops: ['GET /activities/{id}'] },
      { ui: 'Register / Cancel', ops: ['POST /activities/{id}/registrations', 'DELETE /activities/{id}/registrations/me'] },
      { ui: 'My registrations tab', ops: ['GET /me/registrations'] },
    ],
  },
  {
    id: 'tea', title: 'Join for Tea (preview)', route: '/tea', file: 'Modules.tsx (TeaPage)',
    groups: [
      { ui: 'Conversation topics and interest toggle', ops: ['GET /topics', 'PUT /topics/{id}/interest'] },
      { ui: 'Introductions: list, request', ops: ['GET /introductions', 'POST /introductions'] },
      { ui: 'Accept / decline an introduction', ops: ['POST /introductions/{id}/response'] },
      { ui: 'Propose a meeting', ops: ['POST /introductions/{id}/meeting-proposals'] },
      { ui: 'Find a colleague', ops: ['GET /employees'] },
    ],
  },
  {
    id: 'games', title: 'Game Rooms (preview)', route: '/games', file: 'Modules.tsx (GamesPage)',
    groups: [
      { ui: 'Choose a game', ops: ['GET /games'] },
      { ui: 'Room discovery', ops: ['GET /game-rooms'] },
      { ui: 'Create a Game Room drawer', ops: ['POST /game-rooms'] },
      { ui: 'Show interest / join / leave', ops: ['PUT /game-rooms/{id}/membership'] },
    ],
  },
  {
    id: 'settings', title: 'Demo Settings', route: '/settings', file: 'Modules.tsx (SettingsPage)',
    groups: [
      { ui: 'Demo persona (send x-employee-id header on every call)', ops: ['GET /me'] },
      { ui: 'Consent requests for Priya', ops: ['GET /introductions', 'POST /introductions/{id}/response'] },
      { ui: 'Admin: roles', ops: ['GET /employees/{id}/roles', 'PUT /employees/{id}/roles'] },
    ],
  },
]
// not an /api/ path under the servers URL, so it is documented by hand at the end
const DEV_NOTE = '`POST /api/dev/reset-db` (Settings → Reset demonstration data) restores `data/tables.json`. It is a dev helper and is not in the OpenAPI spec.'

// ---------------------------------------------------------------- helpers
const HTTP = ['get', 'post', 'put', 'patch', 'delete']
const ops = new Map() // "GET /me" -> { method, path, op }
for (const [p, item] of Object.entries(spec.paths))
  for (const m of HTTP) if (item[m]) ops.set(`${m.toUpperCase()} ${p}`, { method: m.toUpperCase(), path: p, op: item[m] })

const opId = (key) => 'op-' + key.toLowerCase().replace(/[{}]/g, '').replace(/[^a-z0-9_]+/g, '-').replace(/^-|-$/g, '')
const scrId = (id) => 'screen-' + id

const deref = (s) => (s && s.$ref ? schemas[s.$ref.split('/').pop()] : s)
const nameOf = (s) => (s && s.$ref ? s.$ref.split('/').pop() : null)

function example(s, prop = '', depth = 0) {
  if (!s) return null
  if (s.example !== undefined) return s.example
  if (s.allOf) return example(s.allOf[0], prop, depth)
  if (s.$ref) {
    if (depth > 5) return {}
    return example(schemas[s.$ref.split('/').pop()], prop, depth + 1)
  }
  if (s.oneOf) return example(s.oneOf[0], prop, depth)
  if (s.enum) return s.enum[0]
  switch (s.type) {
    case 'string': {
      if (s.format === 'date-time') return '2026-01-15T09:00:00Z'
      if (s.format === 'date') return '2026-01-15'
      if (prop === 'id') return 'id-1'
      if (/employee_id$|_by$|^recipient|^sender|^author/.test(prop)) return 'emp-alex-morgan'
      if (/guild_id$/.test(prop)) return 'guild-photography'
      if (/_id$/.test(prop)) return prop.replace(/_id$/, '') + '-1'
      if (/_code$|^code$/.test(prop)) return 'CODE'
      if (/^(title|name|full_name)$/.test(prop)) return 'Example'
      return 'string'
    }
    case 'integer': case 'number': return prop === 'total' ? 12 : prop === 'limit' ? 25 : prop === 'offset' ? 0 : 1
    case 'boolean': return true
    case 'array': return [example(s.items, prop, depth + 1)]
    case 'object': {
      if (!s.properties) return {}
      const out = {}
      for (const [k, v] of Object.entries(s.properties)) out[k] = example(v, k, depth + 1)
      return out
    }
    default: return {}
  }
}

function fieldTable(s) {
  s = deref(s)
  if (!s || !s.properties) return ''
  const req = new Set(s.required ?? [])
  const rows = Object.entries(s.properties).map(([k, v]) => {
    const t = typeOf(v)
    return `| \`${k}\` | ${t} | ${req.has(k) ? 'yes' : 'no'} |`
  })
  return '| Field | Type | Required |\n|---|---|---|\n' + rows.join('\n') + '\n'
}
function typeOf(v) {
  if (!v) return ''
  const n = nameOf(v) ?? (v.allOf && nameOf(v.allOf[0]))
  const nullable = v.nullable || (v.allOf && v.nullable) ? ' or null' : ''
  if (n) return `${n}${nullable}`
  if (v.enum) return v.enum.map((e) => `\`${e}\``).join(' / ') + nullable
  if (v.type === 'array') return `${typeOf(v.items)}[]`
  if (v.type === 'string' && v.format) return `string (${v.format})${nullable}`
  return (v.type ?? 'object') + nullable
}
const json = (o) => '```json\n' + JSON.stringify(o, null, 2) + '\n```\n'

// ---------------------------------------------------------------- usage map
const usedBy = new Map() // key -> [{screen, ui}]
const missing = []
for (const sc of SCREENS)
  for (const g of sc.groups)
    for (const key of g.ops) {
      if (!ops.has(key)) { missing.push(`${sc.id}: ${key}`); continue }
      if (!usedBy.has(key)) usedBy.set(key, [])
      usedBy.get(key).push({ sc, ui: g.ui })
    }
if (missing.length) { console.error('Unknown endpoints in mapping:\n' + missing.join('\n')); process.exit(1) }
const unused = [...ops.keys()].filter((k) => !usedBy.has(k))

// ---------------------------------------------------------------- compact write
const fieldsOf = (s, max = 9) => {
  s = deref(s)
  if (!s?.properties) return ''
  const req = new Set(s.required ?? [])
  const keys = Object.keys(s.properties)
  const shown = keys.slice(0, max).map((k) => k + (req.has(k) || !('required' in s) ? '' : '?'))
  return shown.join(', ') + (keys.length > max ? ', …' : '')
}
function reqCell(o) {
  const parts = []
  const ps = o.op.parameters ?? []
  const path_ = ps.filter((x) => x.in === 'path').map((x) => x.name)
  const query = ps.filter((x) => x.in === 'query' && !['limit', 'offset'].includes(x.name)).map((x) => x.name)
  if (path_.length) parts.push('**path:** ' + path_.join(', '))
  if (query.length) parts.push('**query:** ' + query.join(', '))
  const b = o.op.requestBody?.content?.['application/json']?.schema
  if (b) {
    const s = deref(b)
    const req = new Set(s?.required ?? [])
    const f = Object.keys(s?.properties ?? {}).map((k) => k + (req.has(k) ? '*' : '')).join(', ')
    parts.push('**body:** ' + (f || nameOf(b)))
  }
  return parts.join('<br>') || '—'
}
function resCell(o) {
  const code = Object.keys(o.op.responses).find((c) => c.startsWith('2'))
  const sch = o.op.responses[code]?.content?.['application/json']?.schema
  if (!sch) return `${code}, no body`
  const data = deref(sch).properties?.data
  let inner = data, kind = 'object'
  if (data?.type === 'array') { inner = data.items; kind = 'list' }
  const name = nameOf(inner) ?? 'object'
  const f = fieldsOf(inner)
  return `${code} \`data\` ${kind === 'list' ? 'list of ' : ''}**${name}**${f ? ': ' + f : ''}`
}

let md = ''
const w = (s = '') => { md += s + '\n' }
w('# GrowSphere: agent routes')
w()
w('Where screens connect to an agent, and the endpoints those agents call. Generated by `scripts/gen-api-by-screen.mjs` from `docs/openapi.json`; edit `AGENT_LINKS` in the script, not this file.')
w()
w('- Base URL `' + spec.servers[0].url + '`. Success body is `{ data }`; lists are `{ data: [...], meta: { total, limit, offset } }` and take `limit`/`offset`.')
w('- `*` = required body field, `?` = optional response field. Errors: 400 / 403 / 404 / 409 as `{ error: { code, message } }`.')
w('- Act as another person with header `x-employee-id` (`emp-samir-gupta` admin, `emp-priya-sharma` AI captain).')
w('- Mapping is the **target**: pages still use mock data today. Full field types: `docs/openapi.json`.')
w()
// Where a screen hands off to an agent (found by searching navigate("/copilot…") and openNova() in src/growsphere).
const AGENT_LINKS = [
  ['Any screen', 'Floating Nova companion (open any time)', 'NovaCompanion, `openNova()`', 'auto', '— (stays on the current route)', ['POST /conversations', 'POST /conversations/{id}/messages']],
  ['Home `/home`', 'Copilot hero: prompt box and 4 suggestion chips', '`openNova(prompt)`', 'auto', '—', ['POST /conversations', 'POST /conversations/{id}/messages']],
  ['Home `/home`', 'Quick AI chips: Discover a mentor, Find a relevant Guild activity, Check pending organisational forms', '`openNova(prompt)`', 'auto (picked from the prompt)', 'prompt', ['POST /conversations', 'POST /conversations/{id}/messages']],
  ['Discover `/discover`', '"Help me find a Guild" button (header)', '`/copilot?prompt=Help me find a Guild`', 'auto (guild intent)', 'prompt', ['GET /guilds', 'POST /conversations/{id}/messages']],
  ['Discover `/discover`', 'Header button: "Help me find a Guild based on my interests"', '`/copilot` + sessionStorage `growsphere-copilot-prompt`', 'auto (guild intent)', 'prompt (stored)', ['GET /guilds', 'POST /conversations/{id}/messages']],
  ['Join for Tea `/tea`', 'Per topic: "Find someone to discuss: <topic>"', '`/copilot` + stored prompt', 'auto (connection intent)', 'prompt (stored)', ['GET /topics', 'GET /employees', 'POST /introductions']],
  ['Game Rooms `/games`', 'Header button: "Find a recreational activity for my remote team"', '`/copilot` + sessionStorage `growsphere-copilot-prompt`', 'auto (activity intent)', 'prompt (stored)', ['GET /game-rooms', 'GET /activities']],
  ['Guild header (all guild tabs)', '"Ask Nova about this Guild"', '`/copilot?agent=guild&context=<ctx>&guildId=<guildId>`', 'guild', 'context, guildId', ['GET /guilds/{id}', 'POST /conversations']],
  ['Guild Overview', 'Ask Nova card', '`/copilot?agent=guild&context=<guild> Guild&guildId=<guildId>`', 'guild', 'context, guildId', ['GET /guilds/{id}', 'POST /conversations']],
  ['Guild Members', 'Find a connection in this Guild', '`/copilot?agent=connection&context=<guild> Guild`', 'connection', 'context', ['GET /guilds/{id}/members', 'POST /introductions']],
  ['Guild Members', 'Per member: Introduce me', '`/copilot?agent=connection&context=<memberId>`', 'connection', 'context = employee id', ['GET /employees/{id}', 'POST /introductions']],
  ['Guild Learning', 'Learning guidance', '`/copilot?agent=guild&context=<guild> learning`', 'guild', 'context', ['GET /courses', 'GET /me/enrolments']],
  ['Guild Learning, lesson', 'Ask about this lesson', '`/copilot?agent=guild&context=<lesson>&courseId=<id>&lessonId=<id>`', 'guild', 'context, courseId, lessonId', ['GET /courses/{id}', 'POST /conversations']],
  ['Guild Q&A', 'Ask knowledge base (2 buttons)', '`/copilot?agent=support&context=<guild> Knowledge Q&A`', 'support', 'context', ['GET /knowledge/search', 'GET /questions']],
  ['Guild Q&A, question', 'Get help with this question', '`/copilot?agent=support&context=<questionId>`', 'support', 'context = question id', ['GET /questions/{id}', 'GET /knowledge/search']],
  ['Guild Events, event', 'Ask Copilot about this event', '`/copilot?context=<eventId>`', 'auto (no agent in URL)', 'context = activity id', ['GET /activities/{id}']],
  ['Guild Projects, project', 'Find collaborators', '`/copilot?agent=connection&context=<projectId>`', 'connection', 'context = project id', ['GET /projects/{id}', 'POST /introductions']],
  ['Guild Opportunities', 'Find opportunities', '`/copilot?agent=guild&context=<guild> opportunities`', 'guild', 'context', ['GET /opportunities']],
  ['Guild Rewards and Recognition', 'Give recognition', '`/copilot?agent=recognition&context=<guildId>`', 'recognition', 'context = guild id', ['GET /me/appreciation-allowance', 'POST /recognitions']],
  ['Notification (from a completed action)', 'Form submitted: click the notification', '`/copilot?agent=forms`', 'forms', '—', ['GET /me/form-assignments', 'POST /form-assignments/{id}/submission']],
  ['Notification (from a completed action)', 'Introduction created: click the notification', '`/copilot?agent=connection`', 'connection', '—', ['GET /introductions']],
]
w('## Where agents connect')
w()
w('Every place a screen hands off to Copilot or Nova. **Route** is what the screen navigates to. **Query params** are read by `CopilotPage` (`agent`, `context`, `prompt`) and by the Copilot header (`guildId`, `courseId`, `lessonId`). Agent ids come from `agents` in `src/growsphere/level2Data.ts`: `auto`, `buddy`, `guild`, `support`, `forms`, `connection`, `activity`, `recognition`.')
w()
w('| From screen | Trigger | Route | Agent | Query params | Endpoints the agent should call |')
w('|---|---|---|---|---|---|')
for (const [scr, trig, route, agent, qp, eps] of AGENT_LINKS) {
  for (const e of eps) if (!ops.has(e)) { console.error('unknown endpoint ' + e); process.exit(1) }
  w(`| ${scr} | ${trig} | ${route} | \`${agent}\` | ${qp} | ${eps.map((e) => `\`${e}\``).join('<br>')} |`)
}
w()
w('Notes:')
w('- `/copilot` is a route inside `App.tsx` (it renders the Home layout plus a "Your request is ready" banner and the Nova panel), so the agent conversation always runs through `NovaCompanion`, not a separate page. `ModuleRouter` also has a `CopilotPage` for `/copilot`, but `App.tsx` intercepts `/copilot*` first.')
w('- Two handoff styles exist: `navigate("/copilot?…")` (changes the URL) and `openNova(prompt)` (opens the panel in place). The Discover and Tea buttons pass the prompt through `sessionStorage` key `growsphere-copilot-prompt`.')
w('- Every agent message goes through `POST /conversations/{id}/messages`; any action the agent proposes then goes through `POST /agent-actions` and `POST /agent-actions/{id}/approval` (see the Copilot screen table).')
w('- The "Endpoints the agent should call" column is the target mapping for the agent behind that route; the prototype currently answers from mock data.')
w()
w('## Endpoints the agents use (request / response)')
w()
const CORE = ['GET /agents', 'POST /conversations', 'GET /conversations', 'GET /conversations/{id}/messages', 'POST /conversations/{id}/messages', 'POST /agent-actions', 'GET /agent-actions/{id}', 'POST /agent-actions/{id}/approval', 'POST /agent-plans', 'GET /agent-plans/{id}']
const agentOps = [...new Set([...CORE, ...AGENT_LINKS.flatMap((l) => l[5])])]
w('| Endpoint | Request | Response | Called from agent route(s) |')
w('|---|---|---|---|')
for (const key of agentOps) {
  const o = ops.get(key)
  const from = [...new Set(AGENT_LINKS.filter((l) => l[5].includes(key)).map((l) => l[3]))]
  w(`| \`${key}\` | ${reqCell(o)} | ${resCell(o)} | ${CORE.includes(key) && !from.length ? 'all agents' : from.map((x) => '\`' + x + '\`').join(', ')} |`)
}
w()
fs.writeFileSync(path.join(root, 'docs/API-BY-SCREEN.md'), md)
console.log(`screens: ${SCREENS.length}, endpoints: ${ops.size}, unmapped: ${unused.length}`)
