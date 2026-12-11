"use client";

import { useEffect, useMemo, useState } from "react";
import CardStack from "@/components/ui/card-stack";
import { Avatar, Icon, SAME_ROUTE_EVENT } from "../App";
import { personaById } from "../data";
import { topics } from "../level2Data";
import { prototypeStore } from "../store";
import { usePrototypeState } from "../usePrototypeState";
import {
  atTime,
  conversationStarters,
  formatDay,
  formatTime,
  matchesFor,
  minutesOf,
  sharedTimes,
  teaCalendarFile,
  teaPerson,
  teaTopic,
  upcomingWorkdays,
  type TeaPerson,
  type TeaTopic,
} from "./teaData";
import { teaStore, useTeas, type TeaMeeting } from "./teaStore";

type Step = 1 | 2 | 3 | 4;

const STEPS: { step: Step; title: string; detail: string }[] = [
  {
    step: 1,
    title: "Swipe your interests",
    detail: "Join the topics you'd enjoy talking about",
  },
  {
    step: 2,
    title: "Meet your matches",
    detail: "Colleagues who chose the same topic",
  },
  { step: 3, title: "Pick a time", detail: "Only times you're both free" },
  {
    step: 4,
    title: "Connect",
    detail: "Invitation, calendar and conversation",
  },
];

const CATEGORIES = [
  "For You",
  "Trending",
  "Technology",
  "Creative",
  "Career & Learning",
  "Casual Conversations",
  "Problem Solving",
];

/** How long the colleague "takes" to accept in this preview. */
export const ACCEPT_DELAY_MS = 1500;

const inCategory = (topic: TeaTopic, category: string) =>
  category === "For You" ||
  category === "Trending" ||
  topic.category === category;

function clearTopicChoice(topicId: string) {
  prototypeStore.update((state) => ({
    ...state,
    interestedTopicIds: state.interestedTopicIds.filter((id) => id !== topicId),
    skippedTopicIds: state.skippedTopicIds.filter((id) => id !== topicId),
  }));
}

export function TeaFlow() {
  const state = usePrototypeState();
  const myId = state.activePersonaId;
  const myFirstName = personaById(myId).name.split(" ")[0];
  const teas = useTeas();
  const [step, setStep] = useState<Step>(1);
  const [topicId, setTopicId] = useState<string>("");
  const [personId, setPersonId] = useState<string>("");
  const [teaId, setTeaId] = useState<string>("");

  const interests = useMemo(
    () => topics.filter((topic) => state.interestedTopicIds.includes(topic.id)),
    [state.interestedTopicIds],
  );
  const activeTopic = teaTopic(topicId) ?? interests[0];
  const person = teaPerson(personId);
  const tea = teas.find((item) => item.id === teaId);

  // Clicking "Join for Tea" in the sidebar while already here starts the flow again.
  useEffect(() => {
    const restart = () => {
      setStep(1);
      setTopicId("");
      setPersonId("");
      setTeaId("");
    };
    window.addEventListener(SAME_ROUTE_EVENT, restart);
    return () => window.removeEventListener(SAME_ROUTE_EVENT, restart);
  }, []);

  // The colleague accepts a moment after the invitation (simulated; nothing is sent).
  useEffect(() => {
    const pending = teas.filter((item) => item.status === "invited");
    const timers = pending.map((item) => {
      const wait = Math.max(
        0,
        new Date(item.createdAt).getTime() + ACCEPT_DELAY_MS - Date.now(),
      );
      return setTimeout(() => {
        const when = new Date(item.start);
        const weekday = when.toLocaleDateString([], { weekday: "long" });
        teaStore.accept(
          item.id,
          `Hi ${myFirstName}! Yes, I'd love that. See you ${weekday} at ${formatTime(when)}.`,
        );
      }, wait);
    });
    return () => timers.forEach(clearTimeout);
  }, [teas]);

  const reachable = (target: Step) =>
    target === 1 ||
    (target === 2 && interests.length > 0) ||
    (target === 3 && Boolean(person && activeTopic)) ||
    (target === 4 && Boolean(tea));

  return (
    <div className="tea-flow">
      <ol className="tea-steps" aria-label="Join for Tea steps">
        {STEPS.map((item) => {
          const done = item.step < step;
          return (
            <li key={item.step}>
              <button
                type="button"
                className={`${item.step === step ? "is-current" : ""} ${done ? "is-done" : ""}`}
                aria-current={item.step === step ? "step" : undefined}
                disabled={!reachable(item.step)}
                onClick={() => setStep(item.step)}
              >
                <span className="tea-step-number">
                  {done ? <Icon name="check" size={14} /> : item.step}
                </span>
                <span>
                  <strong>{item.title}</strong>
                  <small>{item.detail}</small>
                </span>
              </button>
            </li>
          );
        })}
      </ol>

      {step === 1 && (
        <InterestsStep
          interests={interests}
          onContinue={() => {
            setTopicId(interests[0]?.id ?? "");
            setStep(2);
          }}
        />
      )}
      {step === 2 && activeTopic && (
        <MatchesStep
          interests={interests}
          topic={activeTopic}
          teas={teas}
          myId={myId}
          onTopic={setTopicId}
          onPick={(chosen) => {
            setPersonId(chosen.id);
            setStep(3);
          }}
          onOpenTea={(id) => {
            setTeaId(id);
            setStep(4);
          }}
        />
      )}
      {step === 3 && person && activeTopic && (
        <ScheduleStep
          person={person}
          topic={activeTopic}
          teas={teas}
          onBack={() => setStep(2)}
          onScheduled={(id) => {
            setTeaId(id);
            setStep(4);
          }}
        />
      )}
      {step === 4 && tea && (
        <ConnectStep
          tea={tea}
          onAnother={() => {
            setPersonId("");
            setStep(interests.length ? 2 : 1);
          }}
        />
      )}

      <UpcomingTeas
        teas={teas}
        current={step === 4 ? teaId : ""}
        onOpen={(id) => {
          setTeaId(id);
          setStep(4);
        }}
      />
    </div>
  );
}

