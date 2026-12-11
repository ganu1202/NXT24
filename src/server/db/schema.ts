import type { Row, TableDef } from './engine'
import { moreDefs } from './schema2'

/**
 * Table rules copied from GrowSphere_PostgreSQL_Schema.sql.
 * Slice 1 of the build: identity, guilds, activities, XP, events, notifications.
 * Other tables are added here as their endpoints are built.
 */
const before = (a: unknown, b: unknown) => typeof a === 'string' && typeof b === 'string' && a < b
const present = (v: unknown) => v !== null && v !== undefined

export const MEANINGFUL_EVENT_TYPES = [
  'LEARNING_MODULE_COMPLETED',
  'COURSE_COMPLETED',
  'LEARNING_COMPLETED',
  'QUIZ_PASSED',
  'ACTIVITY_ATTENDED',
  'QUESTION_PUBLISHED',
  'ANSWER_PUBLISHED',
  'ANSWER_ACCEPTED',
  'CHALLENGE_COMPLETED',
  'PROJECT_CONTRIBUTION_RECORDED',
  'RESOURCE_CONTRIBUTED',
] as const

const COUNTED = (r: Row) => r.status === 'ACTIVE' && (r.role_code === 'CAPTAIN' || r.role_code === 'CO_CAPTAIN')

