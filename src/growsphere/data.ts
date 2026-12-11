export type Guild = {
  id: string;
  name: string;
  shortName: string;
  category: string;
  xp: number;
  level: string;
  progress: number;
  accent: string;
  soft: string;
  icon: string;
  next: string;
};

// Every persona below is keyed to a real row in the backend `employees`
// table (data/tables.json, imported from Postgres) -- the id is the real
// UUID, and name/role are that same employee's real full_name/job_title.
// Using a fictional "emp-*" id here is what breaks every real backend call
// (Nova chat, WhatsApp nudges, anything through GrowSphereBuddy): the
// foreign key on conversations.employee_id has nothing to point at.
export const employee = {
  id: "058b1a5b-b516-4afd-ad55-9d47a5a25d50",
  name: "Matthew Mander",
  firstName: "Matthew",
  initials: "MM",
  role: "Software Engineer",
  organisation: "DGS",
  communityId: "community-04",
  community: "Community 04",
  arrangement: "Remote",
  interests: ["Generative AI", "Cloud Computing", "Photography", "Badminton"],
};

export const employees = [
  employee,
  {
    id: "18e90086-b694-4322-bb3a-341fc91c4840",
    name: "Kamya Bandi",
    role: "Data Scientist",
    arrangement: "Hybrid",
    initials: "KB",
  },
  {
    id: "3c575abc-c6d7-4f63-b681-fa983e2e6cf1",
    name: "Yatan Dua",
    role: "Cloud Architect",
    arrangement: "Remote",
    initials: "YD",
  },
  {
    id: "dd71180c-dc5e-484d-8d48-f6abd0b140e2",
    name: "Xalak Chada",
    role: "UX Designer",
    arrangement: "Hybrid",
    initials: "XC",
  },
  {
    id: "982fae62-c074-4735-af6f-3bff0a9e9ba7",
    name: "Dev Badal",
    role: "Software Engineer",
    arrangement: "Remote",
    initials: "DB",
  },
  {
    id: "b2043d5d-79c3-4a31-81ed-7d5096696a5b",
    name: "Shravya Raja",
    role: "Business Analyst",
    arrangement: "Remote",
    initials: "SR",
  },
];

/** Picks one of the dataset employees at random, for a prefilled demo login. */
export function randomEmployeeId(): string {
  return employees[Math.floor(Math.random() * employees.length)].id;
}

/**
 * The "new joiner" persona on the Settings page, for the Buddy Agent
 * onboarding scenario -- also a real backend employee (not one of the
 * `employees` above), so Nova chat still resolves cleanly for her even
 * though she has no Guild memberships, XP or profile data of her own yet.
 */
export const mayaPatel = {
  id: "2a80e384-35df-4585-967c-77c9f08278df",
  name: "Aishani Khalsa",
  role: "Software Engineer",
  arrangement: "Remote",
  initials: "AK",
};

/** Resolves a persona id (one of `employees`, or the synthetic Maya) to display info. */
export function personaById(id: string) {
  if (id === mayaPatel.id) return mayaPatel;
  return employees.find((e) => e.id === id) ?? employee;
}

/**
 * Makes a real employee (fetched live from /api/employees, which reads the
 * actual imported Postgres data) resolvable by every existing `personaById`
 * caller across the app -- Nova's greeting, Guild pages, the persona
 * switcher -- with zero changes to any of them. The dataset isn't meant to
 * be "the 6 named employees": it's any of the 80 real rows, discovered live.
 */
export function registerLivePersona(person: {
  id: string;
  name: string;
  role: string;
  initials: string;
  arrangement?: string;
}) {
  if (person.id === employee.id || employees.some((e) => e.id === person.id)) return;
  employees.push({
    id: person.id,
    name: person.name,
    role: person.role,
    initials: person.initials,
    arrangement: person.arrangement ?? "Remote",
  });
}

export function initialsOf(fullName: string): string {
  const parts = fullName.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "??";
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
}

