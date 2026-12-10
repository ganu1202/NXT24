import { categoryCode, fetchBridged, request } from "./apiBridge";

export type ExecutionMode ="Local" | "Mock" | "Mock Adapter" | "Preview";

export type EngagementEvent = {
  id: string;
  employeeId: string;
  type: string;
  source: string;
  relatedEntityId: string;
  guildId?: string;
  timestamp: string;
  outcome: string;
  executionMode: ExecutionMode;
  synthetic: boolean;
  meaningful: boolean;
  sourceActionId?: string;
  provenance?:
    | "Seeded historical sample"
    | "Live prototype interaction"
    | "Mock external transaction";
};

export type XpTransaction = {
  id: string;
  businessKey: string;
  employeeId: string;
  guildId: string;
  sourceActivityId: string;
  eventType: string;
  amount: number;
  reason: string;
  timestamp: string;
  eligibilityRule: string;
  verificationStatus: "Verified" | "Pending";
  synthetic: boolean;
};

export type AgentAction = {
  id: string;
  type: string;
  employeeId: string;
  source: string;
  targetEntityId: string;
  guildId?: string;
  parameters: Record<string, unknown>;
  approvalRequired: boolean;
  executionMode: ExecutionMode;
  status:
    | "Recommended"
    | "Proposed"
    | "Awaiting Approval"
    | "Approved"
    | "Executing"
    | "Completed"
    | "Failed"
    | "Declined"
    | "Cancelled"
    | "Dependency Skipped";
  createdAt: string;
  completedAt?: string;
  message?: string;
};

export type NotificationRecord = {
  id: string;
  type: string;
  title: string;
  detail: string;
  relatedPath: string;
  createdAt: string;
  read: boolean;
};

export type PrototypeState = {
  activePersonaId: string;
  membershipIds: string[];
  registeredEventIds: string[];
  eventRegistrations: Record<string, "Registered" | "Attended" | "Not Attended" | "Cancelled">;
  interests: string[];
  skills: string[];
  profile: {
    introduction: string;
    learningAspirations: string;
    participationMode: string;
    availability: string;
    mentorDiscovery: boolean;
    matchingConsent: boolean;
    achievementVisibility: boolean;
    leaderboardVisibility: boolean;
    aiPersonalisation: boolean;
  };
  proposals: { id: string; name: string; category: string; status: string }[];
  interestedTopicIds: string[];
  skippedTopicIds: string[];
  enrolments: {
    id: string;
    employeeId: string;
    courseId: string;
    guildId: string;
    status: "Enrolled" | "Completed";
    enrolledAt: string;
    completedAt?: string;
  }[];
  completedLessonIds: string[];
  quizAttempts: {
    id: string;
    quizId: string;
    score: number;
    passed: boolean;
    answers: Record<string, string[]>;
    timestamp: string;
  }[];
  xpTransactions: XpTransaction[];
  unlockedAchievementIds: string[];
  recognitions: {
    id: string;
    senderId: string;
    recipientId: string;
    message: string;
    category: string;
    guildId?: string;
    visibility: string;
    timestamp: string;
  }[];
  appreciationAllowance: number;
  formDrafts: Record<string, Record<string, unknown>>;
  formStatuses: Record<string, string>;
  formReceipts: { id: string; formId: string; confirmationId: string; timestamp: string }[];
  introductions: {
    id: string;
    requesterId: string;
    recipientId: string;
    topic: string;
    message: string;
    status: string;
    timestamp: string;
  }[];
  challengeRecords: Record<
    string,
    { status: string; title?: string; description?: string; link?: string }
  >;
  projectRequests: {
    id: string;
    projectId: string;
    employeeId: string;
    status: string;
    timestamp: string;
  }[];
  mentorshipRequests: {
    id: string;
    mentorId: string;
    employeeId: string;
    objective: string;
    status: string;
    timestamp: string;
  }[];
  publishedQuestions: {
    id: string;
    title: string;
    description: string;
    tags: string[];
    authorId: string;
    timestamp: string;
  }[];
  publishedAnswers: {
    id: string;
    questionId: string;
    text: string;
    authorId: string;
    accepted: boolean;
    timestamp: string;
  }[];
  votes: string[];
  bookmarkedResourceIds: string[];
  pollVotes: Record<string, string>;
  agentActions: AgentAction[];
  notifications: NotificationRecord[];
  events: EngagementEvent[];
};

