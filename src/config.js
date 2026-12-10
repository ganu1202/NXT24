// @ts-check
// Purpose: every tunable number from the spec in one place. The spec marks these values as
// illustrative (not approved HR/Finance policy), so they live here and nowhere else.

/** @typedef {'tech'|'professional'|'sports'|'creative'|'gaming'|'impact'} CategoryId */

/** Fixed order matters: it is the row order of the 3D office. */
export const categories = /** @type {const} */ ([
  { id: 'tech', label: 'Technology & Engineering', colorVar: '--g-guild-tech' },
  { id: 'professional', label: 'Professional & Business', colorVar: '--g-guild-professional' },
  { id: 'sports', label: 'Sports & Fitness', colorVar: '--g-guild-sports' },
  { id: 'creative', label: 'Creative & Cultural', colorVar: '--g-guild-creative' },
  { id: 'gaming', label: 'Gaming & Recreation', colorVar: '--g-guild-gaming' },
  { id: 'impact', label: 'Social Impact & Lifestyle', colorVar: '--g-guild-impact' },
])

/** How often the app re-reads data/guild-requests.json (ms). */
export const requestPollMs = 4000

/** How long a companion plan waits for approval before it expires (ms). */
export const planApprovalTtlMs = 10 * 60 * 1000

/**
 * XP/RP per verified activity (spec §17). Joining, RSVP and login are deliberately absent:
 * the spec says they never earn points.
 */
export const pointValues = /** @type {const} */ ({
  attendSession: { xp: 20, rp: 5 },
  completeModule: { xp: 30, rp: 5 },
  acceptedAnswer: { xp: 40, rp: 10 },
  completeCohort: { xp: 200, rp: 50 },
  completeChallenge: { xp: 100, rp: 25 },
  winChallenge: { xp: 300, rp: 100 },
  conductWorkshop: { xp: 150, rp: 50 },
  mentorshipMilestone: { xp: 100, rp: 30 },
  completePoc: { xp: 300, rp: 100 },
  peerAppreciation: { xp: 20, rp: 5 },
})

/** Guild-local level names and XP thresholds; labels only, never credentials. */
export const levels = /** @type {const} */ ([
  { name: 'Explorer', minXp: 0 },
  { name: 'Learner', minXp: 100 },
  { name: 'Contributor', minXp: 300 },
  { name: 'Specialist', minXp: 700 },
  { name: 'Champion', minXp: 1500 },
  { name: 'Guild Master', minXp: 3000 },
])

/** Leaderboard windows; "seasonal" is a named date window (a calendar quarter), not a Guild season. */
export const leaderboardWindows = /** @type {const} */ (['monthly', 'quarter', 'lifetime'])

/** Server-side limits for guild request submissions. */
export const requestLimits = /** @type {const} */ ({
  maxBodyBytes: 8 * 1024,
  nameMax: 60,
  purposeMax: 600,
  focusMax: 200,
  activityMax: 120,
  activitiesMax: 8,
  suggestedLeadersMax: 120,
})
