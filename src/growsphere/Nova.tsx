"use client";

import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { actions } from "./actions";
import { Icon, navigate } from "./App";
import { directoryGuilds, eventsCatalog } from "./level2Data";
import { courses } from "./level3Data";
import { personaById } from "./data";
import { createEvent, prototypeStore } from "./store";
import { usePrototypeState } from "./usePrototypeState";
import { askAgent } from "./agentClient";
import { NovaSonicSession, DEFAULT_SYSTEM_PROMPT } from "./novaSonicClient";

// Opt-in: when set, voice mode speaks with a real Amazon Nova Sonic voice
// over GrowSphereBuddy/app/NovaVoiceAgent's WebSocket relay instead of the
// browser's local Web Speech API. Unset by default so the prototype keeps
// working with zero extra infrastructure.
const NOVA_SONIC_WS_URL = process.env.NEXT_PUBLIC_NOVA_SONIC_WS_URL || "";

// Names the common female system voices across Chrome, Edge, Safari and
// Android/iOS so the browser's own voice list (no gender flag in the Web
// Speech API) still resolves to one that fits Nova's "consultative HR
// colleague" tone -- warm and measured, not chirpy or robotic. Listed in
// preference order across en-US/en-GB/en-IN: "neerja"/"jenny"/"aria"/"libby"/
// "sonia" are modern neural ("Online"/"Natural") voices and come first;
// "heera"/"zira" are older SAPI5-era voices that sound muffled/nasal on some
// systems, so they're only a last resort here.
const FEMALE_ENGLISH_VOICE_NAMES = [
  "neerja",
  "jenny",
  "aria",
  "libby",
  "sonia",
  "ava",
  "google us english",
  "google uk english female",
  "samantha",
  "jessa",
  "tiffany",
  "allison",
  "susan",
  "nicky",
  "heera",
  "zira",
];

// Locales this list is checked against, in order: US first (the existing
// default), then British and Indian English -- both are commonly described
// as a "consultative"/HR-manager register in the neural voices above.
const ENGLISH_LOCALES = ["en-us", "en-gb", "en-in"];

function pickFemaleUsVoice(): SpeechSynthesisVoice | undefined {
  if (typeof window === "undefined" || !("speechSynthesis" in window)) return undefined;
  // Some browsers/platforms report "en-us" (lowercase) or "en_US" rather than
  // "en-US" -- an exact-match filter silently excludes those, leaving no
  // voice set and the browser falling back to its own default voice, which
  // is where a muffled/"stuffy" sound has come from in practice.
  const all = window.speechSynthesis.getVoices();
  const voices = ENGLISH_LOCALES.flatMap((locale) =>
    all.filter((v) => v.lang.replace("_", "-").toLowerCase() === locale),
  );
  for (const name of FEMALE_ENGLISH_VOICE_NAMES) {
    const match = voices.find((v) => v.name.toLowerCase().includes(name));
    if (match) return match;
  }
  return voices[0];
}

type NovaMode = "closed" | "compact" | "voice" | "expanded" | "minimized";
type VoiceState =
  | "idle"
  | "connecting"
  | "listening"
  | "understanding"
  | "speaking"
  | "muted"
  | "unavailable";
type NovaContext = { label: string; type: string; id?: string };
type NovaCard =
  | { type: "guild"; id: string }
  | { type: "course"; id: string; guildId: string }
  | { type: "event"; id: string }
  | { type: "person"; id: string }
  | { type: "form"; id: string }
  | { type: "support"; id: string };
type PendingAction = {
  type: "join" | "enrol" | "register" | "introduction" | "recognition" | "form";
  targetId: string;
  title: string;
  detail: string;
  secondary?: string;
};
type NovaMessage = {
  id: string;
  role: "employee" | "nova";
  text: string;
  cards?: NovaCard[];
  suggestions?: string[];
  pending?: PendingAction;
  receipt?: string;
};
type Conversation = {
  id: string;
  title: string;
  employeeId: string;
  updatedAt: string;
  messages: NovaMessage[];
};

const NOVA_EVENT = "growsphere-open-nova";
const storageKey = (employeeId: string) => `growsphere-nova-${employeeId}`;

export function openNova(prompt?: string, context?: NovaContext) {
  window.dispatchEvent(
    new CustomEvent(NOVA_EVENT, { detail: { prompt, context } }),
  );
}

function contextForPath(path: string): NovaContext | null {
  const guildId = path.match(/\/guilds\/([^/]+)/)?.[1];
  const guild = directoryGuilds.find((item) => item.id === guildId);
  if (path.includes("/lesson/"))
    return {
      type: "lesson",
      id: path.split("/lesson/")[1],
      label: "Why agents use tools",
    };
  if (path.includes("/learning/")) {
    const courseId = path.match(/\/learning\/([^/?]+)/)?.[1];
    const course = courses.find((item) => item.id === courseId);
    if (course) return { type: "course", id: course.id, label: course.title };
  }
  if (guild)
    return { type: "guild", id: guild.id, label: `${guild.name} Guild` };
  if (path.startsWith("/events")) return { type: "events", label: "Events" };
  if (path.startsWith("/profile"))
    return { type: "profile", label: "Your profile" };
  if (path.startsWith("/achievements"))
    return { type: "achievements", label: "Achievements" };
  return null;
}