export const CHANGE_EVENT = "growsphere-state-change";

// Sends a change to the schema-shaped API, then reloads the API-backed parts of the state
// so the page shows what the server really stored (and undoes a change the server refused).
let refreshTimer: ReturnType<typeof setTimeout> | undefined;
export function syncApi(send: () => Promise<unknown>) {
  if (typeof window === "undefined") return;
  void send()
    .catch(() => undefined)
    .finally(() => {
      clearTimeout(refreshTimer);
      refreshTimer = setTimeout(() => {
        fetchBridged()
          .then((bridged) => {
            state = { ...state, ...bridged };
            window.dispatchEvent(new CustomEvent(CHANGE_EVENT));
          })
          .catch(() => undefined);
      }, 250);
    });
}
const initialMemberships = ["guild-ai-generative-ai", "guild-photography", "guild-badminton"];

const seedXp: XpTransaction[] = [
  {
    id: "xp-seed-ai-baseline",
    businessKey: "seed-ai-baseline",
    employeeId: "emp-alex-morgan",
    guildId: "guild-ai-generative-ai",
    sourceActivityId: "historical-participation",
    eventType: "SEEDED_HISTORY",
    amount: 580,
    reason: "Seeded historical participation",
    timestamp: "2024-11-20T10:00:00.000Z",
    eligibilityRule: "Seeded sample history",
    verificationStatus: "Verified",
    synthetic: true,
  },
  {
    id: "xp-seed-ai-course",
    businessKey: "seed-course-prompt",
    employeeId: "emp-alex-morgan",
    guildId: "guild-ai-generative-ai",
    sourceActivityId: "course-prompt-foundations",
    eventType: "COURSE_COMPLETED",
    amount: 180,
    reason: "Completed Prompt & Context Engineering",
    timestamp: "2024-12-10T09:10:00.000Z",
    eligibilityRule: "Configured course completion",
    verificationStatus: "Verified",
    synthetic: true,
  },
  {
    id: "xp-seed-ai-answer",
    businessKey: "seed-answer-context",
    employeeId: "emp-alex-morgan",
    guildId: "guild-ai-generative-ai",
    sourceActivityId: "answer-context-engineering",
    eventType: "ANSWER_ACCEPTED",
    amount: 40,
    reason: "Accepted knowledge answer",
    timestamp: "2024-12-07T13:00:00.000Z",
    eligibilityRule: "First accepted answer",
    verificationStatus: "Verified",
    synthetic: true,
  },
  {
    id: "xp-seed-ai-event",
    businessKey: "seed-event-multi-agent",
    employeeId: "emp-alex-morgan",
    guildId: "guild-ai-generative-ai",
    sourceActivityId: "event-multi-agent-talk-seed",
    eventType: "ACTIVITY_ATTENDED",
    amount: 20,
    reason: "Verified meetup attendance",
    timestamp: "2024-11-28T15:00:00.000Z",
    eligibilityRule: "Verified demo attendance",
    verificationStatus: "Verified",
    synthetic: true,
  },
  {
    id: "xp-seed-ai-resource",
    businessKey: "seed-resource-mcp",
    employeeId: "emp-alex-morgan",
    guildId: "guild-ai-generative-ai",
    sourceActivityId: "resource-mcp-kit",
    eventType: "RESOURCE_CONTRIBUTED",
    amount: 30,
    reason: "Shared MCP development resource",
    timestamp: "2024-11-24T12:00:00.000Z",
    eligibilityRule: "Verified useful resource",
    verificationStatus: "Verified",
    synthetic: true,
  },
  {
    id: "xp-seed-photo",
    businessKey: "seed-photo-balance",
    employeeId: "emp-alex-morgan",
    guildId: "guild-photography",
    sourceActivityId: "photo-history",
    eventType: "SEEDED_HISTORY",
    amount: 240,
    reason: "Seeded Photography Guild history",
    timestamp: "2024-11-01T10:00:00.000Z",
    eligibilityRule: "Seeded sample history",
    verificationStatus: "Verified",
    synthetic: true,
  },
  {
    id: "xp-seed-badminton",
    businessKey: "seed-badminton-balance",
    employeeId: "emp-alex-morgan",
    guildId: "guild-badminton",
    sourceActivityId: "badminton-history",
    eventType: "SEEDED_HISTORY",
    amount: 420,
    reason: "Seeded Badminton Guild history",
    timestamp: "2024-11-01T10:00:00.000Z",
    eligibilityRule: "Seeded sample history",
    verificationStatus: "Verified",
    synthetic: true,
  },
];