export const guilds: Guild[] = [
  {
    id: "guild-ai-generative-ai",
    name: "AI & Generative AI Guild",
    shortName: "AI & Generative AI",
    category: "Technology",
    xp: 850,
    level: "Contributor",
    progress: 72,
    accent: "#635BFF",
    soft: "#EFEDFF",
    icon: "sparkles",
    next: "Tech talk · Friday, 3:00 PM",
  },
  {
    id: "guild-photography",
    name: "Photography Guild",
    shortName: "Photography",
    category: "Creative",
    xp: 240,
    level: "Learner",
    progress: 38,
    accent: "#EC4899",
    soft: "#FDF2F8",
    icon: "camera",
    next: "Photo challenge · 2 days left",
  },
  {
    id: "guild-badminton",
    name: "Badminton Guild",
    shortName: "Badminton",
    category: "Sports",
    xp: 420,
    level: "Learner",
    progress: 55,
    accent: "#10B981",
    soft: "#ECFDF5",
    icon: "activity",
    next: "Open play · Saturday, 9:00 AM",
  },
];

export const guildDirectory = [
  ...guilds,
  { id: "guild-data-engineering", name: "Data Engineering Guild", category: "Technology" },
  { id: "guild-software-engineering", name: "Software Engineering Guild", category: "Technology" },
  { id: "guild-cloud-devops", name: "Cloud & DevOps Guild", category: "Technology" },
  { id: "guild-cybersecurity", name: "Cybersecurity Guild", category: "Technology" },
  { id: "guild-design-ux", name: "Design & UX Guild", category: "Creative" },
  { id: "guild-gaming", name: "Gaming Guild", category: "Recreation" },
  { id: "guild-social-impact", name: "Social Impact Guild", category: "Community" },
];

export const activities = [
  {
    id: "event-multi-agent-talk",
    day: "13",
    month: "DEC",
    title: "Building Multi-Agent Systems",
    source: "AI & Generative AI",
    mode: "Virtual",
    status: "Registered",
  },
  {
    id: "event-photo-deadline",
    day: "15",
    month: "DEC",
    title: "Photography Challenge",
    source: "Photography Guild",
    mode: "Online",
    status: "2 days left",
  },
  {
    id: "event-sports-tournament",
    day: "18",
    month: "DEC",
    title: "Community Sports Tournament",
    source: "Community 04",
    mode: "Pune Office",
    status: "Open",
  },
  {
    id: "event-ai-cohort",
    day: "20",
    month: "DEC",
    title: "AI Guild Learning Cohort",
    source: "AI & Generative AI",
    mode: "Hybrid",
    status: "Registered",
  },
];

export const recommendations = [
  {
    id: "rec-data-guild",
    type: "Guild",
    icon: "database",
    color: "#0EA5E9",
    title: "Join the Data Engineering Guild",
    reason: "Based on your interest in Agentic AI.",
    action: "Explore Guild",
  },
  {
    id: "rec-ai-people",
    type: "People",
    icon: "users",
    color: "#10B981",
    title: "Meet colleagues interested in Generative AI",
    reason: "You share interests with 14 people.",
    action: "Meet people",
  },
  {
    id: "rec-ai-challenge",
    type: "Challenge",
    icon: "trophy",
    color: "#F97316",
    title: "December AI Challenge",
    reason: "Popular with members of your Guild.",
    action: "View challenge",
  },
  {
    id: "rec-poc",
    type: "Project",
    icon: "lightbulb",
    color: "#9333EA",
    title: "Explore an open collaborative POC",
    reason: "Matches your learning interests.",
    action: "View project",
  },
];

export const achievements = [
  { id: "achievement-curious-explorer", name: "Curious Explorer", icon: "compass", tone: "violet" },
  {
    id: "achievement-knowledge-contributor",
    name: "Knowledge Contributor",
    icon: "book",
    tone: "gold",
  },
  { id: "achievement-team-player", name: "Team Player", icon: "users", tone: "green" },
  { id: "achievement-learning-champion", name: "Learning Champion", icon: "award", tone: "blue" },
];