function track(type: string, entity = "nova") {
  prototypeStore.update((state) => ({
    ...state,
    events: [
      createEvent(type, "Nova", entity, {
        outcome: "Completed",
        executionMode: "Local",
        meaningful: false,
      }),
      ...state.events,
    ],
  }));
}

export function NovaAvatar({
  size = "medium",
  state = "idle",
}: {
  size?: "inline" | "small" | "medium" | "large";
  state?: VoiceState;
}) {
  return (
    <span
      className={`nova-avatar nova-avatar--${size} nova-avatar--${state}`}
      aria-label={`Nova is ${state}`}
    >
      <i className="nova-orbit nova-orbit--one" />
      <i className="nova-orbit nova-orbit--two" />
      <span className="nova-face">
        <b />
        <b />
        <em />
      </span>
      <span className="nova-glint" />
    </span>
  );
}

function Waveform({
  active,
  output = false,
}: {
  active: boolean;
  output?: boolean;
}) {
  return (
    <span
      className={`nova-waveform ${active ? "active" : ""} ${output ? "output" : ""}`}
    >
      {[0, 1, 2, 3, 4, 5, 6].map((bar) => (
        <i key={bar} style={{ "--wave-index": bar } as React.CSSProperties} />
      ))}
    </span>
  );
}

function IconButton({
  label,
  icon,
  onClick,
  active = false,
}: {
  label: string;
  icon: string;
  onClick: () => void;
  active?: boolean;
}) {
  return (
    <button
      type="button"
      className={`nova-icon-button ${active ? "active" : ""}`}
      aria-label={label}
      title={label}
      onClick={onClick}
    >
      <Icon name={icon} size={18} />
    </button>
  );
}

function ResultCard({
  card,
  onPrompt,
}: {
  card: NovaCard;
  onPrompt: (value: string) => void;
}) {
  const state = usePrototypeState();
  if (card.type === "guild") {
    const guild = directoryGuilds.find((item) => item.id === card.id)!;
    const joined = state.membershipIds.includes(guild.id);
    return (
      <article className="nova-result-card">
        <span className="nova-card-icon">
          <Icon name={guild.icon} size={20} />
        </span>
        <div>
          <small>RECOMMENDED GUILD</small>
          <strong>{guild.name}</strong>
          <p>{guild.description}</p>
          <em>Matches your interest in AI and flexible learning.</em>
          <footer>
            <button onClick={() => navigate(`/guilds/${guild.id}/overview`)}>
              Explore
            </button>
            {!joined && (
              <button onClick={() => onPrompt("Join the AI Guild")}>
                Join
              </button>
            )}
            {joined && <span>Member</span>}
          </footer>
        </div>
      </article>
    );
  }
  if (card.type === "course") {
    const course = courses.find((item) => item.id === card.id)!;
    const enrolled = state.enrolments.some(
      (item) => item.courseId === course.id,
    );
    return (
      <article className="nova-result-card">
        <span className="nova-card-icon course">
          <Icon name="book" size={20} />
        </span>
        <div>
          <small>LEARNING SERIES · {course.level}</small>
          <strong>{course.title}</strong>
          <p>
            {course.lessons} lessons · {course.duration} · Self-paced
          </p>
          <footer>
            <button
              onClick={() =>
                navigate(`/guilds/${card.guildId}/learning/${course.id}`)
              }
            >
              View course
            </button>
            {!enrolled && (
              <button onClick={() => onPrompt("Enrol me in the course")}>
                Enrol
              </button>
            )}
            {enrolled && <span>Enrolled</span>}
          </footer>
        </div>
      </article>
    );
  }
  if (card.type === "event") {
    const event = eventsCatalog.find((item) => item.id === card.id)!;
    const registered = state.registeredEventIds.includes(event.id);
    return (
      <article className="nova-result-card">
        <span className="nova-card-icon event">
          <Icon name="calendar" size={20} />
        </span>
        <div>
          <small>
            {event.mode} · {event.category}
          </small>
          <strong>{event.title}</strong>
          <p>
            {event.date} · {event.time}
          </p>
          <footer>
            <button onClick={() => navigate("/events")}>Details</button>
            {!registered && (
              <button
                onClick={() => onPrompt(`Register me for ${event.title}`)}
              >
                Register
              </button>
            )}
            {registered && <span>Registered</span>}
          </footer>
        </div>
      </article>
    );
  }
  if (card.type === "person") {
    return (
      <article className="nova-result-card nova-person-card">
        <span className="nova-person-avatar">PS</span>
        <div>
          <small>OPTED IN TO MATCHING</small>
          <strong>Kamya Bandi</strong>
          <p>AI Engineer · Agentic AI, MCP · Virtual mentor</p>
          <em>
            Shares your interest in practical AI and works outside your team.
          </em>
          <footer>
            <button onClick={() => navigate("/profile")}>View profile</button>
            <button onClick={() => onPrompt("Introduce me to Priya")}>
              Request introduction
            </button>
          </footer>
        </div>
      </article>
    );
  }
  if (card.type === "form") {
    return (
      <article className="nova-result-card">
        <span className="nova-card-icon form">
          <Icon name="book" size={20} />
        </span>
        <div>
          <small>SAMPLE ORGANISATIONAL FORM</small>
          <strong>Annual Employee Interests & Engagement Survey</strong>
          <p>3 questions · About 3 minutes · Mock submission</p>
          <footer>
            <button onClick={() => onPrompt("Start my pending form")}>
              Complete with Nova
            </button>
          </footer>
        </div>
      </article>
    );
  }
  return (
    <article className="nova-result-card nova-source-card">
      <span className="nova-card-icon">
        <Icon name="shield" size={20} />
      </span>
      <div>
        <small>SYNTHETIC KNOWLEDGE BASE</small>
        <strong>Proposing a new Guild</strong>
        <p>
          Open Discover and choose “Propose a Guild.” This prototype does not
          verify any minimum-participant policy.
        </p>
        <footer>
          <button onClick={() => navigate("/discover")}>Open Discover</button>
        </footer>
      </div>
    </article>
  );
}