// ---------- Step 1: swipe interests ----------

function TopicFace({ topic }: { topic: TeaTopic }) {
  const myId = usePrototypeState().activePersonaId;
  return (
    <div className="tea-topic-card">
      <div className="tea-topic-art">
        <span>
          <Icon name={topic.icon} size={26} />
        </span>
        <small>{topic.category}</small>
      </div>
      <div className="tea-topic-body">
        <h3>{topic.title}</h3>
        <p>{topic.description}</p>
        <div className="tea-topic-meta">
          <span>
            <Icon name="users" size={14} />
            {topic.people} interested
          </span>
          <span>
            <Icon name="clock" size={14} />
            {topic.duration}
          </span>
          <span>{topic.mode}</span>
        </div>
        <strong>
          {matchesFor(topic.id, myId).length} colleagues to meet · {topic.size}
        </strong>
      </div>
    </div>
  );
}

function InterestDeck({ category }: { category: string }) {
  const state = usePrototypeState();
  // The deck is fixed when it appears, so choices don't pull cards out from under it.
  const [deck] = useState(() =>
    topics.filter(
      (topic) =>
        inCategory(topic, category) &&
        !state.interestedTopicIds.includes(topic.id) &&
        !state.skippedTopicIds.includes(topic.id),
    ),
  );
  if (!deck.length)
    return (
      <div className="tea-deck-empty">
        <p>You&apos;ve been through every topic here.</p>
        <small>
          Try another category, or remove an interest to see it again.
        </small>
      </div>
    );
  return (
    <CardStack
      items={deck}
      getKey={(topic) => topic.id}
      getLabel={(topic) => topic.title}
      labels={{ left: "Skip", right: "Interest" }}
      outcomes={{ left: "skipped", right: "joined" }}
      label="Conversation topics"
      renderCard={(topic) => <TopicFace topic={topic} />}
      onDecide={(topic, decision) =>
        prototypeStore.setTopic(
          topic.id,
          decision === "right" ? "interested" : "skipped",
        )
      }
      onUndo={(topic) => clearTopicChoice(topic.id)}
      renderEmpty={(reset) => (
        <>
          <p className="swipe-empty-title">You&apos;ve seen every topic</p>
          <div className="swipe-empty-actions">
            <button type="button" onClick={reset}>
              <Icon name="history" size={15} />
              Start over
            </button>
          </div>
        </>
      )}
    />
  );
}

