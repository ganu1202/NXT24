// Join for Tea: sample colleagues, their free times and conversation starters.
// Front end only: nothing here is sent anywhere.
import { topics } from "../level2Data";

export type TeaTopic = (typeof topics)[number];

export type TeaPerson = {
  id: string;
  name: string;
  firstName: string;
  role: string;
  initials: string;
  tone: "indigo" | "violet" | "blue" | "green";
  arrangement: string;
  location: string;
  note: string;
  /** Topic ids this person opted in to. */
  interests: string[];
  /** Weekday (1 = Monday … 5 = Friday) -> start times they are free, on a 30-minute grid. */
  free: Record<number, string[]>;
};

/** You (Alex Morgan): free times this week. */
export const myFreeTimes: Record<number, string[]> = {
  1: ["10:00", "10:30", "14:00", "14:30", "16:00"],
  2: ["09:30", "11:00", "15:00", "15:30", "16:30"],
  3: ["10:00", "13:00", "13:30", "16:00"],
  4: ["11:00", "11:30", "14:30", "15:00", "16:30"],
  5: ["10:00", "10:30", "12:30", "15:00"],
};

export const teaPeople: TeaPerson[] = [
  {
    id: "18e90086-b694-4322-bb3a-341fc91c4840",
    name: "Kamya Bandi",
    firstName: "Kamya",
    role: "Data Scientist",
    initials: "KB",
    tone: "violet",
    arrangement: "Hybrid",
    location: "Pune",
    note: "Happy to compare notes on agents we've actually shipped.",
    interests: ["topic-ai-work", "topic-data-cost", "topic-remote"],
    free: {
      1: ["10:30", "14:00", "16:00"],
      2: ["11:00", "15:30"],
      3: ["13:00"],
      4: ["14:30", "16:30"],
      5: ["10:00"],
    },
  },
  {
    id: "dd71180c-dc5e-484d-8d48-f6abd0b140e2",
    name: "Xalak Chada",
    firstName: "Xalak",
    role: "UX Designer",
    initials: "XC",
    tone: "green",
    arrangement: "Hybrid",
    location: "Bengaluru",
    note: "Always up for talking light, film and street photography.",
    interests: ["topic-photography", "topic-books"],
    free: {
      1: ["14:30"],
      2: ["09:30", "15:00"],
      3: ["10:00", "16:00"],
      4: ["11:30"],
      5: ["12:30", "15:00"],
    },
  },
  {
    id: "3c575abc-c6d7-4f63-b681-fa983e2e6cf1",
    name: "Yatan Dua",
    firstName: "Yatan",
    role: "Cloud Architect",
    initials: "YD",
    tone: "blue",
    arrangement: "Remote",
    location: "Remote",
    note: "I've cut a few pipeline bills in half and enjoy swapping war stories.",
    interests: ["topic-data-cost", "topic-culture", "topic-remote"],
    free: {
      1: ["10:00", "16:00"],
      2: ["15:00"],
      3: ["13:30"],
      4: ["11:00", "15:00"],
      5: [],
    },
  },
  {
    id: "982fae62-c074-4735-af6f-3bff0a9e9ba7",
    name: "Dev Badal",
    firstName: "Dev",
    role: "Software Engineer",
    initials: "DB",
    tone: "indigo",
    arrangement: "Remote",
    location: "Pune",
    note: "Curious how other teams keep code reviews kind and fast.",
    interests: ["topic-culture", "topic-ai-work"],
    free: {
      1: ["14:00"],
      2: ["16:30"],
      3: ["10:00", "16:00"],
      4: ["14:30"],
      5: ["10:30"],
    },
  },
  {
    id: "b2043d5d-79c3-4a31-81ed-7d5096696a5b",
    name: "Shravya Raja",
    firstName: "Shravya",
    role: "Business Analyst",
    initials: "SR",
    tone: "green",
    arrangement: "Remote",
    location: "Remote",
    note: "Reading two novels at once and always looking for the next one.",
    interests: ["topic-books", "topic-remote", "topic-photography"],
    free: {
      1: ["10:30"],
      2: ["09:30", "11:00"],
      3: [],
      4: ["11:30", "16:30"],
      5: ["12:30"],
    },
  },
];

