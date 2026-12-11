
import { randomEmployeeId } from "./data";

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

const initialMemberships = ["guild-ai-generative-ai", "guild-photography", "guild-badminton"];

const seedXp: XpTransaction[] = [
  {
    id: "xp-seed-ai-baseline",
    businessKey: "seed-ai-baseline",
    employeeId: "058b1a5b-b516-4afd-ad55-9d47a5a25d50",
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
    employeeId: "058b1a5b-b516-4afd-ad55-9d47a5a25d50",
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
    employeeId: "058b1a5b-b516-4afd-ad55-9d47a5a25d50",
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
    employeeId: "058b1a5b-b516-4afd-ad55-9d47a5a25d50",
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
    employeeId: "058b1a5b-b516-4afd-ad55-9d47a5a25d50",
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
    employeeId: "058b1a5b-b516-4afd-ad55-9d47a5a25d50",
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
    employeeId: "058b1a5b-b516-4afd-ad55-9d47a5a25d50",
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

// Picked once per browser (and persisted from then on by loadLocal/save below),
// so each demo session gets a different prefilled login from the dataset.
// Stays deterministic ("058b1a5b-b516-4afd-ad55-9d47a5a25d50") outside the browser and under
// Vitest (NODE_ENV=test) so the test suite isn't flaky; real sessions get a
// random prefilled login.
const defaultPersonaId =
  typeof window === "undefined" || process.env.NODE_ENV === "test"
    ? "058b1a5b-b516-4afd-ad55-9d47a5a25d50"
    : randomEmployeeId();

export const initialState: PrototypeState = {
  activePersonaId: defaultPersonaId,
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
      employeeId: "058b1a5b-b516-4afd-ad55-9d47a5a25d50",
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
      senderId: "18e90086-b694-4322-bb3a-341fc91c4840",
      recipientId: "058b1a5b-b516-4afd-ad55-9d47a5a25d50",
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
      employeeId: "058b1a5b-b516-4afd-ad55-9d47a5a25d50",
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
      employeeId: "058b1a5b-b516-4afd-ad55-9d47a5a25d50",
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

// The prototype keeps its state in this browser only: nothing is sent to a server.
// (The API under src/app/api reads and writes the same shape on the server, through setPersist.)
const STORAGE_KEY = "growsphere-level4-state";
const LEGACY_KEY = "growsphere-level2-state";

function loadLocal(): PrototypeState {
  try {
    const saved = localStorage.getItem(STORAGE_KEY) ?? localStorage.getItem(LEGACY_KEY);
    return saved ? hydrateState(JSON.parse(saved)) : initialState;
  } catch {
    return initialState;
  }
}

function saveLocal(next: PrototypeState) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
  } catch {
    // Storage full or blocked: keep the change for this visit only.
  }
}

let state: PrototypeState = typeof window === "undefined" ? initialState : loadLocal();
let liveInitDone = false;

let persist: ((next: PrototypeState) => void) | null = null;

if (typeof window !== "undefined") persist = saveLocal;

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
    save(structuredClone(initialState));
  },
  /** Load the state saved in this browser. */
  async load() {
    state = loadLocal();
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
  /**
   * Swaps the active persona for a random real employee fetched live from
   * /api/employees -- so the prefilled login is never a name baked into
   * the frontend, always someone who actually exists in the backend. Runs
   * on a fresh browser (nothing saved yet) AND whenever the persisted
   * persona isn't a real backend UUID -- e.g. a browser that still has
   * last session's pre-rename "emp-*" id cached, which 500s every backend
   * call with a Postgres foreign-key violation instead of just looking
   * wrong locally. No-ops if already run this session, the saved persona
   * is already a real UUID, or the API isn't reachable (keeps whatever
   * persona is already active in that case).
   */
  async ensureLivePersona() {
    if (liveInitDone || typeof window === "undefined") return;
    liveInitDone = true;
    const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
    if (UUID_RE.test(state.activePersonaId)) return;
    try {
      const { fetchAllEmployees, adoptAsPersona } = await import("./employeeDirectory");
      const all = await fetchAllEmployees();
      if (!all.length) return;
      const pick = all[Math.floor(Math.random() * all.length)];
      adoptAsPersona(pick);
      save({ ...state, activePersonaId: pick.id });
    } catch {
      // Offline or backend not running yet: keep the static fallback persona.
    }
  },
  joinGuild(guildId: string) {
    if (state.membershipIds.includes(guildId)) return false;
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
    save({ ...state, proposals: [proposal, ...state.proposals] });
  },
  setInterests(interests: string[]) {
    save({ ...state, interests });
  },
  setTopic(topicId: string, status: "interested" | "skipped") {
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
    save({
      ...state,
      notifications: state.notifications.map((item) =>
        item.id === id ? { ...item, read: true } : item,
      ),
    });
  },
  markAllNotifications() {
    save({ ...state, notifications: state.notifications.map((item) => ({ ...item, read: true })) });
  },
};