function InterestsStep({
  interests,
  onContinue,
}: {
  interests: TeaTopic[];
  onContinue: () => void;
}) {
  const [category, setCategory] = useState("For You");
  return (
    <section className="tea-panel tea-interests">
      <div className="tea-interests-deck">
        <div className="filter-chips">
          {CATEGORIES.map((item) => (
            <button
              key={item}
              type="button"
              className={category === item ? "active" : ""}
              onClick={() => setCategory(item)}
            >
              {item}
            </button>
          ))}
        </div>
        <InterestDeck key={category} category={category} />
      </div>
      <aside className="tea-interests-side">
        <small>STEP 1</small>
        <h2>What would you enjoy talking about?</h2>
        <p>
          Swipe right or press Join for topics you like, left or Skip for the
          rest. Undo takes back your last choice.
        </p>
        <h3>Your interests ({interests.length})</h3>
        {interests.length ? (
          <ul className="tea-interest-list">
            {interests.map((topic) => (
              <li key={topic.id}>
                <Icon name={topic.icon} size={15} />
                <span>{topic.title}</span>
                <button
                  type="button"
                  aria-label={`Remove ${topic.title}`}
                  onClick={() => clearTopicChoice(topic.id)}
                >
                  <Icon name="close" size={13} />
                </button>
              </li>
            ))}
          </ul>
        ) : (
          <p className="tea-muted">
            Nothing yet. Join a topic to find people who share it.
          </p>
        )}
        <button
          type="button"
          className="tea-primary"
          disabled={!interests.length}
          onClick={onContinue}
        >
          See who shares them <Icon name="arrow" size={15} />
        </button>
      </aside>
    </section>
  );
}

// ---------- Step 2: matches ----------

function MatchesStep({
  interests,
  topic,
  teas,
  myId,
  onTopic,
  onPick,
  onOpenTea,
}: {
  interests: TeaTopic[];
  topic: TeaTopic;
  teas: TeaMeeting[];
  myId: string;
  onTopic: (id: string) => void;
  onPick: (person: TeaPerson) => void;
  onOpenTea: (id: string) => void;
}) {
  const days = useMemo(() => upcomingWorkdays(), []);
  const mine = new Set(interests.map((item) => item.id));
  return (
    <section className="tea-panel">
      <div className="tea-panel-head">
        <div>
          <small>STEP 2</small>
          <h2>People who share your interests</h2>
          <p>Choose a topic, then pick who you&apos;d like to have tea with.</p>
        </div>
      </div>
      <div
        className="tea-topic-tabs"
        role="tablist"
        aria-label="Your interests"
      >
        {interests.map((item) => (
          <button
            key={item.id}
            type="button"
            role="tab"
            aria-selected={item.id === topic.id}
            className={item.id === topic.id ? "active" : ""}
            onClick={() => onTopic(item.id)}
          >
            <Icon name={item.icon} size={15} />
            {item.title}
          </button>
        ))}
      </div>
      <div className="tea-match-grid">
        {matchesFor(topic.id, myId).map((match) => {
          const alsoShared = match.interests
            .filter((id) => id !== topic.id && mine.has(id))
            .map((id) => teaTopic(id)?.title)
            .filter(Boolean);
          const freeCount = days.reduce(
            (total, day) => total + sharedTimes(match, day).length,
            0,
          );
          const booked = teas.find(
            (item) => item.personId === match.id && item.topicId === topic.id,
          );
          return (
            <article className="tea-match" key={match.id}>
              <header>
                <Avatar initials={match.initials} tone={match.tone} size="lg" />
                <div>
                  <strong>{match.name}</strong>
                  <small>
                    {match.role} · {match.arrangement} · {match.location}
                  </small>
                </div>
              </header>
              <p className="tea-match-quote">“{match.note}”</p>
              <ul className="tea-match-why">
                <li>
                  <Icon name="heart" size={14} />
                  <span>
                    Also interested in <b>{topic.title}</b>
                  </span>
                </li>
                {alsoShared.length > 0 && (
                  <li>
                    <Icon name="sparkles" size={14} />
                    <span>You both chose {alsoShared.join(" and ")}</span>
                  </li>
                )}
                <li>
                  <Icon name="calendar" size={14} />
                  {freeCount
                    ? `${freeCount} times you're both free this week`
                    : "No shared free time this week"}
                </li>
              </ul>
              {booked ? (
                <button
                  type="button"
                  className="tea-secondary"
                  onClick={() => onOpenTea(booked.id)}
                >
                  <Icon name="check" size={15} />
                  Tea booked · {formatTime(new Date(booked.start))}
                </button>
              ) : (
                <button
                  type="button"
                  className="tea-primary"
                  disabled={!freeCount}
                  onClick={() => onPick(match)}
                >
                  Pick a time with {match.firstName}{" "}
                  <Icon name="arrow" size={15} />
                </button>
              )}
            </article>
          );
        })}
        {matchesFor(topic.id, myId).length === 0 && (
          <p className="tea-muted">
            No one has chosen this topic yet. Check back soon.
          </p>
        )}
      </div>
    </section>
  );
}

