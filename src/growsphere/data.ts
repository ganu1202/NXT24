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

export const employee = {
  id: "emp-alex-morgan",
  name: "Alex Morgan",
  firstName: "Alex",
  initials: "AM",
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
    id: "emp-priya-sharma",
    name: "Priya Sharma",
    role: "AI Engineer",
    arrangement: "Hybrid",
    initials: "PS",
  },
  {
    id: "emp-daniel-williams",
    name: "Daniel Williams",
    role: "Data Architect",
    arrangement: "Remote",
    initials: "DW",
  },
  {
    id: "emp-aisha-khan",
    name: "Aisha Khan",
    role: "Product Designer",
    arrangement: "In-office",
    initials: "AK",
  },
  {
    id: "emp-rohan-mehta",
    name: "Rohan Mehta",
    role: "Software Engineer",
    arrangement: "Hybrid",
    initials: "RM",
  },
  {
    id: "emp-emily-chen",
    name: "Emily Chen",
    role: "Business Analyst",
    arrangement: "Remote",
    initials: "EC",
  },
];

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
    actor: "Priya Sharma",
    initials: "PS",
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
    status: "Future experience · Preview",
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