export const initialState: PrototypeState = {
  activePersonaId: "emp-alex-morgan",
  membershipIds: initialMemberships,
  registeredEventIds: ["event-multi-agent-talk", "event-ai-cohort"],
  eventRegistrations: { "event-multi-agent-talk": "Registered", "event-ai-cohort": "Registered" },
  interests: ["Generative AI", "Cloud Computing", "Photography", "Badminton"],
  skills: ["TypeScript", "React", "Cloud architecture", "Prompt engineering", "API design"],
  profile: {
    introduction:
      "I’m a software engineer curious about practical AI, thoughtful cloud architecture and the human side of building great technology.",
    learningAspirations: "Build reliable agentic systems and grow through collaborative learning.",
    participationMode: "Virtual-first",
    availability: "Up to 2 hours per week",
    mentorDiscovery: true,
    matchingConsent: true,
    achievementVisibility: true,
    leaderboardVisibility: true,
    aiPersonalisation: true,
  },
  proposals: [],
  interestedTopicIds: [],
  skippedTopicIds: [],
  enrolments: [
    {
      id: "enrolment-agentic-ai",
      employeeId: "emp-alex-morgan",
      courseId: "course-agentic-ai",
      guildId: "guild-ai-generative-ai",
      status: "Enrolled",
      enrolledAt: "2024-11-18T09:00:00.000Z",
    },
  ],
  completedLessonIds: ["lesson-0-0", "lesson-0-1", "lesson-1-0", "lesson-1-1"],
  quizAttempts: [],
  xpTransactions: seedXp,
  unlockedAchievementIds: ["ach-curious", "ach-knowledge", "ach-team"],
  recognitions: [
    {
      id: "recognition-seed-priya",
      senderId: "emp-priya-sharma",
      recipientId: "emp-alex-morgan",
      message:
        "Alex made our first agent prototype feel achievable and brought everyone into the learning.",
      category: "Knowledge Sharing",
      guildId: "guild-ai-generative-ai",
      visibility: "Visible in Guild",
      timestamp: "2024-12-11T13:40:00.000Z",
    },
  ],
  appreciationAllowance: 3,
  formDrafts: {},
  formStatuses: { "annual-engagement-survey": "Pending" },
  formReceipts: [],
  introductions: [],
  challengeRecords: {},
  projectRequests: [],
  mentorshipRequests: [],
  publishedQuestions: [],
  publishedAnswers: [],
  votes: [],
  bookmarkedResourceIds: [],
  pollVotes: {},
  agentActions: [],
  notifications: [
    {
      id: "notification-seed-1",
      type: "EVENT",
      title: "Tech Talk starts Friday",
      detail: "AI & Generative AI Guild · 3:00 PM",
      relatedPath: "/events",
      createdAt: "2024-12-12T08:00:00.000Z",
      read: false,
    },
    {
      id: "notification-seed-2",
      type: "ACHIEVEMENT",
      title: "You unlocked Curious Explorer",
      detail: "View your achievement collection",
      relatedPath: "/achievements",
      createdAt: "2024-12-11T11:00:00.000Z",
      read: false,
    },
  ],
  events: [
    {
      id: "evt-seed-learning-01",
      employeeId: "emp-alex-morgan",
      type: "LEARNING_COMPLETED",
      source: "Guild Learning",
      relatedEntityId: "course-prompt-foundations",
      guildId: "guild-ai-generative-ai",
      timestamp: "2024-12-10T09:10:00.000Z",
      outcome: "Completed",
      executionMode: "Local",
      synthetic: true,
      meaningful: true,
      provenance: "Seeded historical sample",
    },
    {
      id: "evt-seed-recognition-01",
      employeeId: "emp-alex-morgan",
      type: "RECOGNITION_GIVEN",
      source: "Recognition",
      relatedEntityId: "recognition-daniel",
      timestamp: "2024-12-11T13:40:00.000Z",
      outcome: "Recorded",
      executionMode: "Mock",
      synthetic: true,
      meaningful: true,
      provenance: "Seeded historical sample",
    },
  ],
};

