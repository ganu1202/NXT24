// Purpose: synthetic demo data only (no real employees). Dates are built relative to "now" so the
// demo always has upcoming events, whenever it is run.
import type { Employee, Guild, GuildEvent, Membership } from './types'

const open = { showOnLeaderboard: true, showInMemberList: true, showLocation: true, showInterests: true }

function person(id: string, displayName: string, location: string, timeZone: string, workMode: Employee['workMode'], interests: string[]): Employee {
  return { id, displayName, location, timeZone, workMode, interests, privacy: { ...open } }
}

// The six demo personas map to "emp-<workMode>-<role>" (see sessionStore).
export const seedEmployees: Employee[] = [
  person('emp-remote-member', 'Avery Lin', 'Remote — Pune', 'Asia/Kolkata', 'remote', ['ai', 'data', 'running', 'photography']),
  person('emp-remote-captain', 'Jordan Mehta', 'Remote — Manchester', 'Europe/London', 'remote', ['ai', 'leadership', 'chess']),
  person('emp-remote-evaluator', 'Sam Okafor', 'Remote — Lagos', 'Africa/Lagos', 'remote', ['cybersecurity', 'ai', 'writing']),
  person('emp-office-member', 'Riya Kapoor', 'Office — Mumbai', 'Asia/Kolkata', 'office', ['badminton', 'commerce', 'board-games']),
  person('emp-office-captain', 'Chris Novak', 'Office — New York', 'America/New_York', 'office', ['running', 'sustainability', 'leadership']),
  person('emp-office-evaluator', 'Mei Tan', 'Office — Singapore', 'Asia/Singapore', 'office', ['photography', 'writing', 'volunteering']),
  person('emp-ext-01', 'Taylor Brooks', 'Remote — Austin', 'America/Chicago', 'remote', ['ai', 'data']),
  person('emp-ext-02', 'Noor Haddad', 'Office — Dubai', 'Asia/Dubai', 'office', ['chess', 'esports']),
  person('emp-ext-03', 'Leo Fischer', 'Remote — Berlin', 'Europe/Berlin', 'remote', ['running', 'volunteering']),
  person('emp-ext-04', 'Ana Souza', 'Office — São Paulo', 'America/Sao_Paulo', 'office', ['photography', 'music']),
]

const seedTime = '2026-01-05T09:00:00Z'

// "Global" means anyone can take part from anywhere; extra entries are local chapters.
function guild(order: number, id: string, name: string, category: Guild['category'], purpose: string, tags: string[], captainId?: string, chapters = ['Global'], coCaptainId?: string): Guild {
  return { id, name, category, purpose, tags, chapters, captainId, coCaptainId, createdAt: seedTime, source: 'seed', order }
}

export const seedGuilds: Guild[] = [
  guild(0, 'guild-ai', 'AI Guild', 'tech', 'Learn, build and share practical AI, from prompt basics to production patterns.', ['ai', 'data', 'ml'], 'emp-remote-captain', ['Global', 'Pune', 'London'], 'emp-ext-01'),
  guild(1, 'guild-cyber', 'Cybersecurity Guild', 'tech', 'Secure-by-default habits, safe labs and threat-modelling practice.', ['cybersecurity', 'security']),
  guild(2, 'guild-commerce', 'Commerce Guild', 'professional', 'Share how commerce platforms, analytics and CX fit together.', ['commerce', 'analytics']),
  guild(3, 'guild-leadership', 'Leadership Guild', 'professional', 'Peer circles for new and aspiring leads, with mentoring.', ['leadership', 'mentoring']),
  guild(4, 'guild-running', 'Running Guild', 'sports', 'Run solo or together, log kilometres and join virtual races.', ['running', 'fitness'], 'emp-office-captain', ['Global', 'Pune', 'New York'], 'emp-ext-03'),
  guild(5, 'guild-badminton', 'Badminton Guild', 'sports', 'Friendly local games and coaching sessions.', ['badminton', 'fitness'], undefined, ['Mumbai']),
  guild(6, 'guild-photo', 'Photography Guild', 'creative', 'Weekly photo prompts, critique circles and photo walks.', ['photography', 'art'], undefined, ['Global', 'Singapore']),
  guild(7, 'guild-writing', 'Writing Guild', 'creative', 'Short writing challenges and feedback for any skill level.', ['writing', 'storytelling']),
  guild(8, 'guild-chess', 'Chess Guild', 'gaming', 'Online blitz ladders, puzzles and casual rooms.', ['chess', 'strategy']),
  guild(9, 'guild-boardgames', 'Board Games Guild', 'gaming', 'Lunch-time board games and online party games.', ['board-games', 'esports'], undefined, ['Mumbai', 'Singapore']),
  guild(10, 'guild-volunteer', 'Volunteering Guild', 'impact', 'Find and run volunteering drives, in person or remote.', ['volunteering', 'community']),
  guild(11, 'guild-green', 'Sustainability Guild', 'impact', 'Practical green habits at work and at home.', ['sustainability', 'climate']),
]

function member(employeeId: string, guildId: string): Membership {
  return { employeeId, guildId, joinedAt: seedTime }
}

// Avery (the default persona) is in Running only, so the AI Guild shows up as a recommendation.
export const seedMemberships: Membership[] = [
  member('emp-remote-member', 'guild-running'),
  member('emp-remote-captain', 'guild-ai'), member('emp-remote-captain', 'guild-chess'),
  member('emp-remote-evaluator', 'guild-ai'), member('emp-remote-evaluator', 'guild-cyber'),
  member('emp-office-member', 'guild-badminton'), member('emp-office-member', 'guild-commerce'),
  member('emp-office-captain', 'guild-running'), member('emp-office-captain', 'guild-green'),
  member('emp-office-evaluator', 'guild-photo'), member('emp-office-evaluator', 'guild-writing'),
  member('emp-ext-01', 'guild-ai'), member('emp-ext-02', 'guild-chess'), member('emp-ext-03', 'guild-running'),
  member('emp-ext-03', 'guild-volunteer'), member('emp-ext-04', 'guild-photo'),
]

/** Events are relative to `now` so there is always something upcoming. */
export function buildSeedEvents(now: Date): GuildEvent[] {
  const at = (days: number, utcHour: number) => {
    const d = new Date(now)
    d.setUTCDate(d.getUTCDate() + days)
    d.setUTCHours(utcHour, 0, 0, 0)
    return d.toISOString()
  }
  return [
    { id: 'evt-ai-talk', guildId: 'guild-ai', title: 'Tech talk: evaluating LLM answers', startsAt: at(2, 11), timeZone: 'Europe/London', mode: 'online', capacity: 100, rsvps: [] },
    { id: 'evt-run-5k', guildId: 'guild-running', title: 'Virtual 5K — run anywhere this weekend', startsAt: at(3, 6), timeZone: 'Asia/Kolkata', mode: 'online', capacity: 500, rsvps: [] },
    { id: 'evt-photo-walk', guildId: 'guild-photo', title: 'Golden-hour photo walk', startsAt: at(5, 10), timeZone: 'Asia/Singapore', mode: 'in-person', capacity: 15, rsvps: [] },
    { id: 'evt-chess-blitz', guildId: 'guild-chess', title: 'Friday blitz ladder', startsAt: at(1, 13), timeZone: 'Europe/London', mode: 'online', capacity: 64, rsvps: [] },
    { id: 'evt-run-clinic', guildId: 'guild-running', title: 'Form clinic with Q&A (recorded)', startsAt: at(8, 14), timeZone: 'America/New_York', mode: 'hybrid', capacity: 40, rsvps: [] },
  ]
}