// ---------- Step 3: schedule ----------

function ScheduleStep({
  person,
  topic,
  teas,
  onBack,
  onScheduled,
}: {
  person: TeaPerson;
  topic: TeaTopic;
  teas: TeaMeeting[];
  onBack: () => void;
  onScheduled: (teaId: string) => void;
}) {
  const myInitials = personaById(usePrototypeState().activePersonaId).initials;
  const days = useMemo(() => upcomingWorkdays(), []);
  const booked = teas.map((item) => item.start);
  const [slot, setSlot] = useState("");
  const [message, setMessage] = useState(
    `Hi ${person.firstName}, I saw we're both interested in "${topic.title}". Would you like to grab a ${topic.mode.toLowerCase()} tea and chat?`,
  );
  const minutes = minutesOf(topic);
  const chosen = slot ? new Date(slot) : null;

  return (
    <section className="tea-panel">
      <div className="tea-panel-head">
        <div>
          <small>STEP 3</small>
          <h2>Pick a time with {person.firstName}</h2>
          <p>
            {topic.title} · {topic.duration} · {topic.mode}. Only times
            you&apos;re both free are shown.
          </p>
        </div>
        <button type="button" className="tea-link" onClick={onBack}>
          ← Back to matches
        </button>
      </div>
      <div className="tea-schedule">
        <div
          className="tea-calendar"
          role="group"
          aria-label="Shared free times"
        >
          {days.map((day) => {
            const times = sharedTimes(person, day, booked);
            return (
              <div className="tea-day" key={day.toISOString()}>
                <div className="tea-day-head">
                  <strong>
                    {day.toLocaleDateString([], { weekday: "short" })}
                  </strong>
                  <span>
                    {day.toLocaleDateString([], {
                      day: "numeric",
                      month: "short",
                    })}
                  </span>
                </div>
                {times.length ? (
                  times.map((time) => {
                    const start = atTime(day, time).toISOString();
                    return (
                      <button
                        key={time}
                        type="button"
                        className={slot === start ? "active" : ""}
                        aria-pressed={slot === start}
                        aria-label={`${formatDay(day)} at ${formatTime(new Date(start))}`}
                        onClick={() => setSlot(start)}
                      >
                        {formatTime(new Date(start))}
                      </button>
                    );
                  })
                ) : (
                  <span className="tea-day-none">No shared time</span>
                )}
              </div>
            );
          })}
        </div>
        <aside className="tea-invite">
          <div className="tea-invite-people">
            <Avatar initials={myInitials} size="md" />
            <span className="tea-invite-cup">
              <Icon name="coffee" size={16} />
            </span>
            <Avatar initials={person.initials} tone={person.tone} size="md" />
          </div>
          <h3>{chosen ? `${formatDay(chosen)}` : "Choose a time"}</h3>
          <p className="tea-muted">
            {chosen
              ? `${formatTime(chosen)} – ${formatTime(new Date(chosen.getTime() + minutes * 60000))} · ${topic.mode}`
              : "Pick one of the highlighted times."}
          </p>
          <label>
            Message to {person.firstName}
            <textarea
              rows={4}
              value={message}
              onChange={(event) => setMessage(event.target.value)}
            />
          </label>
          <button
            type="button"
            className="tea-primary"
            disabled={!slot || !message.trim()}
            onClick={() => {
              const tea = teaStore.schedule({
                topicId: topic.id,
                personId: person.id,
                start: slot,
                minutes,
                mode: topic.mode,
                messages: [
                  {
                    from: "me",
                    text: message.trim(),
                    at: new Date().toISOString(),
                  },
                ],
              });
              onScheduled(tea.id);
            }}
          >
            <Icon name="send" size={15} />
            Send tea invitation
          </button>
        </aside>
      </div>
    </section>
  );
}