export const conversationStarters: Record<string, string[]> = {
  "topic-ai-work": [
    "Which task would you happily hand to an agent tomorrow?",
    "Where should a human always stay in the loop?",
    "What's one AI tool that surprised you this year?",
  ],
  "topic-photography": [
    "What's the last photo you took that you're proud of?",
    "Golden hour or blue hour?",
    "Which photographer changed how you see?",
  ],
  "topic-culture": [
    "What's one habit that made your team better?",
    "How do you keep code reviews kind and useful?",
    "What does a great first week look like for a new engineer?",
  ],
  "topic-data-cost": [
    "What was the biggest cost surprise in a pipeline you ran?",
    "Batch or streaming for your main workloads?",
    "Which experiment would you try first?",
  ],
  "topic-books": [
    "What are you reading right now?",
    "Which book do you recommend most often?",
    "Fiction or non-fiction this month?",
  ],
  "topic-remote": [
    "What makes a remote meeting actually good?",
    "How do you stay connected to people you never sit near?",
    "What's one ritual your team keeps across time zones?",
  ],
};

export const teaTopic = (id: string) => topics.find((topic) => topic.id === id);
export const teaPerson = (id: string) =>
  teaPeople.find((person) => person.id === id);

/**
 * Colleagues who opted in to the same topic, other than yourself. `excludeId`
 * matters because the demo's prefilled login can be one of the `teaPeople`
 * (e.g. Kamya Bandi) — without it, that person would see themself listed
 * as someone to meet for tea.
 */
export function matchesFor(topicId: string, excludeId?: string) {
  return teaPeople.filter(
    (person) => person.interests.includes(topicId) && person.id !== excludeId,
  );
}

/** The next five working days, starting tomorrow. */
export function upcomingWorkdays(from = new Date()) {
  const days: Date[] = [];
  const day = new Date(from.getFullYear(), from.getMonth(), from.getDate());
  while (days.length < 5) {
    day.setDate(day.getDate() + 1);
    const weekday = day.getDay();
    if (weekday >= 1 && weekday <= 5) days.push(new Date(day));
  }
  return days;
}

export function atTime(day: Date, time: string) {
  const [hours, minutes] = time.split(":").map(Number);
  const start = new Date(day);
  start.setHours(hours, minutes, 0, 0);
  return start;
}

/** Times you and `person` are both free on `day`, minus anything already booked. */
export function sharedTimes(
  person: TeaPerson,
  day: Date,
  booked: string[] = [],
) {
  const weekday = day.getDay();
  const mine = myFreeTimes[weekday] ?? [];
  const theirs = new Set(person.free[weekday] ?? []);
  return mine.filter(
    (time) =>
      theirs.has(time) && !booked.includes(atTime(day, time).toISOString()),
  );
}

export const minutesOf = (topic: TeaTopic) =>
  Number.parseInt(topic.duration, 10) || 30;

export const formatDay = (date: Date) =>
  date.toLocaleDateString([], {
    weekday: "long",
    day: "numeric",
    month: "long",
  });

export const formatTime = (date: Date) =>
  date.toLocaleTimeString([], { hour: "numeric", minute: "2-digit" });

const icsText = (value: string) =>
  value
    .replace(/\\/g, "\\\\")
    .replace(/;/g, "\\;")
    .replace(/,/g, "\\,")
    .replace(/\r?\n/g, "\\n");
const icsDate = (date: Date) =>
  date
    .toISOString()
    .replace(/[-:]/g, "")
    .replace(/\.\d{3}/, "");

/** A calendar file (iCalendar) for one tea, for Outlook, Google or Apple Calendar. */
export function teaCalendarFile(tea: {
  id: string;
  start: string;
  minutes: number;
  title: string;
  description: string;
  location: string;
}) {
  const start = new Date(tea.start);
  const end = new Date(start.getTime() + tea.minutes * 60000);
  return [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//GrowSphere//Join for Tea//EN",
    "CALSCALE:GREGORIAN",
    "BEGIN:VEVENT",
    `UID:${tea.id}@growsphere`,
    `DTSTAMP:${icsDate(new Date())}`,
    `DTSTART:${icsDate(start)}`,
    `DTEND:${icsDate(end)}`,
    `SUMMARY:${icsText(tea.title)}`,
    `DESCRIPTION:${icsText(tea.description)}`,
    `LOCATION:${icsText(tea.location)}`,
    "END:VEVENT",
    "END:VCALENDAR",
    "",
  ].join("\r\n");
}