export function hydrateState(saved: Partial<PrototypeState>): PrototypeState {
  return {
    ...initialState,
    ...saved,
    profile: { ...initialState.profile, ...(saved.profile || {}) },
    eventRegistrations: { ...initialState.eventRegistrations, ...(saved.eventRegistrations || {}) },
    formStatuses: { ...initialState.formStatuses, ...(saved.formStatuses || {}) },
  };
}

let state: PrototypeState = initialState;

// Where saved changes go. In the browser this is the /api/state endpoint; on the
// server (see src/server/db.ts) it is the JSON file.
let persist: ((next: PrototypeState) => void) | null = null;
let pushTimer: ReturnType<typeof setTimeout> | undefined;

function pushToApi(next: PrototypeState) {
  clearTimeout(pushTimer);
  pushTimer = setTimeout(() => {
    void fetch("/api/state", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(next),
    }).catch(() => undefined);
  }, 150);
}

if (typeof window !== "undefined") persist = pushToApi;

function save(next: PrototypeState) {
  state = next;
  persist?.(next);
  if (typeof window !== "undefined") window.dispatchEvent(new CustomEvent(CHANGE_EVENT));
}

export function createEvent(
  type: string,
  source: string,
  relatedEntityId: string,
  options: Partial<EngagementEvent> = {},
): EngagementEvent {
  return {
    id: `evt-${type.toLowerCase()}-${relatedEntityId}-${Date.now()}`,
    employeeId: state.activePersonaId,
    type,
    source,
    relatedEntityId,
    timestamp: new Date().toISOString(),
    outcome: "Completed",
    executionMode: "Local",
    synthetic: false,
    meaningful: false,
    provenance: "Live prototype interaction",
    ...options,
  };
}

export function createNotification(
  type: string,
  title: string,
  detail: string,
  relatedPath: string,
): NotificationRecord {
  return {
    id: `notification-${Date.now()}-${type}`,
    type,
    title,
    detail,
    relatedPath,
    createdAt: new Date().toISOString(),
    read: false,
  };
}