// ---------- Step 4: connect ----------

function downloadCalendarFile(
  tea: TeaMeeting,
  person: TeaPerson,
  topic: TeaTopic,
) {
  const file = teaCalendarFile({
    id: tea.id,
    start: tea.start,
    minutes: tea.minutes,
    title: `Tea with ${person.name}: ${topic.title}`,
    description: `Join for Tea on GrowSphere. Topic: ${topic.title}.`,
    location: tea.mode === "Virtual" ? "Virtual (video call)" : tea.mode,
  });
  const url = URL.createObjectURL(new Blob([file], { type: "text/calendar" }));
  const link = document.createElement("a");
  link.href = url;
  link.download = `tea-with-${person.firstName.toLowerCase()}.ics`;
  document.body.append(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function ConnectStep({
  tea,
  onAnother,
}: {
  tea: TeaMeeting;
  onAnother: () => void;
}) {
  const myInitials = personaById(usePrototypeState().activePersonaId).initials;
  const person = teaPerson(tea.personId);
  const topic = teaTopic(tea.topicId);
  const [draft, setDraft] = useState("");
  const [savedToCalendar, setSavedToCalendar] = useState(false);
  const [callNote, setCallNote] = useState(false);
  if (!person || !topic) return null;
  const start = new Date(tea.start);
  const end = new Date(start.getTime() + tea.minutes * 60000);
  const accepted = tea.status === "accepted";
  const timeline = [
    { label: "Invitation sent", done: true },
    {
      label: accepted
        ? `${person.firstName} accepted`
        : `Waiting for ${person.firstName}…`,
      done: accepted,
    },
    {
      label: savedToCalendar
        ? "Added to your calendar"
        : "Add it to your calendar",
      done: savedToCalendar,
    },
    { label: `Have tea · ${formatTime(start)}`, done: false },
  ];

  return (
    <section className="tea-panel tea-connect">
      <div className="tea-connect-card">
        <small>
          STEP 4 · {accepted ? "YOU'RE CONNECTED" : "INVITATION SENT"}
        </small>
        <div className="tea-invite-people">
          <Avatar initials={myInitials} size="lg" />
          <span className="tea-invite-cup">
            <Icon name="coffee" size={18} />
          </span>
          <Avatar initials={person.initials} tone={person.tone} size="lg" />
        </div>
        <h2>Tea with {person.name}</h2>
        <p className="tea-connect-topic">{topic.title}</p>
        <dl>
          <div>
            <dt>
              <Icon name="calendar" size={14} /> When
            </dt>
            <dd>
              {formatDay(start)}, {formatTime(start)} – {formatTime(end)}
            </dd>
          </div>
          <div>
            <dt>
              <Icon name="video" size={14} /> Where
            </dt>
            <dd>
              {tea.mode === "Virtual"
                ? "Video call"
                : `${tea.mode} · ${person.location} or video`}
            </dd>
          </div>
        </dl>
        <ol className="tea-timeline">
          {timeline.map((item) => (
            <li key={item.label} className={item.done ? "is-done" : ""}>
              <span>{item.done ? <Icon name="check" size={12} /> : null}</span>
              {item.label}
            </li>
          ))}
        </ol>
        <div className="tea-connect-actions">
          <button
            type="button"
            className="tea-secondary"
            onClick={() => {
              downloadCalendarFile(tea, person, topic);
              setSavedToCalendar(true);
            }}
          >
            <Icon name="download" size={15} />
            Add to calendar (.ics)
          </button>
          <button
            type="button"
            className="tea-primary"
            disabled={!accepted}
            onClick={() => setCallNote(true)}
          >
            <Icon name="video" size={15} />
            Join tea call
          </button>
        </div>
        {callNote && (
          <p className="tea-note" role="status">
            This preview doesn&apos;t start a call. In the full version, this
            button opens the video room a few minutes before {formatTime(start)}
            .
          </p>
        )}
        <button type="button" className="tea-link" onClick={onAnother}>
          Schedule another tea
        </button>
      </div>

      <div className="tea-chat" aria-label={`Conversation with ${person.name}`}>
        <header>
          <Avatar initials={person.initials} tone={person.tone} size="sm" />
          <div>
            <strong>{person.name}</strong>
            <small>{accepted ? "Connected" : "Invitation pending"}</small>
          </div>
        </header>
        <ol className="tea-chat-messages" aria-live="polite">
          {tea.messages.map((message, index) => (
            <li
              key={`${message.at}-${index}`}
              className={message.from === "me" ? "from-me" : "from-them"}
            >
              <p>{message.text}</p>
              <time dateTime={message.at}>
                {formatTime(new Date(message.at))}
              </time>
            </li>
          ))}
          {!accepted && (
            <li className="tea-chat-typing">{person.firstName} is replying…</li>
          )}
        </ol>
        <div className="tea-starters">
          <small>Conversation starters</small>
          {(conversationStarters[topic.id] ?? []).map((starter) => (
            <button
              key={starter}
              type="button"
              onClick={() => setDraft(starter)}
            >
              {starter}
            </button>
          ))}
        </div>
        <form
          onSubmit={(event) => {
            event.preventDefault();
            if (!draft.trim()) return;
            teaStore.say(tea.id, draft.trim());
            setDraft("");
          }}
        >
          <input
            value={draft}
            onChange={(event) => setDraft(event.target.value)}
            placeholder={`Message ${person.firstName}`}
            aria-label={`Message ${person.firstName}`}
          />
          <button
            type="submit"
            disabled={!draft.trim()}
            aria-label="Send message"
          >
            <Icon name="send" size={16} />
          </button>
        </form>
      </div>
    </section>
  );
}

// ---------- your teas ----------

function UpcomingTeas({
  teas,
  current,
  onOpen,
}: {
  teas: TeaMeeting[];
  current: string;
  onOpen: (id: string) => void;
}) {
  if (!teas.length) return null;
  const sorted = [...teas].sort((a, b) => a.start.localeCompare(b.start));
  return (
    <section className="tea-upcoming">
      <h3>Your teas</h3>
      <ul>
        {sorted.map((tea) => {
          const person = teaPerson(tea.personId);
          const topic = teaTopic(tea.topicId);
          if (!person || !topic) return null;
          const start = new Date(tea.start);
          return (
            <li key={tea.id} className={tea.id === current ? "is-current" : ""}>
              <Avatar initials={person.initials} tone={person.tone} size="sm" />
              <div>
                <strong>{person.name}</strong>
                <small>{topic.title}</small>
              </div>
              <span className="tea-upcoming-when">
                {start.toLocaleDateString([], {
                  weekday: "short",
                  day: "numeric",
                  month: "short",
                })}{" "}
                · {formatTime(start)}
              </span>
              <span className={`tea-status ${tea.status}`}>
                {tea.status === "accepted" ? "Confirmed" : "Invited"}
              </span>
              <button type="button" onClick={() => onOpen(tea.id)}>
                Open
              </button>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