export const defs: Record<string, TableDef> = {
  ...moreDefs,
  // 01 identity
  communities: { pk: ['id'], unique: [['name']], required: ['name'] },
  employees: {
    pk: ['id'],
    unique: [['workday_id']],
    required: ['full_name', 'organisation'],
    enums: { work_arrangement: ['REMOTE', 'HYBRID', 'IN_OFFICE'] },
    fks: [{ cols: ['community_id'], ref: 'communities' }],
  },
  employee_profiles: { pk: ['employee_id'], fks: [{ cols: ['employee_id'], ref: 'employees' }] },
  employee_roles: {
    pk: ['employee_id', 'role_code'],
    enums: { role_code: ['EMPLOYEE', 'PLATFORM_ADMIN', 'BUSINESS_VIEWER', 'DEMO_FACILITATOR'] },
    fks: [{ cols: ['employee_id'], ref: 'employees' }],
  },

  // 02 guilds
  guild_categories: { pk: ['code'], unique: [['name']], required: ['name'] },
  guilds: {
    pk: ['id'],
    unique: [['name']],
    required: ['name', 'category_code', 'status'],
    enums: { status: ['ACTIVE', 'SUSPENDED', 'ARCHIVED'] },
    fks: [
      { cols: ['category_code'], ref: 'guild_categories' },
      { cols: ['created_by'], ref: 'employees' },
    ],
  },
  guild_memberships: {
    pk: ['guild_id', 'employee_id'],
    required: ['role_code', 'status', 'joined_at'],
    enums: { role_code: ['MEMBER', 'CAPTAIN', 'CO_CAPTAIN', 'DRIVER'], status: ['ACTIVE', 'LEFT'] },
    fks: [
      { cols: ['guild_id'], ref: 'guilds' },
      { cols: ['employee_id'], ref: 'employees' },
    ],
    uniqueWhere: [
      { cols: ['guild_id', 'role_code'], where: COUNTED, message: 'A guild has only one captain and one co-captain' },
    ],
    check: (r) => ((r.status === 'LEFT') === present(r.left_at) ? null : 'left_at must be set exactly when status is LEFT'),
  },
  guild_proposals: {
    pk: ['id'],
    required: ['proposed_by', 'name', 'category_code', 'status'],
    enums: { status: ['DRAFT', 'PENDING_APPROVAL', 'APPROVED', 'REJECTED'] },
    fks: [
      { cols: ['proposed_by'], ref: 'employees' },
      { cols: ['category_code'], ref: 'guild_categories' },
      { cols: ['proposed_captain_id'], ref: 'employees' },
      { cols: ['reviewed_by'], ref: 'employees' },
      { cols: ['created_guild_id'], ref: 'guilds' },
    ],
  },
  guild_groups: {
    pk: ['id'],
    unique: [['guild_id', 'name'], ['id', 'guild_id']],
    required: ['guild_id', 'name', 'group_type'],
    enums: { group_type: ['CHAPTER', 'PERMANENT_SQUAD', 'TEMPORARY_SQUAD'] },
    fks: [
      { cols: ['guild_id'], ref: 'guilds' },
      { cols: ['lead_id'], ref: 'employees' },
    ],
  },
  guild_group_members: {
    pk: ['group_id', 'employee_id'],
    fks: [
      { cols: ['group_id', 'guild_id'], ref: 'guild_groups', refCols: ['id', 'guild_id'] },
      { cols: ['guild_id', 'employee_id'], ref: 'guild_memberships' },
    ],
  },

  // 03 activities
  activities: {
    pk: ['id'],
    required: ['title', 'category', 'participation_mode', 'status'],
    enums: {
      participation_mode: ['VIRTUAL', 'HYBRID', 'IN_PERSON'],
      status: ['DRAFT', 'PENDING_APPROVAL', 'PUBLISHED', 'COMPLETED', 'CANCELLED'],
    },
    fks: [
      { cols: ['guild_id'], ref: 'guilds' },
      { cols: ['community_id'], ref: 'communities' },
      { cols: ['created_by'], ref: 'employees' },
      { cols: ['reviewed_by'], ref: 'employees' },
    ],
    check: (r) => {
      if (present(r.guild_id) && present(r.community_id)) return 'An activity belongs to a guild or a community, not both'
      if (present(r.capacity) && !(Number(r.capacity) > 0)) return 'capacity must be above 0'
      if (present(r.starts_at) && present(r.ends_at) && before(r.ends_at, r.starts_at)) return 'ends_at cannot be before starts_at'
      return null
    },
  },
  activity_collaborating_guilds: {
    pk: ['activity_id', 'guild_id'],
    fks: [
      { cols: ['activity_id'], ref: 'activities' },
      { cols: ['guild_id'], ref: 'guilds' },
    ],
  },
  activity_registrations: {
    pk: ['activity_id', 'employee_id'],
    required: ['status', 'registered_at'],
    enums: { status: ['REGISTERED', 'ATTENDED', 'NOT_ATTENDED', 'CANCELLED'] },
    fks: [
      { cols: ['activity_id'], ref: 'activities' },
      { cols: ['employee_id'], ref: 'employees' },
      { cols: ['verified_by'], ref: 'employees' },
      { cols: ['xp_guild_id'], ref: 'guilds' },
    ],
    check: (r) =>
      r.status !== 'ATTENDED' || (present(r.attended_at) && present(r.verified_by))
        ? null
        : 'ATTENDED needs attended_at and verified_by',
  },

  // 11 XP, events, notifications
  xp_levels: { pk: ['name'], unique: [['min_xp']] },
  xp_rules: { pk: ['code'], required: ['event_type', 'amount'], check: (r) => (Number(r.amount) >= 0 ? null : 'amount cannot be negative') },
  xp_transactions: {
    pk: ['id'],
    unique: [['employee_id', 'business_key']],
    required: ['employee_id', 'guild_id', 'business_key', 'source_activity_id', 'event_type', 'amount', 'reason', 'verification_status'],
    enums: { verification_status: ['VERIFIED', 'PENDING', 'REJECTED'] },
    fks: [
      { cols: ['employee_id'], ref: 'employees' },
      { cols: ['guild_id'], ref: 'guilds' },
      { cols: ['rule_code'], ref: 'xp_rules' },
      { cols: ['source_event_id'], ref: 'engagement_events' },
    ],
    check: (r) => (Number(r.amount) !== 0 ? null : 'amount cannot be 0'),
  },
  engagement_events: {
    pk: ['id'],
    unique: [['dedupe_key']],
    required: ['employee_id', 'event_type', 'source_module', 'dedupe_key', 'occurred_at', 'outcome', 'execution_mode', 'provenance'],
    enums: {
      execution_mode: ['LOCAL', 'MOCK_ADAPTER', 'PREVIEW'],
      provenance: ['SEEDED_HISTORY', 'LIVE_PROTOTYPE', 'MOCK_EXTERNAL_TRANSACTION'],
    },
    fks: [
      { cols: ['employee_id'], ref: 'employees' },
      { cols: ['guild_id'], ref: 'guilds' },
      { cols: ['community_id_at_event'], ref: 'communities' },
      { cols: ['agent_action_id'], ref: 'agent_actions' },
    ],
    check: (r) =>
      !r.meaningful || (r.execution_mode === 'LOCAL' && (MEANINGFUL_EVENT_TYPES as readonly string[]).includes(String(r.event_type)))
        ? null
        : 'Only LOCAL events of a countable type can be meaningful',
  },
  notifications: {
    pk: ['id'],
    required: ['employee_id', 'notification_type', 'title'],
    fks: [{ cols: ['employee_id'], ref: 'employees' }],
  },
}