export const prototypeStore = {
  get: () => state,
  update(updater: (current: PrototypeState) => PrototypeState) {
    save(updater(state));
  },
  reset() {
    syncApi(() => request("POST", "/dev/reset-db"));
    save(structuredClone(initialState));
  },
  /** Load the saved state from the API (browser). */
  async load() {
    const response = await fetch("/api/state", { cache: "no-store" });
    if (!response.ok) throw new Error("Could not load state");
    state = hydrateState(await response.json());
    // Memberships, registrations, profile, notifications, XP and events come from the schema-shaped API.
    try {
      state = { ...state, ...(await fetchBridged()) };
    } catch {
      // API tables unreachable: keep the saved state
    }
    window.dispatchEvent(new CustomEvent(CHANGE_EVENT));
  },
  /** Server only: use this state without saving it. */
  replace(next: PrototypeState) {
    state = next;
  },
  /** Server only: where to save every change. */
  setPersist(handler: ((next: PrototypeState) => void) | null) {
    persist = handler;
  },
  setPersona(employeeId: string) {
    save({ ...state, activePersonaId: employeeId });
  },
  joinGuild(guildId: string) {
    if (state.membershipIds.includes(guildId)) return false;
    syncApi(() => request("POST", `/guilds/${guildId}/memberships`));
    save({
      ...state,
      membershipIds: [...state.membershipIds, guildId],
      events: [
        createEvent("GUILD_JOINED", "Guilds", guildId, { guildId, outcome: "Success" }),
        ...state.events,
      ],
      notifications: [
        createNotification(
          "GUILD",
          "Guild membership confirmed",
          `Welcome to your new Guild. Your next opportunity is waiting.`,
          `/guilds/${guildId}/overview`,
        ),
        ...state.notifications,
      ],
    });
    return true;
  },
  leaveGuild(guildId: string) {
    if (!state.membershipIds.includes(guildId)) return false;
    syncApi(() => request("DELETE", `/guilds/${guildId}/memberships/me`));
    save({
      ...state,
      membershipIds: state.membershipIds.filter((id) => id !== guildId),
      events: [
        createEvent("GUILD_LEFT", "Guilds", guildId, { guildId, outcome: "Left" }),
        ...state.events,
      ],
    });
    return true;
  },
  registerEvent(eventId: string, guildId?: string) {
    if (state.eventRegistrations[eventId] === "Registered") return false;
    syncApi(() => request("POST", `/activities/${eventId}/registrations`));
    save({
      ...state,
      registeredEventIds: [...new Set([...state.registeredEventIds, eventId])],
      eventRegistrations: { ...state.eventRegistrations, [eventId]: "Registered" },
      events: [
        createEvent("ACTIVITY_REGISTERED", "Events", eventId, {
          guildId,
          outcome: "Registered",
          meaningful: false,
        }),
        ...state.events,
      ],
      notifications: [
        createNotification(
          "EVENT",
          "Event registration confirmed",
          "Registration is confirmed. Attendance has not been recorded.",
          `/events/${eventId}`,
        ),
        ...state.notifications,
      ],
    });
    return true;
  },
  cancelEvent(eventId: string) {
    if (state.eventRegistrations[eventId] !== "Registered") return false;
    syncApi(() => request("DELETE", `/activities/${eventId}/registrations/me`));
    save({
      ...state,
      registeredEventIds: state.registeredEventIds.filter((id) => id !== eventId),
      eventRegistrations: { ...state.eventRegistrations, [eventId]: "Cancelled" },
      events: [
        createEvent("ACTIVITY_REGISTRATION_CANCELLED", "Events", eventId, { outcome: "Cancelled" }),
        ...state.events,
      ],
    });
    return true;
  },
  addProposal(name: string, category: string) {
    const proposal = { id: `proposal-${Date.now()}`, name, category, status: "Pending Approval" };
    syncApi(() => request("POST", "/guild-proposals", { name, category_code: categoryCode(category) }));
    save({ ...state, proposals: [proposal, ...state.proposals] });
  },
  setInterests(interests: string[]) {
    syncApi(() => request("PATCH", "/me/profile", { interests }));
    save({ ...state, interests });
  },
  setTopic(topicId: string, status: "interested" | "skipped") {
    syncApi(() => request("PUT", `/topics/${topicId}/interest`, { status: status === "interested" ? "INTERESTED" : "SKIPPED" }));
    save({
      ...state,
      interestedTopicIds:
        status === "interested"
          ? [...new Set([...state.interestedTopicIds, topicId])]
          : state.interestedTopicIds.filter((id) => id !== topicId),
      skippedTopicIds:
        status === "skipped"
          ? [...new Set([...state.skippedTopicIds, topicId])]
          : state.skippedTopicIds.filter((id) => id !== topicId),
    });
  },
  recordAgentAction(type: string, relatedEntityId: string, outcome: string) {
    save({
      ...state,
      events: [
        createEvent(type, "AI Copilot", relatedEntityId, {
          outcome,
          executionMode: "Mock Adapter",
          meaningful: type === "AGENT_ACTION_COMPLETED",
          provenance: "Mock external transaction",
        }),
        ...state.events,
      ],
    });
  },
  markNotification(id: string) {
    syncApi(() => request("POST", `/me/notifications/${id}/read`));
    save({
      ...state,
      notifications: state.notifications.map((item) =>
        item.id === id ? { ...item, read: true } : item,
      ),
    });
  },
  markAllNotifications() {
    syncApi(() => request("POST", "/me/notifications/read-all"));
    save({ ...state, notifications: state.notifications.map((item) => ({ ...item, read: true })) });
  },
};