function ApprovalCard({
  action,
  onConfirm,
  onCancel,
}: {
  action: PendingAction;
  onConfirm: () => void;
  onCancel: () => void;
}) {
  return (
    <article className="nova-approval-card">
      <span className="nova-approval-icon">
        <Icon name="shield" size={18} />
      </span>
      <div>
        <small>YOUR CONFIRMATION</small>
        <strong>{action.title}</strong>
        <p>{action.detail}</p>
        {action.secondary && <em>{action.secondary}</em>}
        <footer>
          <button onClick={onCancel}>Not now</button>
          <button onClick={onConfirm}>Confirm</button>
        </footer>
      </div>
    </article>
  );
}

function routeRequest(prompt: string): Omit<NovaMessage, "id" | "role"> {
  const value = prompt.toLowerCase();
  if (
    value.includes("new") ||
    value.includes("started") ||
    value.includes("onboard")
  ) {
    return {
      text: "Welcome to DGS. Here’s a simple way to start: explore a community, begin a flexible learning series, meet an opted-in colleague and try a virtual event.",
      cards: [
        { type: "guild", id: "guild-ai-generative-ai" },
        { type: "person", id: "18e90086-b694-4322-bb3a-341fc91c4840" },
        {
          type: "event",
          id: eventsCatalog.find((item) => item.mode === "Virtual")!.id,
        },
      ],
      suggestions: [
        "Join the AI Guild",
        "Show me the learning course",
        "What's happening this week?",
      ],
    };
  }
  if (value.includes("propose") && value.includes("guild")) {
    return {
      text: "You can propose a Guild directly from Discover. I can show you where to begin, but I can’t verify any policy beyond the available sample knowledge.",
      cards: [{ type: "support", id: "propose-guild" }],
      suggestions: ["Open Discover", "Find an existing Guild instead"],
    };
  }
  if (value.includes("form") || value.includes("survey")) {
    if (value.includes("start") || value.includes("complete")) {
      return {
        text: "Let’s do it together. Which professional skills would you most like to develop this year?",
        suggestions: [
          "Generative AI",
          "Cloud Engineering",
          "Leadership",
          "Save for later",
        ],
        pending: {
          type: "form",
          targetId: "annual-engagement-survey",
          title: "Submit your sample survey?",
          detail: "Generative AI · Virtual participation · 1–2 hours weekly",
          secondary:
            "Mock organisational submission. No live Workday or Microsoft system will be contacted.",
        },
      };
    }
    return {
      text: "You have one sample engagement survey waiting. We can go through it together whenever you’re ready.",
      cards: [{ type: "form", id: "annual-engagement-survey" }],
      suggestions: ["Start my pending form", "Not right now"],
    };
  }
  if (
    value.includes("thank") ||
    value.includes("appreciat") ||
    value.includes("recogn")
  ) {
    return {
      text: "Of course. I’ve drafted a short appreciation for Priya. Please review it before it’s published.",
      pending: {
        type: "recognition",
        targetId: "18e90086-b694-4322-bb3a-341fc91c4840",
        title: "Send appreciation to Priya?",
        detail:
          "Thank you for helping me understand practical MCP integrations. Your guidance gave me confidence to keep learning.",
        secondary: "Knowledge Sharing · Visible in AI & Generative AI Guild",
      },
      suggestions: ["Make it warmer", "Not right now"],
    };
  }
  if (
    value.includes("someone") ||
    value.includes("person") ||
    value.includes("priya") ||
    value.includes("introdu")
  ) {
    if (value.includes("introdu")) {
      return {
        text: "I’ve prepared an introduction request. Priya will still need to consent before any connection is made.",
        pending: {
          type: "introduction",
          targetId: "18e90086-b694-4322-bb3a-341fc91c4840",
          title: "Request an introduction to Priya?",
          detail: "Topic: Practical MCP integrations for AI agents",
          secondary: "Virtual conversation · Recipient consent required",
        },
      };
    }
    return {
      text: "I found a colleague outside your team who shares your interest in AI. Priya has also opted in to virtual mentoring.",
      cards: [{ type: "person", id: "18e90086-b694-4322-bb3a-341fc91c4840" }],
      suggestions: ["Introduce me to Priya", "Show another option"],
    };
  }
  if (
    value.includes("event") ||
    value.includes("happening") ||
    value.includes("activit") ||
    value.includes("remote")
  ) {
    const remote = eventsCatalog
      .filter((item) => ["Virtual", "Hybrid"].includes(item.mode))
      .slice(0, 2);
    const selected = remote.find((item) =>
      value.includes(item.title.toLowerCase()),
    );
    if (value.includes("register") && selected) {
      return {
        text: "I can register you locally. Attendance will remain unrecorded until it is independently verified.",
        pending: {
          type: "register",
          targetId: selected.id,
          title: `Register for ${selected.title}?`,
          detail: `${selected.date} · ${selected.time} · ${selected.mode}`,
          secondary: "Calendar scheduling is a mock preview.",
        },
      };
    }
    if (value.includes("register")) {
      const first = remote[0];
      return {
        text: "Here’s the first remote-friendly activity for your confirmation.",
        pending: {
          type: "register",
          targetId: first.id,
          title: `Register for ${first.title}?`,
          detail: `${first.date} · ${first.time} · ${first.mode}`,
          secondary: "Calendar scheduling is a mock preview.",
        },
      };
    }
    return {
      text: "I found two remote-friendly activities this week. I’ve put them here so you can compare the essentials.",
      cards: remote.map((item) => ({ type: "event" as const, id: item.id })),
      suggestions: [
        "Register me for the first one",
        "Only show AI activities",
        "Something under an hour",
      ],
    };
  }
  if (value.includes("join") && value.includes("guild")) {
    return {
      text: "I can add the AI & Generative AI Guild to My Guilds after your confirmation.",
      pending: {
        type: "join",
        targetId: "guild-ai-generative-ai",
        title: "Join AI & Generative AI Guild?",
        detail:
          "Your membership will be added to My Guilds and the Guild workspace.",
      },
    };
  }
  if (value.includes("enrol") || value.includes("course")) {
    if (value.includes("enrol"))
      return {
        text: "The course is members-only. You’re already a Guild member, so it’s ready for your confirmation.",
        pending: {
          type: "enrol",
          targetId: "course-agentic-ai",
          title: "Enrol in Agentic AI Engineering?",
          detail:
            "Self-paced · 10 lessons · Progress will sync with your Guild workspace.",
        },
      };
    return {
      text: "Agentic AI Engineering is a strong next step. It starts with foundations and moves into tools, MCP, RAG and a practical POC.",
      cards: [
        {
          type: "course",
          id: "course-agentic-ai",
          guildId: "guild-ai-generative-ai",
        },
      ],
      suggestions: [
        "Enrol me in the course",
        "Tell me more",
        "Show another option",
      ],
    };
  }
  if (
    value.includes("guild") ||
    value.includes("learn") ||
    value.includes("ai")
  ) {
    return {
      text: "I think the AI & Generative AI Guild would be a great fit. It has a beginner-friendly learning series you can complete at your own pace.",
      cards: [
        { type: "guild", id: "guild-ai-generative-ai" },
        {
          type: "course",
          id: "course-agentic-ai",
          guildId: "guild-ai-generative-ai",
        },
      ],
      suggestions: [
        "Join the AI Guild",
        "Enrol me in the course",
        "Find a virtual meetup",
      ],
    };
  }
  return {
    text: "I’m here to help you discover, connect and grow. You can ask naturally about Guilds, learning, people, activities, forms, workplace information or appreciation.",
    suggestions: [
      "Find something interesting to learn",
      "Help me meet new people",
      "What's happening this week?",
    ],
  };
}

