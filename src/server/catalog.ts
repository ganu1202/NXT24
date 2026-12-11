import * as base from '../growsphere/data'
import * as level2 from '../growsphere/level2Data'
import * as level3 from '../growsphere/level3Data'
import { getLiveMetrics } from '../growsphere/actions'
import type { PrototypeState } from '../growsphere/store'

// Read-only lists, served at GET /api/<name> and GET /api/<name>/<id>.
// The data lives in the growsphere/*Data.ts files for now; move it into a
// database later without changing these URLs.
export const catalog: Record<string, unknown[]> = {
  employees: base.employees,
  guilds: level2.directoryGuilds,
  'my-guild-cards': base.guilds,
  'guild-directory': base.guildDirectory,
  activities: base.activities,
  recommendations: base.recommendations,
  achievements: level2.achievementsCatalog,
  'achievement-highlights': base.achievements,
  feed: base.feed,
  search: base.searchItems,
  events: level2.eventsCatalog,
  communities: level2.communities,
  topics: level2.topics,
  games: level2.games,
  agents: level2.agents,
  conversations: level2.conversations,
  courses: level3.courses,
  curriculum: level3.curriculum,
  questions: level3.guildQuestions,
  challenges: level3.guildChallenges,
  projects: level3.guildProjects,
  resources: level3.guildResources,
  polls: level3.polls,
  mentors: level3.mentors,
  leaderboard: level3.leaderboard,
  'guild-leadership': level3.guildLeadership,
  'guild-members': level3.guildMembers,
  chapters: level3.chapters,
  squads: level3.squads,
  'guild-feed': level3.guildFeed,
}

// Lists that come from the saved state of the signed-in employee.
export const personal: Record<string, (state: PrototypeState) => unknown> = {
  notifications: (s) => s.notifications,
  memberships: (s) => s.membershipIds,
  registrations: (s) => s.eventRegistrations,
  'xp-transactions': (s) => s.xpTransactions,
  recognitions: (s) => s.recognitions,
  enrolments: (s) => s.enrolments,
  proposals: (s) => s.proposals,
  'agent-actions': (s) => s.agentActions,
  'activity-log': (s) => s.events,
  insights: (s) => getLiveMetrics(s),
}

// POST /api/<resource>/<id>/<verb> -> action name, plus how to build its arguments.
export const verbs: Record<
  string,
  (id: string, body: Record<string, unknown>) => { action: string; args: unknown[] }
> = {
  'guilds.join': (id) => ({ action: 'joinGuild', args: [id] }),
  'guilds.leave': (id) => ({ action: 'leaveGuild', args: [id] }),
  'events.register': (id) => ({ action: 'registerEvent', args: [id] }),
  'events.cancel': (id) => ({ action: 'cancelRegistration', args: [id] }),
  'courses.enroll': (id, b) => ({ action: 'enrollCourse', args: [id, b.guildId] }),
  'questions.answer': (id, b) => ({ action: 'publishAnswer', args: [id, b.text, b.guildId] }),
  'questions.vote': (id) => ({ action: 'vote', args: [id] }),
  'challenges.join': (id) => ({ action: 'joinChallenge', args: [id] }),
  'projects.request': (id) => ({ action: 'requestProject', args: [id] }),
  'mentors.request': (id, b) => ({ action: 'requestMentorship', args: [id, b.objective] }),
}