export const feed = [
  {
    id: "feed-priya-course",
    actor: "Kamya Bandi",
    initials: "KB",
    tone: "indigo",
    meta: "AI & Generative AI Guild · 38m",
    text: "completed the Agentic AI Engineering course series.",
    detail: "A brilliant milestone after four weeks of learning with the cohort.",
    icon: "award",
    reactions: 24,
    comments: 6,
  },
  {
    id: "feed-ai-challenge",
    actor: "AI & Generative AI Guild",
    initials: "AI",
    tone: "violet",
    meta: "Announcement · 2h",
    text: "announced its December innovation challenge.",
    detail: "Build a practical AI assistant in a small cross-functional team. Ideas open Friday.",
    icon: "sparkles",
    reactions: 42,
    comments: 11,
  },
  {
    id: "feed-daniel-mentor",
    actor: "Daniel Williams",
    initials: "DW",
    tone: "blue",
    meta: "Recognition · 4h",
    text: "received appreciation for mentoring new Guild members.",
    detail:
      "“Daniel makes complex data concepts feel approachable. Thank you for sharing so generously.”",
    icon: "heart",
    reactions: 31,
    comments: 4,
  },
];

export const searchItems = [
  ...guildDirectory.map((guild) => ({
    id: guild.id,
    title: guild.name,
    type: "Guild",
    path: `/guilds/${guild.id}`,
  })),
  ...employees.map((person) => ({
    id: person.id,
    title: person.name,
    type: person.role,
    path: "/discover",
  })),
  ...activities.map((event) => ({
    id: event.id,
    title: event.title,
    type: "Event",
    path: "/events",
  })),
];

export const routeDetails: Record<
  string,
  { title: string; description: string; status: string; icon: string }
> = {
  "/discover": {
    title: "Discover",
    description: "Explore people, Guilds and opportunities matched to your interests.",
    status: "Coming in Level 2",
    icon: "compass",
  },
  "/guilds": {
    title: "My Guilds",
    description: "Your communities for learning, sharing and building together.",
    status: "Coming in Level 2",
    icon: "layers",
  },
  "/copilot": {
    title: "AI Copilot",
    description: "Your personal workspace for discovery, connection and guided actions.",
    status: "Coming in Level 3",
    icon: "sparkles",
  },
  "/tea": {
    title: "Join for Tea",
    description: "Meaningful conversations with colleagues across DGS.",
    status: "Future experience · Preview",
    icon: "coffee",
  },
  "/games": {
    title: "Game Rooms",
    description: "Take a break, play together and make new connections.",
    status: "Sketch & Guess is live",
    icon: "gamepad",
  },
  "/communities": {
    title: "Communities",
    description: "Stay connected to your DGS community and shared interests.",
    status: "Coming in a future level",
    icon: "users",
  },
  "/events": {
    title: "Events",
    description: "See what is happening around DGS, online and in person.",
    status: "Coming in Level 2",
    icon: "calendar",
  },
  "/profile": {
    title: "My Profile",
    description: "Your interests, contributions and GrowSphere journey.",
    status: "Coming in Level 4",
    icon: "user",
  },
  "/achievements": {
    title: "My Achievements",
    description: "Celebrate milestones from your Guild participation and learning.",
    status: "Coming in Level 4",
    icon: "award",
  },
  "/rewards": {
    title: "My Rewards",
    description: "Guild-level Reward Points and future redemption opportunities.",
    status: "Redemption not available in MVP",
    icon: "gift",
  },
  "/insights": {
    title: "Engagement Insights",
    description: "Aggregate participation trends for authorised demo roles.",
    status: "Demo role · Coming in Level 4",
    icon: "chart",
  },
  "/settings": {
    title: "Settings",
    description: "Manage your GrowSphere preferences and experience.",
    status: "Coming in Level 4",
    icon: "settings",
  },
};