function execute(action: PendingAction) {
  if (action.type === "join") return actions.joinGuild(action.targetId, "Nova");
  if (action.type === "enrol")
    return actions.enrollCourse(action.targetId, "guild-ai-generative-ai");
  if (action.type === "register") return actions.registerEvent(action.targetId);
  if (action.type === "introduction")
    return actions.requestIntroduction(
      action.targetId,
      "Practical MCP integrations for AI agents",
      "Alex is exploring Agentic AI and would value a short conversation about practical MCP integrations.",
    );
  if (action.type === "recognition")
    return actions.submitRecognition({
      recipientId: action.targetId,
      message:
        "Thank you for helping me understand practical MCP integrations. Your guidance gave me confidence to keep learning.",
      category: "Knowledge Sharing",
      guildId: "guild-ai-generative-ai",
      visibility: "Visible in Guild",
    });
  return actions.submitForm(
    action.targetId,
    {
      capabilities: ["Generative AI"],
      participationMode: "Virtual",
      weeklyTime: "1–2 hours",
    },
    ["capabilities", "participationMode", "weeklyTime"],
  );
}

type SpeechResultEvent = {
  resultIndex: number;
  results: ArrayLike<ArrayLike<{ transcript: string }> & { isFinal: boolean }>;
};

type SpeechRecognizer = {
  continuous: boolean;
  interimResults: boolean;
  lang: string;
  onstart: (() => void) | null;
  onresult: ((event: SpeechResultEvent) => void) | null;
  onerror: (() => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
};

type SpeechWindow = {
  SpeechRecognition?: new () => SpeechRecognizer;
  webkitSpeechRecognition?: new () => SpeechRecognizer;
};

export function NovaCompanion({ path }: { path: string }) {
  const prototype = usePrototypeState();
  const employeeId = prototype.activePersonaId;
  const personaName = personaById(employeeId).name.split(" ")[0];
  const [mode, setMode] = useState<NovaMode>("closed");
  const [voice, setVoice] = useState<VoiceState>("idle");
  const [captions, setCaptions] = useState(true);
  const [speaker, setSpeaker] = useState(true);
  const [transcript, setTranscript] = useState("");
  const [draft, setDraft] = useState("");
  const [context, setContext] = useState<NovaContext | null>(() =>
    contextForPath(path),
  );
  const [historyOpen, setHistoryOpen] = useState(false);
  const [tooltip, setTooltip] = useState(
    () => localStorage.getItem("nova-tooltip-dismissed") !== "1",
  );
  const [conversations, setConversations] = useState<Conversation[]>([]);
  const [historyOwner, setHistoryOwner] = useState(employeeId);
  const [currentId, setCurrentId] = useState("");
  // The real backend conversation (src/app/api/conversations) this Nova
  // session is talking to, once askAgent has created one. Separate from
  // `currentId`, which is this component's own local/mock conversation id.
  const [backendConversationId, setBackendConversationId] = useState<string | null>(null);
  const recognitionRef = useRef<{ stop: () => void } | null>(null);
  const novaSonicRef = useRef<NovaSonicSession | null>(null);
  const timelineRef = useRef<HTMLDivElement>(null);
  // speak()'s utterance.onend fires later, after `mode` may have moved on
  // (closed the panel, switched to text) -- a ref gives that callback the
  // mode as of when speech actually ends, not the mode at the time speak()
  // was called.
  const modeRef = useRef(mode);
  useEffect(() => {
    modeRef.current = mode;
  }, [mode]);

  useEffect(() => {
    // Chrome/Edge load the voice list asynchronously; calling this once up
    // front means it's usually populated by the time speak() first runs,
    // rather than falling back to whatever the browser's default voice is.
    if (typeof window !== "undefined" && "speechSynthesis" in window) {
      window.speechSynthesis.getVoices();
    }
  }, []);

  useEffect(() => {
    const stored = localStorage.getItem(storageKey(employeeId));
    const parsed = stored ? (JSON.parse(stored) as Conversation[]) : [];
    setConversations(parsed);
    setCurrentId(parsed[0]?.id || "");
    setHistoryOwner(employeeId);
  }, [employeeId]);

  useEffect(() => {
    if (historyOwner === employeeId && conversations.length)
      localStorage.setItem(
        storageKey(employeeId),
        JSON.stringify(conversations),
      );
  }, [conversations, employeeId, historyOwner]);

  useEffect(() => {
    const next = contextForPath(path);
    if (next) setContext(next);
  }, [path]);

  useEffect(() => {
    const open = (event: Event) => {
      const detail = (
        event as CustomEvent<{ prompt?: string; context?: NovaContext }>
      ).detail;
      setMode("compact");
      setHistoryOpen(false);
      if (detail?.context) setContext(detail.context);
      if (detail?.prompt) window.setTimeout(() => submit(detail.prompt!), 0);
      localStorage.setItem("nova-tooltip-dismissed", "1");
      setTooltip(false);
    };
    window.addEventListener(NOVA_EVENT, open);
    return () => window.removeEventListener(NOVA_EVENT, open);
  });

  useEffect(() => {
    if (!path.startsWith("/copilot")) return;
    const params = new URLSearchParams(path.split("?")[1] || "");
    const prompt =
      params.get("prompt") ||
      sessionStorage.getItem("growsphere-copilot-prompt");
    const label = params.get("context");
    if (label) setContext({ type: "linked", label });
    setMode("expanded");
    if (prompt) {
      window.setTimeout(() => submit(prompt), 0);
      sessionStorage.removeItem("growsphere-copilot-prompt");
    }
  }, [path]);

  const current = conversations.find((item) => item.id === currentId);
  const messages = current?.messages || [];
  const updateConversation = (
    updater: (conversation: Conversation) => Conversation,
  ) => {
    setConversations((items) => {
      const existing = items.find((item) => item.id === currentId);
      if (existing)
        return items.map((item) =>
          item.id === currentId ? updater(item) : item,
        );
      const blank: Conversation = {
        id: `nova-${Date.now()}`,
        title: "New conversation",
        employeeId,
        updatedAt: new Date().toISOString(),
        messages: [],
      };
      const next = updater(blank);
      setCurrentId(next.id);
      return [next, ...items];
    });
  };

  const addMessages = (...nextMessages: NovaMessage[]) => {
    updateConversation((conversation) => ({
      ...conversation,
      title:
        conversation.messages.length === 0
          ? nextMessages
              .find((item) => item.role === "employee")
              ?.text.slice(0, 46) || conversation.title
          : conversation.title,
      updatedAt: new Date().toISOString(),
      messages: [...conversation.messages, ...nextMessages],
    }));
    window.setTimeout(
      () => timelineRef.current?.scrollTo({ top: 99999, behavior: "smooth" }),
      50,
    );
  };

  const speak = (text: string) => {
    if (!speaker || !("speechSynthesis" in window)) return;
    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(text);
    utterance.lang = "en-US";
    const femaleVoice = pickFemaleUsVoice();
    if (femaleVoice) utterance.voice = femaleVoice;
    // Pitch stays at the browser's natural level -- nudging it up exaggerates
    // the muffled/nasal buzz on lower-quality system voices (reported as
    // sounding "like it has a cold"). Rate is eased down slightly from the
    // default instead: a touch slower reads as warmer and more conversational
    // than the brisker, more clipped default pace.
    utterance.rate = 0.95;
    utterance.pitch = 1.0;
    utterance.onstart = () => setVoice("speaking");
    utterance.onend = () => {
      setVoice("idle");
      // In voice mode, keep the conversation hands-free: once Nova finishes
      // talking, start listening again instead of leaving the mic off and
      // making the employee click it for every follow-up.
      if (modeRef.current === "voice") beginListening();
    };
    window.speechSynthesis.speak(utterance);
  };

  const submit = (value = draft) => {
    const clean = value.trim();
    if (!clean) return;
    setDraft("");
    setVoice("understanding");
    if (!currentId) track("NOVA_CONVERSATION_STARTED");
    track("NOVA_TEXT_INTERACTION", context?.id || context?.type || "global");
    const employeeMessage: NovaMessage = {
      id: `employee-${Date.now()}`,
      role: "employee",
      text: clean,
    };
    const respondWithScript = () => {
      const response = routeRequest(clean);
      window.setTimeout(() => {
        const novaMessage: NovaMessage = {
          ...response,
          id: `nova-response-${Date.now()}`,
          role: "nova",
        };
        addMessages(employeeMessage, novaMessage);
        setVoice("idle");
        speak(response.text);
      }, 420);
    };
    // Real agents (guild, activity, auto-routed buddy) answer where the
    // schema has the data for it; everything else falls back to the
    // existing scripted reply so the demo never hard-fails offline.
    askAgent(employeeId, context?.type, clean, backendConversationId)
      .then(({ text, conversationId }) => {
        setBackendConversationId(conversationId);
        const novaMessage: NovaMessage = {
          id: `nova-response-${Date.now()}`,
          role: "nova",
          text,
        };
        addMessages(employeeMessage, novaMessage);
        setVoice("idle");
        speak(text);
      })
      .catch(respondWithScript);
  };

  const confirmAction = (message: NovaMessage) => {
    if (!message.pending) return;
    const agentAction = actions.createAgentAction({
      type: `NOVA_${message.pending.type.toUpperCase()}`,
      targetEntityId: message.pending.targetId,
      source: "Nova",
      executionMode: message.pending.type === "form" ? "Mock Adapter" : "Local",
    });
    actions.updateAgentAction(agentAction.id, "Executing");
    const result = execute(message.pending);
    actions.updateAgentAction(
      agentAction.id,
      result.success ? "Completed" : "Failed",
      result.message,
    );
    updateConversation((conversation) => ({
      ...conversation,
      updatedAt: new Date().toISOString(),
      messages: conversation.messages.map((item) =>
        item.id === message.id
          ? {
              ...item,
              pending: undefined,
              receipt: result.success
                ? result.message
                : `I couldn’t complete that: ${result.message}`,
            }
          : item,
      ),
    }));
    speak(result.message);
  };

  /** Starts (or restarts) speech recognition for the current voice session. */
  const beginListening = () => {
    const SpeechRecognition =
      (window as unknown as SpeechWindow).SpeechRecognition ||
      (window as unknown as SpeechWindow).webkitSpeechRecognition;
    if (!SpeechRecognition) {
      setVoice("unavailable");
      return;
    }
    const recognition = new SpeechRecognition();
    recognition.continuous = false;
    recognition.interimResults = true;
    recognition.lang = "en-GB";
    recognition.onstart = () => setVoice("listening");
    recognition.onresult = (event: SpeechResultEvent) => {
      let words = "";
      for (let index = event.resultIndex; index < event.results.length; index++)
        words += event.results[index][0].transcript;
      setTranscript(words);
      if (event.results[event.results.length - 1].isFinal) {
        setVoice("understanding");
        submit(words);
      }
    };
    recognition.onerror = () => setVoice("unavailable");
    recognition.onend = () =>
      setVoice((value) => (value === "listening" ? "idle" : value));
    recognitionRef.current = recognition;
    recognition.start();
  };

  const startVoice = () => {
    setMode("voice");
    setVoice("connecting");
    track("NOVA_VOICE_SESSION_STARTED");

    if (NOVA_SONIC_WS_URL) {
      // Nova Sonic understands, reasons (via its ask_grow_sphere_buddy tool)
      // and speaks the reply itself, end to end -- unlike the browser path
      // below, this never calls submit()/speak(); it only reports the
      // transcript and reply back here so the chat log stays in sync.
      const person = personaById(employeeId);
      const systemPrompt =
        `${DEFAULT_SYSTEM_PROMPT} You're speaking with ${person.name}, ` +
        `${person.role} (${person.arrangement}). Greet them by their first ` +
        "name once at the very start of the conversation, then drop it unless it's natural to use again.";
      const session = new NovaSonicSession(NOVA_SONIC_WS_URL, employeeId, systemPrompt, {
        onState: setVoice,
        onUserTranscript: (text) => {
          setTranscript(text);
          addMessages({ id: `employee-${Date.now()}`, role: "employee", text });
        },
        onAssistantText: (text) => {
          setTranscript(text);
          addMessages({ id: `nova-response-${Date.now()}`, role: "nova", text });
        },
        onClose: () => setVoice("idle"),
      });
      novaSonicRef.current = session;
      void session.connect();
      return;
    }

    beginListening();
  };

  const endVoice = () => {
    recognitionRef.current?.stop();
    recognitionRef.current = null;
    novaSonicRef.current?.end();
    novaSonicRef.current = null;
    window.speechSynthesis?.cancel();
    setVoice("idle");
    setMode("compact");
    track("NOVA_VOICE_SESSION_ENDED");
  };

  const close = () => {
    recognitionRef.current?.stop();
    novaSonicRef.current?.end();
    novaSonicRef.current = null;
    window.speechSynthesis?.cancel();
    setVoice("idle");
    setMode("closed");
  };

  const newConversation = () => {
    setCurrentId("");
    setHistoryOpen(false);
    setTranscript("");
    setBackendConversationId(null);
  };

  const suggestions = useMemo(() => {
    if (context?.type === "guild")
      return [
        "What should I learn next?",
        "Find a mentor",
        "Help me contribute",
      ];
    if (context?.type === "lesson")
      return [
        "Explain this concept",
        "Give me an example",
        "What should I learn next?",
      ];
    return [
      "Find something interesting to learn",
      "Help me meet new people",
      "What's happening this week?",
      "Do I have any pending forms?",
    ];
  }, [context]);

  if (mode === "closed" || mode === "minimized")
    return (
      <button
        className="nova-minimized"
        onClick={() => {
          setMode("compact");
          setTooltip(false);
          localStorage.setItem("nova-tooltip-dismissed", "1");
        }}
        aria-label="Talk to Nova"
      >
        <NovaAvatar size="small" />
        <span>
          <strong>Nova</strong>
          <small>
            {current?.messages.some((item) => item.pending)
              ? "Waiting for your confirmation"
              : current
                ? "Continue conversation"
                : "Ready to help"}
          </small>
        </span>
        <Icon name="chevron" size={16} />
      </button>
    );

  const status =
    voice === "listening"
      ? "Listening"
      : voice === "speaking"
        ? "Speaking"
        : voice === "understanding"
          ? "Working on it"
          : messages.some((item) => item.pending)
            ? "Waiting for your confirmation"
            : "Ready to help";

  return (
    <section
      className={`nova-window nova-window--${mode}`}
      aria-label="Nova, your GrowSphere companion"
    >
      <header className="nova-header">
        <NovaAvatar size="small" state={voice} />
        <span>
          <strong>Nova</strong>
          <small>{status}</small>
        </span>
        <div>
          <IconButton
            label="Conversation history"
            icon="history"
            onClick={() => setHistoryOpen(!historyOpen)}
            active={historyOpen}
          />
          <IconButton
            label={mode === "expanded" ? "Return to compact" : "Expand Nova"}
            icon={mode === "expanded" ? "minimize" : "expand"}
            onClick={() =>
              setMode(mode === "expanded" ? "compact" : "expanded")
            }
          />
          <IconButton
            label="Minimise Nova"
            icon="minus"
            onClick={() => setMode("minimized")}
          />
          <IconButton label="Close Nova" icon="close" onClick={close} />
        </div>
      </header>

      {historyOpen ? (
        <div className="nova-history">
          <header>
            <span>
              <small>YOUR CONVERSATIONS</small>
              <strong>History</strong>
            </span>
            <button onClick={newConversation}>
              <Icon name="message" size={15} />
              New conversation
            </button>
          </header>
          <label>
            <Icon name="search" size={16} />
            <input placeholder="Search conversations" />
          </label>
          <p>Recent</p>
          {conversations.length ? (
            conversations.map((conversation) => (
              <button
                className={conversation.id === currentId ? "active" : ""}
                key={conversation.id}
                onClick={() => {
                  setCurrentId(conversation.id);
                  setHistoryOpen(false);
                }}
              >
                <Icon name="message" size={16} />
                <span>
                  <strong>{conversation.title}</strong>
                  <small>
                    {conversation.messages.at(-1)?.text.slice(0, 58)} ·{" "}
                    {new Date(conversation.updatedAt).toLocaleDateString()}
                  </small>
                </span>
              </button>
            ))
          ) : (
            <div className="nova-history-empty">
              Your Nova conversations will appear here.
            </div>
          )}
        </div>
      ) : mode === "voice" ? (
        <div className="nova-voice-mode">
          <div className="nova-voice-top">
            <span>Voice conversation</span>
            <button onClick={() => setCaptions(!captions)}>
              <Icon name="message" size={16} />
              Captions {captions ? "on" : "off"}
            </button>
          </div>
          <div className="nova-voice-stage">
            <NovaAvatar size="large" state={voice} />
            <Waveform
              active={voice === "listening" || voice === "speaking"}
              output={voice === "speaking"}
            />
            <strong>
              {voice === "connecting"
                ? "Connecting..."
                : voice === "listening"
                  ? "I’m listening..."
                  : voice === "understanding"
                    ? "Let me think..."
                    : voice === "speaking"
                      ? "Nova is speaking"
                      : voice === "unavailable"
                        ? "Voice isn’t available"
                        : "Ready when you are"}
            </strong>
            {captions && (
              <p>
                {voice === "unavailable"
                  ? "Your browser could not start speech recognition. You can continue through text."
                  : transcript ||
                    "Talk to me naturally. Your transcript will appear here."}
              </p>
            )}
            {voice === "unavailable" && (
              <button onClick={() => setMode("compact")}>
                Continue with text
              </button>
            )}
          </div>
          <div className="nova-voice-controls">
            <IconButton
              label={
                voice === "muted" ? "Unmute microphone" : "Mute microphone"
              }
              icon={voice === "muted" ? "micOff" : "mic"}
              active={voice === "muted"}
              onClick={() => {
                if (voice === "muted") startVoice();
                else {
                  recognitionRef.current?.stop();
                  setVoice("muted");
                }
              }}
            />
            <button
              className="nova-end-voice"
              onClick={endVoice}
              aria-label="End voice session"
            >
              <Icon name="close" size={20} />
            </button>
            <IconButton
              label="Switch to text"
              icon="keyboard"
              onClick={endVoice}
            />
            <IconButton
              label={speaker ? "Mute Nova voice" : "Enable Nova voice"}
              icon={speaker ? "volume" : "volumeOff"}
              active={!speaker}
              onClick={() => {
                setSpeaker(!speaker);
                if (speaker) window.speechSynthesis?.cancel();
              }}
            />
          </div>
          <small className="nova-privacy-note">
            Microphone capture stops when voice mode ends or Nova is closed.
          </small>
        </div>
      ) : (
        <>
          {context && (
            <div className="nova-context-chip">
              <Icon name="compass" size={13} />
              <span>Viewing: {context.label}</span>
              <button
                onClick={() => setContext(null)}
                aria-label="Remove page context"
              >
                <Icon name="close" size={12} />
              </button>
            </div>
          )}
          <div className="nova-timeline" ref={timelineRef}>
            {!messages.length ? (
              <div className="nova-welcome">
                <NovaAvatar size="medium" />
                <small>YOUR GROWSPHERE COMPANION</small>
                <h2>Hey {personaName}!</h2>
                <h3>What would you like to explore today?</h3>
                <p>
                  You can talk to me naturally, or type whenever you prefer.
                </p>
                <button className="nova-talk-button" onClick={startVoice}>
                  <span>
                    <Icon name="mic" size={25} />
                  </span>
                  Talk to Nova
                </button>
                <em>Prefer typing? Send me a message.</em>
                <div className="nova-starters">
                  {suggestions.map((suggestion) => (
                    <button key={suggestion} onClick={() => submit(suggestion)}>
                      {suggestion}
                      <Icon name="chevron" size={14} />
                    </button>
                  ))}
                </div>
              </div>
            ) : (
              messages.map((message) => (
                <div
                  className={`nova-message nova-message--${message.role}`}
                  key={message.id}
                >
                  {message.role === "nova" && (
                    <NovaAvatar size="inline" state={voice} />
                  )}
                  <div>
                    <p>{message.text}</p>
                    {message.cards?.map((card, index) => (
                      <ResultCard
                        key={`${card.type}-${card.id}-${index}`}
                        card={card}
                        onPrompt={submit}
                      />
                    ))}
                    {message.pending && (
                      <ApprovalCard
                        action={message.pending}
                        onConfirm={() => confirmAction(message)}
                        onCancel={() =>
                          updateConversation((conversation) => ({
                            ...conversation,
                            messages: conversation.messages.map((item) =>
                              item.id === message.id
                                ? {
                                    ...item,
                                    pending: undefined,
                                    receipt: "No problem. Nothing was changed.",
                                  }
                                : item,
                            ),
                          }))
                        }
                      />
                    )}
                    {message.receipt && (
                      <div className="nova-receipt">
                        <Icon name="award" size={17} />
                        <span>
                          <strong>
                            {message.receipt.startsWith("I couldn’t")
                              ? "Action not completed"
                              : "Completed"}
                          </strong>
                          {message.receipt}
                        </span>
                      </div>
                    )}
                    {message.suggestions && (
                      <div className="nova-suggestions">
                        {message.suggestions.map((suggestion) => (
                          <button
                            key={suggestion}
                            onClick={() => submit(suggestion)}
                          >
                            {suggestion}
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              ))
            )}
            {voice === "understanding" && (
              <div className="nova-thinking">
                <NovaAvatar size="inline" state="understanding" />
                <span>
                  <i />
                  <i />
                  <i />
                </span>
              </div>
            )}
          </div>
          <footer className="nova-composer">
            <button onClick={startVoice} aria-label="Start voice conversation">
              <Icon name="mic" size={19} />
            </button>
            <textarea
              value={draft}
              rows={1}
              onChange={(event) => setDraft(event.target.value)}
              onKeyDown={(event) => {
                if (event.key === "Enter" && !event.shiftKey) {
                  event.preventDefault();
                  submit();
                }
              }}
              placeholder="Talk or type to Nova..."
              aria-label="Message Nova"
            />
            <button
              className={draft.trim() ? "ready" : ""}
              onClick={() => submit()}
              aria-label="Send message"
            >
              <Icon name="send" size={18} />
            </button>
            <small>
              Nova can make mistakes. Review actions before confirming.
            </small>
          </footer>
        </>
      )}
    </section>
  );
}
