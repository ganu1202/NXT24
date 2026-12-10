// Purpose: every route in one place. Next.js maps folders under src/app to URLs; this file is
// the typed list of those URLs, so links and navigation never hand-build paths.

export const workspaceTabs = [
  'overview',
  'community',
  'learning',
  'activities',
  'challenges',
  'innovation',
  'achievements',
  'manage',
] as const

export type WorkspaceTab = (typeof workspaceTabs)[number]

export const routes = {
  home: '/',
  discover: '/discover',
  myGuilds: '/my-guilds',
  office: '/office',
  rewards: '/rewards',
  companion: '/companion',
  profile: '/profile',
  requests: '/requests',
  newRequest: '/requests/new',
  reviseRequest: (requestId: string) => `/requests/${requestId}/revise`,
  guild: (guildId: string) => {
    const base = `/guilds/${guildId}`
    return {
      root: base,
      tab: (tab: WorkspaceTab) => `${base}/${tab}`,
      question: (questionId: string) => `${base}/community/questions/${questionId}`,
      course: (courseId: string) => `${base}/learning/${courseId}`,
      module: (courseId: string, moduleId: string) => `${base}/learning/${courseId}/${moduleId}`,
      challenge: (challengeId: string) => `${base}/challenges/${challengeId}`,
    }
  },
} as const
