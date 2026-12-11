import { employee as alex, employees as baseEmployees, activities as homeActivities } from '../../growsphere/data'
import { communities as communityRows, directoryGuilds, eventsCatalog } from '../../growsphere/level2Data'
import { chapters, guildMembers, squads } from '../../growsphere/level3Data'
import { Db, type Row, type Tables } from './engine'
import { defs } from './schema'
import { seedMore } from './seed2'

/**
 * Builds the starting data, shaped exactly like the PostgreSQL tables.
 * Slice 1: identity, guilds, activities, XP, events, notifications.
 * Everything here is synthetic (is_synthetic / is_seeded = true where the schema has the flag).
 */
const DAY = 86_400_000
const IST = 5.5 * 3_600_000

export function seedTables(now = new Date()): Tables {
  const db = new Db({}, defs)
  const ago = (days: number) => new Date(now.getTime() - days * DAY).toISOString()
  const ahead = (days: number, hour = 0, minute = 0) => {
    const d = new Date(now)
    d.setUTCHours(0, 0, 0, 0)
    return new Date(d.getTime() + days * DAY + (hour * 60 + minute) * 60_000 - IST).toISOString()
  }
  const put = (table: string, row: Row) => db.insert(table, row)

  // ---------------------------------------------------------------- communities
  const accents = ['#635BFF', '#0EA5E9', '#10B981', '#F97316', '#EC4899', '#9333EA', '#0D9488', '#EAB308']
  communityRows.forEach((c, i) =>
    put('communities', { id: c.id, name: c.name, description: c.activity, accent_color: accents[i], created_at: ago(400) }),
  )

  // ---------------------------------------------------------------- employees
  type Person = { id: string; name: string; job: string; arrangement: 'REMOTE' | 'HYBRID' | 'IN_OFFICE'; team: string; city: string; community: string }
  const arrangementOf = (label: string | undefined): Person['arrangement'] =>
    label === 'In-office' ? 'IN_OFFICE' : label === 'Hybrid' ? 'HYBRID' : 'REMOTE'
  const known = new Map(baseEmployees.map((e) => [e.id, e]))
  const people: Person[] = [
    { id: alex.id, name: alex.name, job: alex.role, arrangement: 'REMOTE', team: 'Platform Engineering', city: 'Pune', community: alex.communityId },
    { id: 'emp-priya-sharma', name: 'Priya Sharma', job: 'AI Engineer', arrangement: arrangementOf(known.get('emp-priya-sharma')?.arrangement), team: 'AI Platform', city: 'Pune', community: 'community-02' },
    { id: 'emp-daniel-williams', name: 'Daniel Williams', job: 'Data Architect', arrangement: arrangementOf(known.get('emp-daniel-williams')?.arrangement), team: 'Data', city: 'Bengaluru', community: 'community-01' },
    { id: 'emp-aisha-khan', name: 'Aisha Khan', job: 'Product Designer', arrangement: arrangementOf(known.get('emp-aisha-khan')?.arrangement), team: 'Design', city: 'Bengaluru', community: 'community-05' },
    { id: 'emp-rohan-mehta', name: 'Rohan Mehta', job: 'Software Engineer', arrangement: arrangementOf(known.get('emp-rohan-mehta')?.arrangement), team: 'Platform Engineering', city: 'Pune', community: 'community-04' },
    { id: 'emp-emily-chen', name: 'Emily Chen', job: 'Business Analyst', arrangement: arrangementOf(known.get('emp-emily-chen')?.arrangement), team: 'Business Analysis', city: 'Remote', community: 'community-03' },
    { id: 'emp-neha-patel', name: 'Neha Patel', job: 'Cloud Engineer', arrangement: 'HYBRID', team: 'Cloud', city: 'Pune', community: 'community-04' },
    { id: 'emp-lucas-martin', name: 'Lucas Martin', job: 'ML Engineer', arrangement: 'REMOTE', team: 'AI Platform', city: 'Remote', community: 'community-06' },
    { id: 'emp-samir-gupta', name: 'Samir Gupta', job: 'Engineering Manager', arrangement: 'HYBRID', team: 'Platform Engineering', city: 'Bengaluru', community: 'community-07' },
  ]
  people.forEach((p, i) => {
    const [first, ...rest] = p.name.split(' ')
    put('employees', {
      id: p.id,
      workday_id: `WD-${1001 + i}`,
      email: `${first.toLowerCase()}.${rest.join('').toLowerCase()}@example.com`,
      full_name: p.name,
      first_name: first,
      job_title: p.job,
      department: 'Technology',
      team: p.team,
      organisation: 'DGS',
      community_id: p.community,
      office_location: p.city,
      timezone: 'Asia/Kolkata',
      work_arrangement: p.arrangement,
      joined_on: new Date(now.getTime() - (900 + i * 60) * DAY).toISOString().slice(0, 10),
      onboarded_at: ago(880 - i * 60),
      is_active: true,
      is_synthetic: true,
      avatar_url: null,
      created_at: ago(900),
    })
    put('employee_roles', { employee_id: p.id, role_code: 'EMPLOYEE' })
    put('employee_profiles', {
      employee_id: p.id,
      introduction:
        p.id === alex.id
          ? 'I’m a software engineer curious about practical AI, thoughtful cloud architecture and the human side of building great technology.'
          : null,
      learning_aspirations: p.id === alex.id ? 'Build reliable agentic systems and grow through collaborative learning.' : null,
      interests: p.id === alex.id ? [...alex.interests] : ['Generative AI'],
      skills: p.id === alex.id ? ['TypeScript', 'React', 'Cloud architecture', 'Prompt engineering', 'API design'] : [],
      participation_mode: p.id === alex.id ? 'Virtual-first' : null,
      availability: p.id === alex.id ? 'Up to 2 hours per week' : null,
      mentor_discovery: true,
      matching_consent: true,
      achievement_visibility: true,
      leaderboard_visibility: true,
      ai_personalisation: true,
      profile_visibility: 'PRIVATE',
      notification_preferences: {},
      updated_at: ago(30),
    })
  })
  put('employee_roles', { employee_id: 'emp-samir-gupta', role_code: 'PLATFORM_ADMIN' })

  // ---------------------------------------------------------------- guilds
  const categories: [string, string][] = [
    ['TECHNOLOGY', 'Technology & Engineering'],
    ['PROFESSIONAL', 'Professional & Business'],
    ['SPORTS', 'Sports & Fitness'],
    ['CREATIVE', 'Creative & Cultural'],
    ['GAMING', 'Gaming & Recreation'],
    ['SOCIAL', 'Social Impact & Lifestyle'],
  ]
  categories.forEach(([code, name]) => put('guild_categories', { code, name }))
  const codeOf = new Map(categories.map(([code, name]) => [name, code]))
  directoryGuilds.forEach((g) =>
    put('guilds', {
      id: g.id,
      name: g.name,
      short_name: g.name,
      category_code: codeOf.get(g.category),
      description: g.description,
      objective: null,
      icon: g.icon,
      accent_color: g.accent,
      soft_color: g.soft,
      cover_url: null,
      tags: g.tags,
      status: 'ACTIVE',
      created_by: null,
      created_at: ago(300),
    }),
  )

  // Memberships. The AI guild has the whole leadership team from the mock data.
  const AI = 'guild-ai-generative-ai'
  const roleOf: Record<string, string> = { 'Guild Captain': 'CAPTAIN', 'Co-Captain': 'CO_CAPTAIN', 'Guild Driver': 'DRIVER' }
  guildMembers.forEach((m) => {
    const isAlexRow = m.id === alex.id
    if (!isAlexRow) join(AI, m.id, roleOf[m.role] ?? 'MEMBER', 200)
  })
  join(AI, alex.id, 'MEMBER', 120)
  join('guild-photography', alex.id, 'MEMBER', 90)
  join('guild-photography', 'emp-aisha-khan', 'CAPTAIN', 200)
  join('guild-photography', 'emp-emily-chen', 'MEMBER', 60)
  join('guild-badminton', alex.id, 'MEMBER', 100)
  join('guild-badminton', 'emp-rohan-mehta', 'CAPTAIN', 200)
  join('guild-badminton', 'emp-neha-patel', 'MEMBER', 50)
  function join(guildId: string, employeeId: string, role: string, daysAgo: number) {
    put('guild_memberships', { guild_id: guildId, employee_id: employeeId, role_code: role, status: 'ACTIVE', joined_at: ago(daysAgo), left_at: null })
  }

  // Chapters and squads (from the mock data), with their leads as members.
  const idByName = new Map(people.map((p) => [p.name, p.id]))
  const city: Record<string, string> = { 'chapter-pune': 'Pune', 'chapter-bengaluru': 'Bengaluru', 'chapter-virtual': 'Online' }
  chapters.forEach((c) =>
    put('guild_groups', { id: c.id, guild_id: AI, name: c.name, group_type: 'CHAPTER', location: city[c.id] ?? null, objective: c.activity, lead_id: idByName.get(c.lead) ?? null, starts_at: null, ends_at: null }),
  )
  squads.forEach((s) =>
    put('guild_groups', {
      id: s.id,
      guild_id: AI,
      name: s.name,
      group_type: s.type === 'Permanent' ? 'PERMANENT_SQUAD' : 'TEMPORARY_SQUAD',
      location: null,
      objective: s.objective,
      lead_id: idByName.get(s.lead) ?? null,
      starts_at: s.type === 'Permanent' ? null : ago(20),
      ends_at: s.type === 'Permanent' ? null : ahead(60),
    }),
  )
  const inGroup = (group: string, who: string) =>
    put('guild_group_members', { group_id: group, guild_id: AI, employee_id: who, joined_at: ago(60) })
  chapters.forEach((c) => inGroup(c.id, idByName.get(c.lead) as string))
  squads.forEach((s) => inGroup(s.id, idByName.get(s.lead) as string))
  inGroup('chapter-virtual', alex.id)
  inGroup('squad-agentic', alex.id)

  // ---------------------------------------------------------------- activities
  // Dates are set relative to the day the data is first created, so the demo always has upcoming events.
  const offsets = [3, 5, 8, 10, 10, 31, 38]
  const hours: Record<string, [number, number]> = {
    'event-multi-agent-talk': [15, 0],
    'event-photo-deadline': [0, 0],
    'event-sports-tournament': [9, 0],
    'event-ai-cohort': [16, 0],
    'event-fun-friday': [17, 0],
    'event-annual-awards': [18, 0],
    'event-nxt24': [11, 0],
  }
  const modeOf = (label: string) => (label === 'In-person' ? 'IN_PERSON' : label === 'Hybrid' ? 'HYBRID' : 'VIRTUAL')
  const communityOf = (source: string) => (/^Community \d\d$/.test(source) ? source.toLowerCase().replace(' ', '-') : null)
  const capacity: Record<string, number> = { 'event-multi-agent-talk': 120, 'event-ai-cohort': 60, 'event-sports-tournament': 150 }
  eventsCatalog.forEach((e, i) => {
    const [h, m] = hours[e.id] ?? [10, 0]
    const guildId = 'guildId' in e ? (e.guildId as string) : null
    const start = ahead(offsets[i], h, m)
    put('activities', {
      id: e.id,
      guild_id: guildId,
      community_id: guildId ? null : communityOf(e.source),
      created_by: guildId ? 'emp-priya-sharma' : null,
      title: e.title,
      description: null,
      category: e.category,
      participation_mode: modeOf(e.mode),
      starts_at: start,
      ends_at: e.time === 'All day' ? ahead(offsets[i] + 1, 0, 0) : new Date(Date.parse(start) + 3_600_000).toISOString(),
      timezone: 'Asia/Kolkata',
      location: 'location' in e ? (e.location as string) : null,
      meeting_url: modeOf(e.mode) === 'IN_PERSON' ? null : 'https://example.com/meet',
      capacity: capacity[e.id] ?? null,
      registration_closes_at: null,
      status: 'PUBLISHED',
      approval_required: false,
      reviewed_by: null,
      is_preview: false,
      created_at: ago(14),
    })
  })
  void homeActivities
  const register = (activity: string, who: string) =>
    put('activity_registrations', { activity_id: activity, employee_id: who, status: 'REGISTERED', registered_at: ago(5), cancelled_at: null, attended_at: null, verified_by: null, xp_guild_id: null })
  register('event-multi-agent-talk', alex.id)
  register('event-ai-cohort', alex.id)
  register('event-multi-agent-talk', 'emp-priya-sharma')
  register('event-multi-agent-talk', 'emp-emily-chen')
  register('event-sports-tournament', 'emp-rohan-mehta')

  // ---------------------------------------------------------------- XP
  const levels: [string, number][] = [['Explorer', 0], ['Learner', 100], ['Contributor', 500], ['Specialist', 1500], ['Champion', 3000], ['Guild Master', 5000]]
  levels.forEach(([name, min]) => put('xp_levels', { name, min_xp: min }))
  const rules: [string, string, number, string][] = [
    ['MODULE_COMPLETE', 'LEARNING_MODULE_COMPLETED', 30, 'Verified module completion'],
    ['QUIZ_PASS', 'QUIZ_PASSED', 25, 'First successful pass'],
    ['ATTENDANCE', 'ACTIVITY_ATTENDED', 20, 'Verified demo attendance'],
    ['ACCEPTED_ANSWER', 'ANSWER_ACCEPTED', 40, 'Accepted answer'],
    ['CHALLENGE_COMPLETE', 'CHALLENGE_COMPLETED', 100, 'Verified challenge completion'],
  ]
  rules.forEach(([code, type, amount, description]) => put('xp_rules', { code, event_type: type, amount, description, enabled: true }))

  const xp = (employeeId: string, guildId: string, key: string, activityId: string, type: string, amount: number, reason: string, rule: string, when: string) =>
    put('xp_transactions', {
      id: `xp-${employeeId.replace('emp-', '')}-${key}`,
      employee_id: employeeId,
      guild_id: guildId,
      business_key: key,
      source_activity_id: activityId,
      event_type: type,
      amount,
      reason,
      rule_code: null,
      eligibility_rule: rule,
      verification_status: 'VERIFIED',
      source_event_id: null,
      is_seeded: true,
      occurred_at: when,
    })
  // Alex: 580 + 180 + 40 + 20 + 30 = 850 in the AI guild, 240 in Photography, 420 in Badminton.
  xp(alex.id, AI, 'seed-ai-baseline', 'historical-participation', 'SEEDED_HISTORY', 580, 'Seeded historical participation', 'Seeded sample history', ago(380))
  xp(alex.id, AI, 'seed-course-prompt', 'course-prompt-foundations', 'COURSE_COMPLETED', 180, 'Completed Prompt & Context Engineering', 'Configured course completion', ago(30))
  xp(alex.id, AI, 'seed-answer-context', 'answer-context-engineering', 'ANSWER_ACCEPTED', 40, 'Accepted knowledge answer', 'First accepted answer', ago(33))
  xp(alex.id, AI, 'seed-event-multi-agent', 'event-multi-agent-talk-seed', 'ACTIVITY_ATTENDED', 20, 'Verified meetup attendance', 'Verified demo attendance', ago(42))
  xp(alex.id, AI, 'seed-resource-mcp', 'resource-mcp-kit', 'RESOURCE_CONTRIBUTED', 30, 'Shared MCP development resource', 'Verified useful resource', ago(46))
  xp(alex.id, 'guild-photography', 'seed-photo-balance', 'photo-history', 'SEEDED_HISTORY', 240, 'Seeded Photography Guild history', 'Seeded sample history', ago(70))
  xp(alex.id, 'guild-badminton', 'seed-badminton-balance', 'badminton-history', 'SEEDED_HISTORY', 420, 'Seeded Badminton Guild history', 'Seeded sample history', ago(70))
  // Colleagues, so the leaderboards have people in them.
  const baseline: [string, string, number][] = [
    ['emp-priya-sharma', AI, 1280], ['emp-daniel-williams', AI, 1120], ['emp-rohan-mehta', AI, 970], ['emp-emily-chen', AI, 790],
    ['emp-aisha-khan', AI, 720], ['emp-neha-patel', AI, 410], ['emp-lucas-martin', AI, 260], ['emp-samir-gupta', AI, 130],
    ['emp-aisha-khan', 'guild-photography', 360], ['emp-emily-chen', 'guild-photography', 150],
    ['emp-rohan-mehta', 'guild-badminton', 510], ['emp-neha-patel', 'guild-badminton', 300],
  ]
  baseline.forEach(([who, guild, amount]) =>
    xp(who, guild, `seed-baseline-${guild}`, 'historical-participation', 'SEEDED_HISTORY', amount, 'Seeded historical participation', 'Seeded sample history', ago(200)),
  )

  // ---------------------------------------------------------------- events log and notifications
  put('engagement_events', {
    id: 'evt-seed-learning-01', employee_id: alex.id, guild_id: AI, event_type: 'LEARNING_COMPLETED', source_module: 'Guild Learning',
    related_entity_type: 'course', related_entity_id: 'course-prompt-foundations', agent_action_id: null, source_action_key: null,
    dedupe_key: 'seed-learning-01', occurred_at: ago(30), outcome: 'Completed', execution_mode: 'LOCAL', provenance: 'SEEDED_HISTORY',
    meaningful: true, work_arrangement_at_event: 'REMOTE', community_id_at_event: 'community-04',
  })
  put('engagement_events', {
    id: 'evt-seed-recognition-01', employee_id: alex.id, guild_id: null, event_type: 'RECOGNITION_GIVEN', source_module: 'Recognition',
    related_entity_type: 'recognition', related_entity_id: 'recognition-daniel', agent_action_id: null, source_action_key: null,
    dedupe_key: 'seed-recognition-01', occurred_at: ago(29), outcome: 'Recorded', execution_mode: 'MOCK_ADAPTER', provenance: 'SEEDED_HISTORY',
    meaningful: false, work_arrangement_at_event: 'REMOTE', community_id_at_event: 'community-04',
  })
  put('notifications', {
    id: 'notification-seed-1', employee_id: alex.id, notification_type: 'EVENT', title: 'Tech Talk starts Friday',
    detail: 'AI & Generative AI Guild · 3:00 PM', related_path: '/events', source_event_id: null, created_at: ago(1), read_at: null,
  })
  put('notifications', {
    id: 'notification-seed-2', employee_id: alex.id, notification_type: 'ACHIEVEMENT', title: 'You unlocked Curious Explorer',
    detail: 'View your achievement collection', related_path: '/achievements', source_event_id: null, created_at: ago(2), read_at: null,
  })

  seedMore({ db, put, ago, ahead, now })

  return db.tables
}
