// Purpose: SIMULATED recommendations. A small transparent scoring rule over synthetic profiles,
// with a templated reason, instead of an LLM; it never joins anything on its own.
import type { Employee, Guild, Membership } from '@/api/types'

export type Recommendation = { guild: Guild; score: number; reason: string }

type RecommendInput = {
  employee: Employee
  guilds: Guild[]
  memberships: Membership[]
  dismissedGuildIds: string[]
  limit?: number
}

export function recommendGuilds({ employee, guilds, memberships, dismissedGuildIds, limit = 3 }: RecommendInput): Recommendation[] {
  const joined = new Set(memberships.filter((m) => m.employeeId === employee.id).map((m) => m.guildId))
  const dismissed = new Set(dismissedGuildIds)
  const interests = new Set(employee.interests)

  return guilds
    .filter((g) => !joined.has(g.id) && !dismissed.has(g.id))
    .map((guild) => {
      const matches = guild.tags.filter((t) => interests.has(t))
      return { guild, matches, score: matches.length * 10 }
    })
    // Only explainable matches are recommended; no hidden signals.
    .filter((r) => r.score > 0)
    .sort((a, b) => b.score - a.score || a.guild.order - b.guild.order)
    .slice(0, limit)
    .map(({ guild, matches, score }) => ({ guild, score, reason: reasonFor(matches, employee.workMode) }))
}

function reasonFor(matches: string[], workMode: Employee['workMode']) {
  const topics = matches.map((m) => m.replace('-', ' ')).join(', ')
  const access = workMode === 'remote' ? ' It is a global Guild, so you can take part fully remotely.' : ''
  return `Matches your interests: ${topics}.${access}`
}
