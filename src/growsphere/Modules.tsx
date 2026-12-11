"use client";

import { useEffect, useMemo, useState, type FormEvent, type ReactNode } from "react";
import { achievements, personaById, guilds } from "./data";
import {
  achievementsCatalog,
  agents,
  communities,
  conversations as seedConversations,
  directoryGuilds,
  eventsCatalog,
  games,
  type DirectoryGuild,
} from "./level2Data";
import { Avatar, Icon, navigate, SectionHeader } from "./App";
import { AgentJourney } from "./AgentJourneys";
import { GuildWorkspace } from "./GuildWorkspace";
import { GuildStackDeck, GuildSwipeDeck } from "./GuildSwipe";
import { TeaFlow } from "./tea/JoinForTea";
import { actions, getLiveMetrics } from "./actions";
import { prototypeStore } from "./store";
import { isMeetingPath, MeetingRouter } from "./meeting/MeetingRouter";
import { usePrototypeState } from "./usePrototypeState";
import { adoptAsPersona, fetchAllEmployees, type DirectoryEmployee } from "./employeeDirectory";

function PageHeader({
  eyebrow,
  title,
  description,
  actions,
}: {
  eyebrow?: string;
  title: string;
  description: string;
  actions?: ReactNode;
}) {
  return (
    <header className="module-header">
      <div>
        {eyebrow && <span>{eyebrow}</span>}
        <h1>{title}</h1>
        <p>{description}</p>
      </div>
      {actions && <div className="module-actions">{actions}</div>}
    </header>
  );
}

function Button({
  children,
  onClick,
  variant = "primary",
  type = "button",
  disabled,
}: {
  children: ReactNode;
  disabled?: boolean;
  onClick?: () => void;
  variant?: "primary" | "secondary" | "ghost";
  type?: "button" | "submit";
}) {
  return (
    <button type={type} onClick={onClick} disabled={disabled} className={`module-button ${variant}`}>
      {children}
    </button>
  );
}

function Chips({
  items,
  selected,
  onChange,
}: {
  items: string[];
  selected: string;
  onChange: (item: string) => void;
}) {
  return (
    <div className="filter-chips">
      {items.map((item) => (
        <button
          key={item}
          className={selected === item ? "active" : ""}
          onClick={() => onChange(item)}
        >
          {item}
        </button>
      ))}
    </div>
  );
}

function Toast({ message, onClose }: { message: string; onClose: () => void }) {
  return (
    <div className="module-toast" role="status">
      <span>
        <Icon name="award" size={18} />
      </span>
      <div>
        <strong>All set</strong>
        <small>{message}</small>
      </div>
      <button onClick={onClose} aria-label="Dismiss">
        <Icon name="close" size={16} />
      </button>
    </div>
  );
}

function Drawer({
  title,
  children,
  onClose,
}: {
  title: string;
  children: ReactNode;
  onClose: () => void;
}) {
  return (
    <>
      <button className="drawer-backdrop" onClick={onClose} aria-label="Close drawer" />
      <aside className="module-drawer" role="dialog" aria-modal="true" aria-label={title}>
        <div className="drawer-head">
          <div>
            <small>GrowSphere</small>
            <h2>{title}</h2>
          </div>
          <button onClick={onClose}>
            <Icon name="close" />
          </button>
        </div>
        <div className="drawer-body">{children}</div>
      </aside>
    </>
  );
}

function GuildArtwork({ guild, compact = false }: { guild: DirectoryGuild; compact?: boolean }) {
  return (
    <div
      className={`directory-art ${compact ? "compact" : ""}`}
      style={{ "--guild-accent": guild.accent, "--guild-soft": guild.soft } as React.CSSProperties}
    >
      <i />
      <b />
      <em />
      <span>
        <Icon name={guild.icon} size={compact ? 20 : 25} />
      </span>
    </div>
  );
}

function DirectoryGuildCard({
  guild,
  recommendedReason,
  onJoin,
  joined,
}: {
  guild: DirectoryGuild;
  recommendedReason?: string;
  onJoin: (guild: DirectoryGuild) => void;
  joined: boolean;
}) {
  return (
    <article className="directory-guild-card">
      <GuildArtwork guild={guild} />
      <div className="directory-card-body">
        <div className="directory-kicker">
          <span>{guild.category}</span>
          {recommendedReason && (
            <em>
              <Icon name="sparkles" size={11} />
              For you
            </em>
          )}
        </div>
        <h3>{guild.name}</h3>
        <p>{guild.description}</p>
        {recommendedReason && <div className="recommend-reason">{recommendedReason}</div>}
        <div className="guild-proof">
          <div className="mini-avatars">
            <Avatar initials="KB" tone="violet" size="sm" />
            <Avatar initials="YD" tone="blue" size="sm" />
            <Avatar initials="XC" tone="green" size="sm" />
          </div>
          <span>{guild.members} members</span>
          <span>{guild.activities} upcoming</span>
        </div>
        <div className="guild-highlight">
          <Icon name="calendar" size={15} />
          <span>{guild.highlight}</span>
        </div>
        <div className="directory-actions">
          {joined ? (
            <button className="joined-button" onClick={() => navigate(`/guilds/${guild.id}`)}>
              <Icon name="award" size={15} />
              Joined
            </button>
          ) : (
            <Button onClick={() => onJoin(guild)}>Join Guild</Button>
          )}
          <Button variant="ghost" onClick={() => navigate(`/guilds/${guild.id}`)}>
            Explore <Icon name="arrow" size={14} />
          </Button>
        </div>
      </div>
    </article>
  );
}

function ProposalForm({
  onClose,
  onSuccess,
}: {
  onClose: () => void;
  onSuccess: (name: string) => void;
}) {
  const [name, setName] = useState("");
  const [category, setCategory] = useState("Technology & Engineering");
  const submit = (event: FormEvent) => {
    event.preventDefault();
    if (!name.trim()) return;
    prototypeStore.addProposal(name.trim(), category);
    onSuccess(name.trim());
    onClose();
  };
  return (
    <form className="module-form" onSubmit={submit}>
      <div className="preview-notice">
        <Icon name="help" size={17} />
        <span>
          Guild proposals are reviewed by an administrator. No minimum interest count is required.
        </span>
      </div>
      <label>
        Proposed Guild name
        <input
          required
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder="e.g. Sustainable Technology"
        />
      </label>
      <label>
        Category
        <select value={category} onChange={(e) => setCategory(e.target.value)}>
          {[
            "Technology & Engineering",
            "Professional & Business",
            "Sports & Fitness",
            "Creative & Cultural",
            "Gaming & Recreation",
            "Social Impact & Lifestyle",
          ].map((item) => (
            <option key={item}>{item}</option>
          ))}
        </select>
      </label>
      <label>
        Description
        <textarea placeholder="What would this Guild bring people together around?" />
      </label>
      <label>
        Purpose or objective
        <textarea placeholder="What could members learn, create or experience together?" />
      </label>
      <label>
        Expected activities
        <input placeholder="Learning circles, meetups, challenges..." />
      </label>
      <label>
        Proposed Captain
        <input value="Matthew Mander" readOnly />
      </label>
      <Button type="submit">
        Submit proposal <Icon name="arrow" size={16} />
      </Button>
    </form>
  );
}

export function DiscoverPage() {
  const state = usePrototypeState();
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState("All Guilds");
  const [sort, setSort] = useState("Recommended");
  const [drawer, setDrawer] = useState(false);
  const [toast, setToast] = useState("");
  const categories = [
    "All Guilds",
    "Technology & Engineering",
    "Professional & Business",
    "Sports & Fitness",
    "Creative & Cultural",
    "Gaming & Recreation",
    "Social Impact & Lifestyle",
  ];
  const filtered = useMemo(() => {
    const result = directoryGuilds.filter(
      (guild) =>
        (category === "All Guilds" || guild.category === category) &&
        `${guild.name} ${guild.description} ${guild.tags.join(" ")}`
          .toLowerCase()
          .includes(query.toLowerCase()),
    );
    return [...result].sort((a, b) =>
      sort === "Most popular"
        ? b.members - a.members
        : sort === "Recently added"
          ? b.created - a.created
          : sort === "Alphabetical"
            ? a.name.localeCompare(b.name)
            : b.activity - a.activity,
    );
  }, [query, category, sort]);
  const join = (guild: DirectoryGuild) => {
    const result = actions.joinGuild(guild.id, "Discover");
    setToast(result.message);
  };
  const recommended = directoryGuilds.filter((guild) =>
    [
      "guild-ai-generative-ai",
      "guild-cloud-devops",
      "guild-photography",
      "guild-data-engineering",
    ].includes(guild.id),
  );
  return (
    <main className="module-page discover-page">
      <PageHeader
        eyebrow="Find your people"
        title="Discover Guilds"
        description="Explore communities built around the things you love, the skills you want to develop and the people you want to meet."
        actions={
          <>
            <Button
              variant="secondary"
              onClick={() => {
                sessionStorage.setItem(
                  "growsphere-copilot-prompt",
                  "Help me find a Guild based on my interests",
                );
                navigate("/copilot");
              }}
            >
              <Icon name="sparkles" size={17} />
              Ask AI
            </Button>
            <Button onClick={() => setDrawer(true)}>
              <Icon name="layers" size={17} />
              Propose a Guild
            </Button>
          </>
        }
      />
      <section className="discovery-hero">
        <div className="discovery-visual">
          <span>
            <Icon name="layers" size={30} />
          </span>
          <i />
          <b />
          <em />
        </div>
        <div>
          <small>PERSONALISED DISCOVERY</small>
          <h2>Find your next Guild.</h2>
          <p>
            Based on your interests in Generative AI, Cloud Computing and Photography, we’ve found a
            few Guilds you might enjoy.
          </p>
          <div className="interest-row">
            {state.interests.map((item) => (
              <span key={item}>{item}</span>
            ))}
          </div>
          <Button onClick={() => navigate("/copilot?prompt=Help%20me%20find%20a%20Guild")}>
            <Icon name="sparkles" size={16} />
            Help me find a Guild
          </Button>
          <small className="ai-explain">
            Recommendations use only interests you choose to share.
          </small>
        </div>
      </section>
      <div className="module-toolbar">
        <label className="module-search">
          <Icon name="search" size={18} />
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search Guilds, interests, skills or activities..."
          />
        </label>
        <select value={sort} onChange={(e) => setSort(e.target.value)} aria-label="Sort Guilds">
          <option>Recommended</option>
          <option>Most popular</option>
          <option>Recently added</option>
          <option>Alphabetical</option>
        </select>
      </div>
      <Chips items={categories} selected={category} onChange={setCategory} />
      <div className="secondary-filters">
        {[
          "My interests",
          "Open for participation",
          "Upcoming activities",
          "Online-friendly",
          "Location-based chapters",
          "Recently created",
          "Most active",
        ].map((item) => (
          <button key={item}>{item}</button>
        ))}
      </div>
      {!query && category === "All Guilds" && (
        <>
          <GuildSwipeDeck
            candidates={directoryGuilds.filter((guild) => !state.membershipIds.includes(guild.id))}
            onMessage={setToast}
          />
          <section>
            <SectionHeader eyebrow="Matched to your interests" title="Recommended for you" />
            <div className="directory-grid featured">
              {recommended.slice(0, 4).map((guild, index) => (
                <DirectoryGuildCard
                  key={guild.id}
                  guild={guild}
                  joined={state.membershipIds.includes(guild.id)}
                  onJoin={join}
                  recommendedReason={
                    [
                      "Matches your learning interests.",
                      "Complements your existing skills.",
                      "Popular among members of your Guild.",
                      "Has an upcoming online learning cohort.",
                    ][index]
                  }
                />
              ))}
            </div>
          </section>
          <section className="trending-strip">
            <SectionHeader eyebrow="Active now" title="Trending Guilds" />
            <div>
              {directoryGuilds
                .filter((g) => g.tags.includes("trending"))
                .map((guild) => (
                  <button key={guild.id} onClick={() => navigate(`/guilds/${guild.id}`)}>
                    <GuildArtwork guild={guild} compact />
                    <span>
                      <strong>{guild.name}</strong>
                      <small>{guild.highlight}</small>
                    </span>
                    <Icon name="chevron" size={16} />
                  </button>
                ))}
            </div>
          </section>
        </>
      )}
      <section>
        <SectionHeader eyebrow={`${filtered.length} communities`} title="Explore all Guilds" />
        {filtered.length ? (
          <div className="directory-grid">
            {filtered.map((guild) => (
              <DirectoryGuildCard
                key={guild.id}
                guild={guild}
                joined={state.membershipIds.includes(guild.id)}
                onJoin={join}
              />
            ))}
          </div>
        ) : (
          <EmptyState
            icon="search"
            title="No Guilds match yet"
            text="Try a different interest, skill or category."
            action="Clear filters"
            onAction={() => {
              setQuery("");
              setCategory("All Guilds");
            }}
          />
        )}
      </section>
      {state.proposals.length > 0 && (
        <div className="proposal-status">
          <Icon name="clock" size={17} />
          <div>
            <strong>{state.proposals[0].name}</strong>
            <span>Guild proposal · Pending Approval</span>
          </div>
        </div>
      )}
      {drawer && (
        <Drawer title="Propose a Guild" onClose={() => setDrawer(false)}>
          <ProposalForm
            onClose={() => setDrawer(false)}
            onSuccess={(name) => setToast(`${name} was saved with Pending Approval status.`)}
          />
        </Drawer>
      )}
      {toast && <Toast message={toast} onClose={() => setToast("")} />}
    </main>
  );
}

function EmptyState({
  icon,
  title,
  text,
  action,
  onAction,
}: {
  icon: string;
  title: string;
  text: string;
  action: string;
  onAction: () => void;
}) {
  return (
    <div className="module-empty">
      <span>
        <Icon name={icon} size={31} />
      </span>
      <h3>{title}</h3>
      <p>{text}</p>
      <Button onClick={onAction}>{action}</Button>
    </div>
  );
}

export function MyGuildsPage() {
  const state = usePrototypeState();
  const joined = directoryGuilds.filter((guild) => state.membershipIds.includes(guild.id));
  const [activityFilter, setActivityFilter] = useState("All activities");
  if (!joined.length)
    return (
      <main className="module-page">
        <PageHeader
          title="My Guilds"
          description="Your communities, your progress and your next opportunities."
        />
        <EmptyState
          icon="users"
          title="Your people are waiting to meet you."
          text="Guilds are voluntary communities where you can learn, contribute and build meaningful connections."
          action="Discover Guilds"
          onAction={() => navigate("/discover")}
        />
      </main>
    );
  return (
    <main className="module-page">
      <PageHeader
        eyebrow="Your communities"
        title="My Guilds"
        description="Your communities, your progress and your next opportunities."
        actions={
          <Button onClick={() => navigate("/discover")}>
            <Icon name="compass" size={17} />
            Discover more Guilds
          </Button>
        }
      />
      <div className="summary-grid">
        {[
          [joined.length, "Guilds joined", "layers"],
          [2, "Learning in progress", "book"],
          [6, "Upcoming activities", "calendar"],
          [5, "Achievements unlocked", "award"],
        ].map(([value, label, icon]) => (
          <div className="summary-card" key={String(label)}>
            <span>
              <Icon name={String(icon)} size={19} />
            </span>
            <div>
              <strong>{value}</strong>
              <small>{label}</small>
            </div>
          </div>
        ))}
      </div>
      <GuildStackDeck joined={joined} />
      <section>
        <SectionHeader eyebrow="Independent progression" title="Your Guild spaces" />
        <div className="joined-guild-grid">
          {joined.map((guild) => {
            const base = guilds.find((item) => item.id === guild.id);
            return (
              <article className="joined-guild-card" key={guild.id}>
                <GuildArtwork guild={guild} />
                <div className="joined-guild-content">
                  <div>
                    <span>{base ? "Member" : "New member"}</span>
                    <h3>{guild.name}</h3>
                    <p>{guild.description}</p>
                  </div>
                  <div className="xp-panel">
                    <div>
                      <span>{base?.level || "Explorer"}</span>
                      <strong>{base?.xp || 0} XP</strong>
                    </div>
                    <div className="module-progress">
                      <i style={{ width: `${base?.progress || 8}%` }} />
                    </div>
                    <small>
                      {base
                        ? `${100 - base.progress}% to your next milestone`
                        : "Your Guild journey starts here"}
                    </small>
                  </div>
                  <div className="joined-update">
                    <Icon name="calendar" size={16} />
                    <div>
                      <small>Up next</small>
                      <strong>{guild.highlight}</strong>
                    </div>
                  </div>
                  <Button onClick={() => navigate(`/guilds/${guild.id}`)}>
                    View Guild <Icon name="arrow" size={15} />
                  </Button>
                </div>
              </article>
            );
          })}
        </div>
      </section>
      <section>
        <SectionHeader eyebrow="Across your Guilds" title="Upcoming activities" />
        <Chips
          items={[
            "All activities",
            "Learning",
            "Meetups",
            "Challenges",
            "Projects",
            "Recreational",
          ]}
          selected={activityFilter}
          onChange={setActivityFilter}
        />
        <div className="activity-list">
          {eventsCatalog.slice(0, 5).map((event) => (
            <button key={event.id} onClick={() => navigate("/events")}>
              <span className={`activity-date ${event.accent}`}>
                <strong>{event.date.split(" ")[0]}</strong>
                <small>{event.date.split(" ")[1]}</small>
              </span>
              <span>
                <small>
                  {event.category} · {event.source}
                </small>
                <strong>{event.title}</strong>
                <em>
                  {event.time} · {event.mode}
                </em>
              </span>
              <i>{state.registeredEventIds.includes(event.id) ? "Registered" : "View activity"}</i>
            </button>
          ))}
        </div>
      </section>
      <section>
        <SectionHeader eyebrow="Keep the momentum" title="Continue participating" />
        <div className="continue-grid">
          {[
            [
              "Agentic AI Engineering — Cohort 01",
              "AI & Generative AI",
              40,
              "Continue Learning",
              "book",
            ],
            ["December Photography Challenge", "Photography", 65, "Continue Challenge", "camera"],
            ["Badminton Skills Development", "Badminton", 25, "View Activity", "activity"],
            ["Open AI Innovation POC", "AI & Generative AI", 15, "View Project", "lightbulb"],
          ].map(([title, source, progress, action, icon]) => (
            <article key={String(title)}>
              <span>
                <Icon name={String(icon)} size={21} />
              </span>
              <small>{source}</small>
              <h3>{title}</h3>
              <div className="module-progress">
                <i style={{ width: `${progress}%` }} />
              </div>
              <div>
                <em>{progress}% complete</em>
                <button onClick={() => navigate("/guilds/guild-ai-generative-ai")}>
                  {action}
                  <Icon name="arrow" size={14} />
                </button>
              </div>
            </article>
          ))}
        </div>
      </section>
    </main>
  );
}

export function CopilotPage() {
  const queryParams = new URLSearchParams(window.location.search);
  const [selectedAgent, setSelectedAgent] = useState(queryParams.get("agent") || "auto");
  const [context, setContext] = useState(queryParams.get("context") || "");
  const [messages, setMessages] = useState<{ role: string; text: string }[]>([]);
  const [value, setValue] = useState(
    new URLSearchParams(window.location.search).get("prompt") ||
      sessionStorage.getItem("growsphere-copilot-prompt") ||
      "",
  );
  const [activeConversation, setActiveConversation] = useState("");
  const [history, setHistory] = useState(seedConversations);
  const [approval, setApproval] = useState("pending");
  const agent = agents.find((item) => item.id === selectedAgent) || agents[0];
  const send = (prompt = value) => {
    if (!prompt.trim()) return;
    setMessages([
      { role: "user", text: prompt },
      {
        role: "assistant",
        text: "Absolutely! I’ve found a Guild, an upcoming learning cohort and a few colleagues who share your interests.",
      },
    ]);
    setValue("");
    prototypeStore.recordAgentAction("AGENT_REQUESTED", selectedAgent, "Response proposed");
  };
  const approve = () => {
    const action = actions.createAgentAction({
      type: "AI_GUILD_ONBOARDING",
      targetEntityId: "guild-ai-generative-ai",
      source: "Copilot",
    });
    actions.updateAgentAction(action.id, "Executing");
    const guildResult = actions.joinGuild("guild-ai-generative-ai", "Copilot");
    const eventResult = actions.registerEvent("event-ai-cohort");
    const success = guildResult.success && eventResult.success;
    actions.updateAgentAction(
      action.id,
      success ? "Completed" : "Failed",
      success ? "Guild joined and event registered locally." : "One or more actions failed.",
    );
    setApproval(success ? "approved" : "failed");
  };
  return (
    <main className="copilot-page">
      <aside className="conversation-nav">
        <Button
          onClick={() => {
            setMessages([]);
            setActiveConversation("");
          }}
        >
          <Icon name="message" size={16} />
          New chat
        </Button>
        <label>
          <Icon name="search" size={15} />
          <input placeholder="Search conversations" />
        </label>
        <p>Agents</p>
        <div className="agent-mini-list">
          {agents.map((item) => (
            <button
              className={selectedAgent === item.id ? "active" : ""}
              key={item.id}
              onClick={() => setSelectedAgent(item.id)}
            >
              <span className={item.tone}>
                <Icon name={item.icon} size={16} />
              </span>
              {item.name}
            </button>
          ))}
        </div>
        <div className="history-list">
          {["Today", "Previous 7 Days", "Earlier"].map((group) => (
            <section key={group}>
              <p>{group}</p>
              {history
                .filter((chat) => chat.group === group)
                .map((chat) => (
                  <div
                    className={`history-item ${activeConversation === chat.id ? "active" : ""}`}
                    key={chat.id}
                  >
                    <button
                      className="history-open"
                      onClick={() => {
                        setActiveConversation(chat.id);
                        setSelectedAgent(chat.agent);
                        send(chat.title);
                      }}
                    >
                      <Icon name="message" size={14} />
                      <span>{chat.title}</span>
                    </button>
                    <button
                      className="history-delete"
                      aria-label="Delete conversation"
                      onClick={() => setHistory(history.filter((item) => item.id !== chat.id))}
                    >
                      <Icon name="close" size={12} />
                    </button>
                  </div>
                ))}
            </section>
          ))}
        </div>
      </aside>
      <section className="conversation-workspace">
        <header className="conversation-header">
          <div>
            <span className={`agent-avatar ${agent.tone}`}>
              <Icon name={agent.icon} size={19} />
            </span>
            <div>
              <strong>{agent.name}</strong>
              <small>
                {selectedAgent === "auto"
                  ? "Intelligent routing · Prototype"
                  : "Specialised capability · Prototype"}
              </small>
            </div>
          </div>
          <select value={selectedAgent} onChange={(e) => setSelectedAgent(e.target.value)}>
            {agents.map((item) => (
              <option value={item.id} key={item.id}>
                {item.name}
              </option>
            ))}
          </select>
        </header>
        <div className={`conversation-content ${messages.length ? "active" : ""}`}>
          {!messages.length ? (
            <div className="copilot-welcome">
              <div className="copilot-orb">
                <span />
                <i />
                <b />
                <Icon name={agent.icon} size={34} />
              </div>
              <span className="prototype-label">DETERMINISTIC PROTOTYPE</span>
              <h1>Hi Alex, what would you like to explore today?</h1>
              <p>{agent.purpose}</p>
              <div className="welcome-prompts">
                {[...agent.prompts, "Find someone I can learn with", "Do I have any pending forms?"]
                  .slice(0, 6)
                  .map((prompt) => (
                    <button key={prompt} onClick={() => send(prompt)}>
                      <span>
                        <Icon name="sparkles" size={15} />
                      </span>
                      {prompt}
                      <Icon name="arrow" size={14} />
                    </button>
                  ))}
              </div>
            </div>
          ) : (
            <div className="message-stream">
              <div className="employee-message">
                <Avatar initials="MM" tone="indigo" />
                <div>
                  <small>You</small>
                  <p>{messages[0].text}</p>
                </div>
              </div>
              <div className="assistant-message">
                <span className={`agent-avatar ${agent.tone}`}>
                  <Icon name={agent.icon} size={18} />
                </span>
                <div className="assistant-body">
                  <div className="agent-line">
                    <strong>{agent.name}</strong>
                    <span>
                      <Icon name="sparkles" size={11} />
                      AI-generated · Prototype
                    </span>
                  </div>
                  <p>{messages[1].text}</p>
                  <AgentJourney agentId={selectedAgent} />
                  {selectedAgent === "auto" && (
                    <div className={`approval-card ${approval}`}>
                      <div className="approval-head">
                        <span>
                          <Icon name="sparkles" size={18} />
                        </span>
                        <div>
                          <small>PROPOSED ACTION · MOCK EXECUTION</small>
                          <strong>Join a Guild and register for learning</strong>
                        </div>
                      </div>
                      <p>
                        Would you like me to join the AI & Generative AI Guild and help you register
                        for its upcoming learning cohort?
                      </p>
                      {approval === "pending" ? (
                        <div>
                          <Button onClick={approve}>Approve</Button>
                          <Button variant="secondary">Review</Button>
                          <Button variant="ghost" onClick={() => setApproval("declined")}>
                            Decline
                          </Button>
                        </div>
                      ) : (
                        <div className="approval-result">
                          <Icon name={approval === "approved" ? "award" : "close"} size={17} />
                          {approval === "approved"
                            ? "Approved and completed in local prototype state."
                            : "Action declined. Nothing was changed."}
                        </div>
                      )}
                      <footer>
                        <Icon name="shield" size={13} />
                        No external enterprise systems are connected.
                      </footer>
                    </div>
                  )}
                </div>
              </div>
            </div>
          )}
        </div>
        <div className="conversation-composer">
          <div className="agent-context">
            <span>
              <Icon name={agent.icon} size={13} />
              {agent.name}
            </span>
            <small>Prototype mode</small>
          </div>
          {context && (
            <div className="composer-context-chip">
              <Icon name="layers" size={13} />
              <span>Context: {context}</span>
              <button onClick={() => setContext("")} aria-label="Remove context">
                <Icon name="close" size={12} />
              </button>
            </div>
          )}
          <div>
            <textarea
              value={value}
              onChange={(e) => setValue(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter" && !e.shiftKey) {
                  e.preventDefault();
                  send();
                }
              }}
              placeholder="Ask anything about your workplace, interests or opportunities..."
            />
            <button onClick={() => send()} aria-label="Send message">
              <Icon name="send" size={18} />
            </button>
          </div>
          <small>
            GrowSphere Copilot can make mistakes. Review proposed actions before approval.
          </small>
        </div>
      </section>
      <aside className="copilot-context">
        <span className={`context-agent ${agent.tone}`}>
          <Icon name={agent.icon} size={25} />
        </span>
        <h3>{agent.name}</h3>
        <p>{agent.purpose}</p>
        <div>
          <small>CONTEXT IN USE</small>
          <span>
            <Icon name="user" size={14} />
            Your declared interests
          </span>
          <span>
            <Icon name="wifi" size={14} />
            Remote work preference
          </span>
          <span>
            <Icon name="layers" size={14} />3 current Guilds
          </span>
        </div>
        <div>
          <small>CAPABILITIES</small>
          {agent.prompts.slice(0, 3).map((item) => (
            <span key={item}>
              <Icon name="award" size={13} />
              {item}
            </span>
          ))}
        </div>
      </aside>
    </main>
  );
}

function ResultCard({
  icon,
  tone,
  label,
  title,
  detail,
  action,
}: {
  icon: string;
  tone: string;
  label: string;
  title: string;
  detail: string;
  action: string;
}) {
  return (
    <article className="copilot-result">
      <span className={tone}>
        <Icon name={icon} size={19} />
      </span>
      <div>
        <small>{label}</small>
        <strong>{title}</strong>
        <em>{detail}</em>
        <button>
          {action}
          <Icon name="arrow" size={13} />
        </button>
      </div>
    </article>
  );
}

export function ProfilePage() {
  const state = usePrototypeState();
  const [tab, setTab] = useState("Overview");
  const [editing, setEditing] = useState(false);
  const tabs = [
    "Overview",
    "My Guilds",
    "Learning",
    "Contributions",
    "Recognition",
    "Achievements",
    "Preferences",
  ];
  return (
    <main className="module-page profile-page">
      <section className="profile-hero">
        <div className="profile-cover">
          <span />
          <i />
          <b />
        </div>
        <div className="profile-identity">
          <Avatar initials="MM" tone="indigo" size="lg" />
          <div>
            <span className="sync-label">
              <Icon name="wifi" size={11} />
              Synced profile — Demo
            </span>
            <h1>Matthew Mander</h1>
            <p>Software Engineer · DGS</p>
            <div>
              <span>
                <Icon name="users" size={13} />
                Community 04
              </span>
              <span>
                <Icon name="wifi" size={13} />
                Remote
              </span>
              <span>
                <Icon name="compass" size={13} />
                Pune
              </span>
            </div>
          </div>
          <div className="profile-actions">
            <Button variant="secondary" onClick={() => setEditing(true)}>
              Privacy preferences
            </Button>
            <Button onClick={() => setEditing(true)}>
              <Icon name="settings" size={16} />
              Edit profile
            </Button>
          </div>
        </div>
      </section>
      <nav className="profile-tabs">
        {tabs.map((item) => (
          <button className={tab === item ? "active" : ""} onClick={() => setTab(item)} key={item}>
            {item}
          </button>
        ))}
      </nav>
      {tab === "Overview" ? (
        <ProfileOverview state={state} onEdit={() => setEditing(true)} />
      ) : (
        <ProfileTab tab={tab} state={state} />
      )}
      {editing && (
        <Drawer title="Edit your Engagement Passport" onClose={() => setEditing(false)}>
          <InterestEditor current={state.interests} close={() => setEditing(false)} />
        </Drawer>
      )}
    </main>
  );
}

function ProfileOverview({
  state,
  onEdit,
}: {
  state: ReturnType<typeof usePrototypeState>;
  onEdit: () => void;
}) {
  const memberGuilds = directoryGuilds.filter((g) => state.membershipIds.includes(g.id));
  return (
    <div className="profile-layout">
      <div>
        <section className="profile-section">
          <SectionHeader title="About me" action="Edit" onAction={onEdit} />
          <p className="about-copy">
            I’m a software engineer curious about practical AI, thoughtful cloud architecture and
            the human side of building great technology. Outside work, you’ll usually find me taking
            photographs or on a badminton court.
          </p>
        </section>
        <section className="profile-section">
          <SectionHeader title="My interests" action="Manage" onAction={onEdit} />
          <div className="interest-cloud">
            {state.interests.map((item) => (
              <span key={item}>{item}</span>
            ))}
          </div>
        </section>
        <section className="profile-section">
          <SectionHeader title="My Guild progression" />
          <div className="profile-guilds">
            {memberGuilds.map((guild) => {
              const base = guilds.find((g) => g.id === guild.id);
              return (
                <button key={guild.id} onClick={() => navigate(`/guilds/${guild.id}`)}>
                  <GuildArtwork guild={guild} compact />
                  <span>
                    <strong>{guild.name}</strong>
                    <small>
                      {base?.level || "Explorer"} · {base?.xp || 0} XP
                    </small>
                    <div className="module-progress">
                      <i style={{ width: `${base?.progress || 8}%` }} />
                    </div>
                  </span>
                  <Icon name="chevron" size={16} />
                </button>
              );
            })}
          </div>
        </section>
        <section className="profile-section">
          <SectionHeader title="Recent activity" />
          <div className="timeline">
            {state.events.slice(0, 4).map((event) => (
              <div key={event.id}>
                <i />
                <span>
                  <strong>{event.type.replaceAll("_", " ").toLowerCase()}</strong>
                  <small>
                    {event.source} · {event.outcome}
                  </small>
                </span>
                <time>{event.synthetic ? "Sample" : "Live"}</time>
              </div>
            ))}
          </div>
        </section>
      </div>
      <aside>
        <section className="profile-section">
          <SectionHeader title="My engagement journey" />
          <div className="journey-list">
            {[
              [state.membershipIds.length, "Guilds joined"],
              [4, "Learning completions"],
              [3, "Contributions"],
              [5, "Achievements"],
            ].map(([value, label]) => (
              <div key={String(label)}>
                <strong>{value}</strong>
                <span>{label}</span>
              </div>
            ))}
          </div>
          <p className="score-note">Independent activity counts, never a performance score.</p>
        </section>
        <section className="profile-section">
          <SectionHeader title="My skills" action="Edit" onAction={onEdit} />
          <div className="skill-list">
            {["TypeScript", "React", "Cloud architecture", "Prompt engineering", "API design"].map(
              (skill) => (
                <span key={skill}>{skill}</span>
              ),
            )}
          </div>
        </section>
        <section className="profile-section recognition-preview">
          <SectionHeader title="Recent recognition" />
          <span>
            <Icon name="heart" size={20} />
          </span>
          <p>
            “Alex made our first agent prototype feel achievable and brought everyone into the
            learning.”
          </p>
          <small>From Kamya Bandi · AI Guild</small>
        </section>
      </aside>
    </div>
  );
}

function InterestEditor({ current, close }: { current: string[]; close: () => void }) {
  const [selected, setSelected] = useState(current);
  const all = [
    "Generative AI",
    "Cloud Computing",
    "Photography",
    "Badminton",
    "Design",
    "Data Engineering",
    "Social Impact",
    "Gaming",
  ];
  return (
    <div className="interest-editor">
      <p>Choose interests used for voluntary recommendations. You can change these at any time.</p>
      <div>
        {all.map((item) => (
          <button
            key={item}
            className={selected.includes(item) ? "active" : ""}
            onClick={() =>
              setSelected(
                selected.includes(item) ? selected.filter((i) => i !== item) : [...selected, item],
              )
            }
          >
            {selected.includes(item) && <Icon name="award" size={13} />}
            {item}
          </button>
        ))}
      </div>
      <label>
        Introduction
        <textarea defaultValue="I’m a software engineer curious about practical AI, cloud architecture and learning with others." />
      </label>
      <label className="toggle-row">
        <span>
          <strong>AI personalisation</strong>
          <small>Use declared interests to improve recommendations.</small>
        </span>
        <input type="checkbox" defaultChecked />
      </label>
      <label className="toggle-row">
        <span>
          <strong>People matching opt-in</strong>
          <small>Appear in interest-based colleague suggestions.</small>
        </span>
        <input type="checkbox" defaultChecked />
      </label>
      <Button
        onClick={() => {
          actions.updateProfile({ interests: selected });
          close();
        }}
      >
        Save preferences
      </Button>
    </div>
  );
}

function ProfileTab({ tab, state }: { tab: string; state: ReturnType<typeof usePrototypeState> }) {
  const content: Record<string, string[]> = {
    "My Guilds": state.membershipIds.map(
      (id) => directoryGuilds.find((g) => g.id === id)?.name || id,
    ),
    Learning: [
      "Agentic AI Engineering — 40% complete",
      "Prompt Engineering Foundations — Completed",
      "Cloud Architecture Circle — Cohort member",
    ],
    Contributions: [
      "Shared: Practical guide to MCP tools",
      "Contributed to the AI Innovation POC",
      "Completed December photography prompt",
    ],
    Recognition: [
      "Appreciation from Kamya Bandi",
      "Recognition given to Yatan Dua",
      "Team Player acknowledgement",
    ],
    Achievements: achievementsCatalog.slice(0, 5).map((item) => item.name),
    Preferences: [
      "Virtual-first activities",
      "People matching: On",
      "AI personalisation: On",
      "Profile visibility: DGS employees",
    ],
  };
  return (
    <section className="profile-tab-content">
      <PageHeader
        title={tab}
        description={`A focused view of Alex’s ${tab.toLowerCase()} as part of the Engagement Passport.`}
      />
      <div className="profile-tab-grid">
        {(content[tab] || []).map((item, index) => (
          <article key={item}>
            <span>
              <Icon
                name={tab === "Achievements" ? "award" : tab === "Learning" ? "book" : "activity"}
                size={20}
              />
            </span>
            <small>{tab}</small>
            <h3>{item}</h3>
            <p>
              {index % 2
                ? "Connected to your voluntary GrowSphere journey."
                : "Updated from shared prototype activity."}
            </p>
            <button>
              View details
              <Icon name="arrow" size={14} />
            </button>
          </article>
        ))}
      </div>
    </section>
  );
}

export function AchievementsPage() {
  const [filter, setFilter] = useState("All");
  const [selected, setSelected] = useState<(typeof achievementsCatalog)[number] | null>(null);
  const filtered = achievementsCatalog.filter(
    (item) =>
      filter === "All" ||
      (filter === "Unlocked" && item.progress === 100) ||
      (filter === "In progress" && item.progress < 100),
  );
  return (
    <main className="module-page achievements-page">
      <PageHeader
        eyebrow="Your collection"
        title="My Achievements"
        description="Every contribution is a step forward."
      />
      <div className="achievement-banner">
        <div>
          <span>
            <Icon name="award" size={26} />
          </span>
          <div>
            <small>COLLECTION PROGRESS</small>
            <h2>5 achievements unlocked</h2>
            <p>
              Keep learning, sharing and collaborating—your next milestone is closer than you think.
            </p>
          </div>
        </div>
        <div className="achievement-mini-row">
          {achievements.map((item) => (
            <span className={item.tone} key={item.id}>
              <Icon name={item.icon} size={20} />
            </span>
          ))}
        </div>
      </div>
      <div className="achievement-toolbar">
        <Chips
          items={["All", "Unlocked", "In progress", "Not yet unlocked"]}
          selected={filter}
          onChange={setFilter}
        />
        <select aria-label="Guild filter">
          <option>All Guilds</option>
          <option>AI & Generative AI</option>
          <option>Photography</option>
          <option>Badminton</option>
        </select>
      </div>
      <div className="achievement-catalog">
        {filtered.map((item) => (
          <button
            className={item.progress < 100 ? "locked" : ""}
            key={item.id}
            onClick={() => setSelected(item)}
          >
            <span className={`large-badge ${item.tone}`}>
              <i />
              <Icon name={item.icon} size={28} />
            </span>
            <small>{item.category}</small>
            <h3>{item.name}</h3>
            <p>{item.description}</p>
            <em>{item.guild}</em>
            <div className="module-progress">
              <i style={{ width: `${item.progress}%` }} />
            </div>
            <footer>
              <span>
                {item.progress === 100 ? `Unlocked ${item.unlocked}` : `${item.progress}% progress`}
              </span>
              <Icon name="chevron" size={14} />
            </footer>
          </button>
        ))}
      </div>
      {selected && (
        <Drawer title={selected.name} onClose={() => setSelected(null)}>
          <div className="achievement-detail">
            <span className={`large-badge ${selected.tone}`}>
              <i />
              <Icon name={selected.icon} size={42} />
            </span>
            <span>{selected.progress === 100 ? "Achievement unlocked" : "In progress"}</span>
            <h3>{selected.name}</h3>
            <p>{selected.description}</p>
            <dl>
              <div>
                <dt>Guild</dt>
                <dd>{selected.guild}</dd>
              </div>
              <div>
                <dt>Unlock criteria</dt>
                <dd>{selected.description}</dd>
              </div>
              <div>
                <dt>Current progress</dt>
                <dd>{selected.progress}%</dd>
              </div>
            </dl>
            <div className="module-progress">
              <i style={{ width: `${selected.progress}%` }} />
            </div>
            <Button onClick={() => navigate("/discover")}>Explore related opportunities</Button>
          </div>
        </Drawer>
      )}
    </main>
  );
}

export function RewardsPage() {
  const wallets = [
    { id: "guild-ai-generative-ai", name: "AI & Generative AI", xp: 850, rp: 180, tone: "indigo" },
    { id: "guild-photography", name: "Photography", xp: 240, rp: 60, tone: "orange" },
    { id: "guild-badminton", name: "Badminton", xp: 420, rp: 95, tone: "green" },
  ];
  const [guildId, setGuildId] = useState(wallets[0].id);
  const [reward, setReward] = useState<string | null>(null);
  const wallet = wallets.find((item) => item.id === guildId)!;
  const rewards = [
    ["Learning Library Pass", "Learning subscription", 140, "book", "blue"],
    ["Certification Support", "Books & certifications", 220, "award", "gold"],
    ["GrowSphere Desk Kit", "Dentsu merchandise", 90, "gift", "violet"],
    ["Creative Workshop", "Experience reward", 180, "camera", "pink"],
    ["Gift Voucher", "Gift vouchers", 160, "gift", "green"],
  ];
  return (
    <main className="module-page rewards-page">
      <PageHeader
        eyebrow="Catalogue preview"
        title="My Rewards"
        description="Guild Reward Points are separate balances for future approved rewards. Lifetime Guild XP is never spent."
      />
      <div className="preview-ribbon">
        <Icon name="help" size={17} />
        <span>
          Reward redemption is not available in the hackathon MVP. Catalogue items and point costs
          are illustrative.
        </span>
      </div>
      <div className="wallet-selector">
        {wallets.map((item) => (
          <button
            className={guildId === item.id ? "active" : ""}
            onClick={() => setGuildId(item.id)}
            key={item.id}
          >
            <span className={item.tone}>
              <Icon name="layers" size={18} />
            </span>
            <div>
              <strong>{item.name}</strong>
              <small>{item.rp} available RP</small>
            </div>
          </button>
        ))}
      </div>
      <section className={`wallet-card ${wallet.tone}`}>
        <div>
          <small>GUILD REWARD WALLET</small>
          <h2>{wallet.name}</h2>
          <p>Points stay within this Guild and cannot be transferred or combined.</p>
        </div>
        <div className="wallet-balances">
          <div>
            <span>Available reward points</span>
            <strong>
              {wallet.rp}
              <small> RP</small>
            </strong>
          </div>
          <div>
            <span>Lifetime Guild XP</span>
            <strong>
              {wallet.xp}
              <small> XP</small>
            </strong>
          </div>
        </div>
      </section>
      <div className="reward-layout">
        <section>
          <SectionHeader eyebrow="Preview catalogue" title="Explore future rewards" />
          <div className="reward-grid">
            {rewards.map(([title, category, cost, icon, tone]) => (
              <button key={String(title)} onClick={() => setReward(String(title))}>
                <div className={`reward-art ${tone}`}>
                  <Icon name={String(icon)} size={28} />
                  <i />
                  <b />
                </div>
                <small>{category}</small>
                <h3>{title}</h3>
                <div>
                  <strong>{cost} RP</strong>
                  <span>Preview</span>
                </div>
                <footer>
                  View reward
                  <Icon name="arrow" size={14} />
                </footer>
              </button>
            ))}
          </div>
        </section>
        <aside className="transaction-card">
          <SectionHeader title="Recent wallet activity" />
          {[
            ["+40 RP", "Learning contribution", "10 Dec"],
            ["+25 RP", "Community challenge", "7 Dec"],
            ["+15 RP", "Knowledge resource", "1 Dec"],
          ].map(([amount, label, date]) => (
            <div key={label}>
              <span>
                <strong>{label}</strong>
                <small>{date}</small>
              </span>
              <em>{amount}</em>
            </div>
          ))}
        </aside>
      </div>
      {reward && (
        <Drawer title={reward} onClose={() => setReward(null)}>
          <div className="reward-detail">
            <span>
              <Icon name="gift" size={36} />
            </span>
            <h3>Reward catalogue preview</h3>
            <p>
              Reward redemption will become available subject to organisational reward policies and
              programme approval.
            </p>
            <div className="preview-notice">
              <Icon name="shield" size={17} />
              <span>No points have been deducted and no fulfilment request has been created.</span>
            </div>
            <Button onClick={() => setReward(null)}>Got it</Button>
          </div>
        </Drawer>
      )}
    </main>
  );
}

export function InsightsPage() {
  const state = usePrototypeState();
  const liveMetrics = getLiveMetrics(state);
  const joinedLive = state.events.filter(
    (event) => event.type === "GUILD_JOINED" && !event.synthetic,
  ).length;
  const aiActions = liveMetrics.aiTasksCompleted;
  const kpis = [
    ["Employee activation rate", "71%", "+4.2%", "Synthetic"],
    ["Meaningfully active employees", String(liveMetrics.meaningfulEmployees), "Session", "Live"],
    ["New joiner activation rate", "64%", "+5.6%", "Synthetic"],
    ["Learning completions", String(liveMetrics.learningCompletions), "Session", "Live"],
    ["Repeat participation rate", "58%", "+3.4%", "Synthetic"],
    ["AI tasks completed", String(aiActions), "Session", "Live"],
    ["Cross-team connections", "214", "+9.1%", "Synthetic"],
    ["Employees recognised", String(liveMetrics.employeesRecognised), "Session", "Live"],
  ];
  return (
    <main className="module-page insights-page">
      <PageHeader
        eyebrow="Authorised demo role"
        title="Engagement Intelligence"
        description="Understand participation, inclusion, collaboration and employee growth across DGS."
        actions={
          <>
            <select>
              <option>Last 30 days</option>
              <option>Last 7 days</option>
              <option>Last 90 days</option>
              <option>Prototype session</option>
            </select>
            <Button variant="secondary">
              <Icon name="activity" size={16} />
              Refresh
            </Button>
          </>
        }
      />
      <div className="data-source-banner">
        <span>
          <i />
          Live prototype activity
        </span>
        <span>
          <i />
          Synthetic historical data
        </span>
        <p>Aggregate demo data only · Minimum cohort threshold: 10 employees</p>
      </div>
      <div className="kpi-grid">
        {kpis.map(([label, value, trend, source]) => (
          <article key={label}>
            <header>
              <span>{label}</span>
              <Icon name="help" size={14} />
            </header>
            <strong>{value}</strong>
            <footer>
              <em className={source === "Live" ? "live" : ""}>{trend}</em>
              <span>{source}</span>
            </footer>
          </article>
        ))}
      </div>
      <div className="analytics-grid">
        <section className="analytics-card engagement-gap">
          <SectionHeader eyebrow="Sample history" title="Bridging the engagement gap" />
          <p>
            Meaningful participation rate relative to eligible employees by working arrangement.
          </p>
          <div className="bar-chart">
            {[
              ["Remote", 68],
              ["Hybrid", 74],
              ["In-office", 76],
            ].map(([label, value]) => (
              <div key={String(label)}>
                <span>{label}</span>
                <i>
                  <b style={{ width: `${value}%` }} />
                </i>
                <strong>{value}%</strong>
              </div>
            ))}
          </div>
          <div className="analytics-insight">
            <Icon name="activity" size={17} />
            <span>
              <strong>8 percentage point gap</strong>Remote participation remains below in-office
              participation in the sample dataset.
            </span>
          </div>
        </section>
        <section className="analytics-card activation-funnel">
          <SectionHeader eyebrow="Unique employees" title="Activation funnel" />
          <p>Joining is tracked separately from meaningful participation.</p>
          <div>
            {[
              ["Discover", 1840],
              ["Join", 1520 + joinedLive],
              ["Participate", 1284],
              ["Contribute", 692],
              ["Return", 514],
            ].map(([label, value], index) => (
              <span key={String(label)} style={{ width: `${100 - index * 10}%` }}>
                <strong>{label}</strong>
                <em>{value}</em>
              </span>
            ))}
          </div>
        </section>
      </div>
      <section className="analytics-card guild-table">
        <SectionHeader eyebrow="Aggregate data" title="Guild engagement" />
        <div className="table-scroll">
          <table>
            <thead>
              <tr>
                <th>Guild</th>
                <th>Category</th>
                <th>Members</th>
                <th>Active participants</th>
                <th>Learning completions</th>
                <th>Contributions</th>
                <th>Upcoming</th>
              </tr>
            </thead>
            <tbody>
              {directoryGuilds.slice(0, 6).map((guild) => (
                <tr key={guild.id}>
                  <td>
                    <span style={{ background: guild.accent }} />
                    {guild.name}
                  </td>
                  <td>{guild.category}</td>
                  <td>
                    {guild.members +
                      (state.membershipIds.includes(guild.id) &&
                      !["guild-ai-generative-ai", "guild-photography", "guild-badminton"].includes(
                        guild.id,
                      )
                        ? 1
                        : 0)}
                  </td>
                  <td>{Math.round(guild.members * 0.62)}</td>
                  <td>{Math.round(guild.members * 0.18)}</td>
                  <td>{Math.round(guild.members * 0.12)}</td>
                  <td>{guild.activities}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
      <div className="analytics-grid">
        <section className="analytics-card agent-analytics">
          <SectionHeader eyebrow="Prototype + sample" title="Agentic AI impact" />
          <div className="agent-kpis">
            {[
              ["Conversations", 147 + aiActions],
              ["Approved actions", 42],
              ["Completed", 39],
              ["Declined", 8],
            ].map(([label, value]) => (
              <div key={String(label)}>
                <strong>{value}</strong>
                <span>{label}</span>
              </div>
            ))}
          </div>
          <div className="agent-bars">
            {agents.slice(1).map((agent, index) => (
              <div key={agent.id}>
                <span>{agent.name.replace(" Agent", "")}</span>
                <i>
                  <b style={{ width: `${86 - index * 8}%` }} />
                </i>
              </div>
            ))}
          </div>
          <div className="execution-funnel">
            Request <Icon name="chevron" size={13} /> Proposed <Icon name="chevron" size={13} />{" "}
            Approval <Icon name="chevron" size={13} /> Mock execution{" "}
            <Icon name="chevron" size={13} /> Completion
          </div>
        </section>
        <section className="analytics-card">
          <SectionHeader title="Recognition & collaboration" />
          <div className="collaboration-grid">
            {[
              ["186", "Gave appreciation"],
              ["203", "Received appreciation"],
              ["214", "Cross-team introductions"],
              ["62", "Cross-community connections"],
              ["31", "Employee-led initiatives"],
              ["18", "Collaborative projects"],
            ].map(([value, label]) => (
              <div key={label}>
                <strong>{value}</strong>
                <span>{label}</span>
              </div>
            ))}
          </div>
          <p className="analytics-footnote">
            Approved introductions are not counted as completed human connections.
          </p>
        </section>
      </div>
      <section className="analytics-card activity-table">
        <SectionHeader eyebrow="Synthetic demo log" title="Recent prototype activity" />
        <table>
          <thead>
            <tr>
              <th>Timestamp</th>
              <th>Activity type</th>
              <th>Source</th>
              <th>Outcome</th>
              <th>Mode</th>
            </tr>
          </thead>
          <tbody>
            {state.events.slice(0, 7).map((event) => (
              <tr key={event.id}>
                <td>
                  {new Date(event.timestamp).toLocaleString([], {
                    month: "short",
                    day: "numeric",
                    hour: "2-digit",
                    minute: "2-digit",
                  })}
                </td>
                <td>{event.type.replaceAll("_", " ")}</td>
                <td>{event.source}</td>
                <td>{event.outcome}</td>
                <td>
                  <span className={event.executionMode.toLowerCase()}>{event.executionMode}</span>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>
    </main>
  );
}

export function CommunitiesPage() {
  return (
    <main className="module-page">
      <PageHeader
        eyebrow="Organisational communities"
        title="DGS Communities"
        description="Stay connected to your assigned community and discover what is happening across DGS."
      />
      <section className="my-community-card">
        <div className="community-number">
          <span>04</span>
          <i />
          <b />
        </div>
        <div>
          <small>YOUR ASSIGNED COMMUNITY</small>
          <h2>Community 04</h2>
          <p>
            Your organisational home for shared updates, events and connections. Communities are
            distinct from voluntary interest-based Guilds.
          </p>
          <div className="community-stats">
            <span>
              <strong>291</strong> members
            </span>
            <span>
              <strong>4</strong> upcoming events
            </span>
            <span>
              <strong>3</strong> representatives
            </span>
          </div>
          <Button onClick={() => navigate("/events")}>View community events</Button>
        </div>
        <aside>
          <small>LATEST ANNOUNCEMENT</small>
          <strong>Community Sports Tournament registrations are open</strong>
          <span>18 December · Pune Office</span>
          <div className="mini-avatars">
            <Avatar initials="KB" tone="violet" size="sm" />
            <Avatar initials="DB" tone="blue" size="sm" />
            <Avatar initials="SR" tone="green" size="sm" />
          </div>
        </aside>
      </section>
      <section>
        <SectionHeader eyebrow="Read-only directory" title="All DGS Communities" />
        <div className="community-grid">
          {communities.map((community) => (
            <article
              className={community.id === "community-04" ? "assigned" : ""}
              key={community.id}
            >
              <div className={`community-tile ${community.tone}`}>
                {community.name.slice(-2)}
                <i />
              </div>
              <div>
                <span>{community.id === "community-04" ? "Your community" : "DGS community"}</span>
                <h3>{community.name}</h3>
                <p>{community.activity}</p>
                <footer>
                  <small>{community.members} members</small>
                  <small>{community.events} upcoming</small>
                </footer>
                <button>
                  View Community
                  <Icon name="arrow" size={14} />
                </button>
              </div>
            </article>
          ))}
        </div>
      </section>
    </main>
  );
}

export function EventsPage() {
  const state = usePrototypeState();
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState("All events");
  const [toast, setToast] = useState("");
  const filtered = eventsCatalog.filter(
    (event) =>
      (category === "All events" || event.category === category) &&
      `${event.title} ${event.source}`.toLowerCase().includes(query.toLowerCase()),
  );
  const register = (event: (typeof eventsCatalog)[number]) => {
    const result = actions.registerEvent(event.id);
    setToast(result.message);
  };
  return (
    <main className="module-page events-page">
      <PageHeader
        eyebrow="Around DGS"
        title="Events"
        description="Discover opportunities to learn, meet and participate—wherever you are."
        actions={
          <div className="view-toggle">
            <button className="active">
              <Icon name="layers" size={16} />
              List
            </button>
            <button>
              <Icon name="calendar" size={16} />
              Calendar
            </button>
          </div>
        }
      />
      <div className="module-toolbar">
        <label className="module-search">
          <Icon name="search" size={18} />
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search events, organisers or activities..."
          />
        </label>
        <select>
          <option>Upcoming</option>
          <option>This week</option>
          <option>This month</option>
        </select>
        <select>
          <option>All modes</option>
          <option>Virtual</option>
          <option>In-person</option>
          <option>Hybrid</option>
        </select>
      </div>
      <Chips
        items={[
          "All events",
          "Guild Meetups",
          "Learning Sessions",
          "Sports",
          "Hackathons",
          "Annual Awards",
          "Social Activities",
          "Challenges",
          "Community Events",
        ]}
        selected={category}
        onChange={setCategory}
      />
      <section className="event-feature">
        <div>
          <small>FEATURED · HYBRID</small>
          <h2>NXT24 Hackathon Showcase</h2>
          <p>See new ideas built across DGS, meet the teams and celebrate practical innovation.</p>
          <div>
            <span>
              <Icon name="calendar" size={15} />
              17 Jan · 11:00 AM IST
            </span>
            <span>
              <Icon name="users" size={15} />
              210 interested
            </span>
          </div>
          <Button onClick={() => navigate("/events/event-nxt24")}>View event</Button>
        </div>
        <div className="event-feature-art">
          <span>
            <Icon name="lightbulb" size={34} />
          </span>
          <i />
          <b />
          <em />
        </div>
      </section>
      <section>
        <SectionHeader eyebrow={`${filtered.length} upcoming`} title="Find your next activity" />
        <div className="event-grid">
          {filtered.map((event) => (
            <article key={event.id}>
              <div className={`event-cover ${event.accent}`}>
                <span>
                  <Icon
                    name={
                      event.category === "Sports"
                        ? "activity"
                        : event.category === "Challenges"
                          ? "camera"
                          : "calendar"
                    }
                    size={25}
                  />
                </span>
                <i />
                <b />
                <em>{event.mode}</em>
              </div>
              <div className="event-card-body">
                <small>
                  {event.category} · {event.source}
                </small>
                <h3>{event.title}</h3>
                <div>
                  <span>
                    <Icon name="calendar" size={14} />
                    {event.date} · {event.time}
                  </span>
                  {event.location && (
                    <span>
                      <Icon name="compass" size={14} />
                      {event.location}
                    </span>
                  )}
                </div>
                <footer>
                  <span>
                    <Icon name="users" size={14} />
                    {event.people} participants
                  </span>
                  {state.registeredEventIds.includes(event.id) ? (
                    <button className="registered">Registered</button>
                  ) : event.guildId ? (
                    <button onClick={() => register(event)}>Register</button>
                  ) : (
                    <button onClick={() => navigate(`/events/${event.id}`)}>View details</button>
                  )}
                </footer>
              </div>
            </article>
          ))}
        </div>
      </section>
      {toast && <Toast message={toast} onClose={() => setToast("")} />}
    </main>
  );
}

export function TeaPage() {
  const [create, setCreate] = useState(false);
  return (
    <main className="module-page tea-page">
      <PageHeader
        eyebrow="Future experience · Preview"
        title="Good conversations start with a shared interest."
        description="Discover colleagues who are curious about the same things you are."
        actions={
          <Button onClick={() => setCreate(true)}>
            <Icon name="coffee" size={17} />
            Create a topic
          </Button>
        }
      />
      <div className="preview-ribbon">
        <Icon name="help" size={17} />
        <span>
          Preview with sample colleagues, kept in this browser. It doesn’t send real invitations
          or create meetings; “Add to calendar” downloads a file for your own calendar.
        </span>
      </div>
      <TeaFlow />
      {create && (
        <Drawer title="Create a conversation topic" onClose={() => setCreate(false)}>
          <form className="module-form">
            <div className="preview-notice">
              <Icon name="help" size={17} />
              <span>Preview only. This form will not publish a topic.</span>
            </div>
            <label>
              Topic title
              <input placeholder="What would you like to discuss?" />
            </label>
            <label>
              Category
              <select>
                <option>Technology</option>
                <option>Creative</option>
                <option>Career & Learning</option>
                <option>Casual Conversations</option>
              </select>
            </label>
            <label>
              Conversation starter
              <textarea placeholder="Add a welcoming prompt..." />
            </label>
            <Button type="button" onClick={() => setCreate(false)}>
              Save preview
            </Button>
          </form>
        </Drawer>
      )}
    </main>
  );
}

const MEETING_API = (
  process.env.NEXT_PUBLIC_MEETING_API_URL ?? "https://d2l4s3i512978c.cloudfront.net/app/8000"
).replace(/\/$/, "");
type OngoingGame = { meeting_code: string; meeting_title: string; player_count: number; status: string; game_type?: string };
type LiveGame = { key: "scribble" | "uno"; label: string };
/** Catalogue games that have a real, playable version. */
const LIVE_GAMES: Record<string, LiveGame> = {
  "game-sketch": { key: "scribble", label: "Sketch & Guess" },
  "game-uno": { key: "uno", label: "UNO" },
};
const gameLabel = (type?: string) => (type === "uno" ? "UNO" : "Sketch & Guess");
const roomPath = (code: string, name: string, game: string = "scribble") =>
  `/games/room/${encodeURIComponent(code)}?play=1&name=${encodeURIComponent(name)}${game === "uno" ? "&game=uno" : ""}`;

const SKETCH_GAME = "game-sketch"; // default game in the Create room drawer

/** Open Scribble rooms from meeting-platform, plus start/join actions. */
function useLiveRooms(player: string) {
  const [rooms, setRooms] = useState<OngoingGame[] | null | undefined>(undefined);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    let alive = true;
    const load = () =>
      fetch(`${MEETING_API}/api/games/ongoing`, { cache: "no-store" })
        .then((response) => (response.ok ? (response.json() as Promise<OngoingGame[]>) : null))
        .catch(() => null)
        .then((list) => alive && setRooms(list));
    load();
    const timer = setInterval(load, 5000);
    return () => {
      alive = false;
      clearInterval(timer);
    };
  }, []);

  const join = (roomCode: string, game?: string) => navigate(roomPath(roomCode, player, game));
  const start = async (title?: string, game: string = "scribble") => {
    setBusy(true);
    setError("");
    try {
      const response = await fetch(`${MEETING_API}/api/meetings`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ title: title?.trim() || `${player.split(" ")[0]}'s ${gameLabel(game)}`, host_name: player }),
      });
      if (!response.ok) throw new Error(`Could not create the room (${response.status}).`);
      const room = (await response.json()) as { code: string };
      join(room.code, game);
      return true;
    } catch (problem) {
      setError(problem instanceof Error ? problem.message : "Could not create the room.");
      return false;
    } finally {
      setBusy(false);
    }
  };
  return { rooms, busy, error, join, start };
}

function GamesPage() {
  const state = usePrototypeState();
  const persona = personaById(state.activePersonaId);
  const [create, setCreate] = useState(false);
  const [code, setCode] = useState("");
  const [roomName, setRoomName] = useState("");
  const [gameId, setGameId] = useState(SKETCH_GAME);
  const live = useLiveRooms(persona.name);
  const rooms = [
    ["Friday AI Trivia", "Kamya Bandi", "Quiz Arena", "8 / 16", "Friday · 5 PM"],
    ["Community Word Games", "Community 04", "Word Code", "9 / 10", "Monday · 1 PM"],
    ["Remote Team Fun Room", "Shravya Raja", "Fun Friday Room", "12 / 30", "Friday · 3 PM"],
  ];
  return (
    <main className="module-page games-page">
      <PageHeader
        eyebrow="Sketch & Guess and UNO are live"
        title="Game Rooms"
        description="Take a break, share a laugh and connect through lightweight social play."
        actions={
          <>
            <Button
              variant="secondary"
              onClick={() => {
                sessionStorage.setItem(
                  "growsphere-copilot-prompt",
                  "Find a recreational activity for my remote team",
                );
                navigate("/copilot");
              }}
            >
              <Icon name="sparkles" size={16} />
              Find activities for me
            </Button>
            <Button onClick={() => setCreate(true)}>
              <Icon name="gamepad" size={17} />
              Create room
            </Button>
          </>
        }
      />
      <section className="games-hero">
        <div>
          <small>SOCIAL PLAY, YOUR WAY</small>
          <h2>A little play goes a long way.</h2>
          <p>
            Original, low-pressure game experiences designed to make distributed teams feel closer.
          </p>
          <span>Sketch & Guess and UNO are live. The other games are previews.</span>
        </div>
        <div className="game-hero-art">
          <span>?</span>
          <i />
          <b />
          <em />
        </div>
      </section>
      <section>
        <SectionHeader eyebrow="Original game concepts" title="Choose a game" />
        <div className="game-grid">
          {games.map((game) => (
            <article key={game.id}>
              <div className={`game-art ${game.tone}`}>
                <span>
                  <Icon name={game.icon} size={30} />
                </span>
                <i />
                <b />
                <em>{LIVE_GAMES[game.id] ? "Live" : "Preview"}</em>
              </div>
              <small>{game.category}</small>
              <h3>{game.title}</h3>
              <p>{game.description}</p>
              <footer>
                <span>
                  <Icon name="users" size={13} />
                  {game.players}
                </span>
                <span>
                  <Icon name="clock" size={13} />
                  {game.duration}
                </span>
              </footer>
              {LIVE_GAMES[game.id] ? (
                <>
                  <button
                    onClick={() => live.start(undefined, LIVE_GAMES[game.id].key)}
                    disabled={live.busy || live.rooms === null}
                    title={live.rooms === null ? "The game service is not reachable right now" : undefined}
                  >
                    {live.busy ? "Creating room…" : live.rooms === null ? "Game service offline" : "Play now"}
                    <Icon name="arrow" size={14} />
                  </button>
                  {live.error && <p className="room-note is-error">{live.error}</p>}
                </>
              ) : (
                <button>
                  View game preview
                  <Icon name="arrow" size={14} />
                </button>
              )}
            </article>
          ))}
        </div>
      </section>
      <section>
        <SectionHeader eyebrow="Open now and scheduled" title="Room discovery" />
        <form
          className="room-toolbar"
          onSubmit={(event) => {
            event.preventDefault();
            if (code.trim()) live.join(code.trim().toUpperCase());
          }}
        >
          <label>
            Room code
            <input value={code} onChange={(event) => setCode(event.target.value)} placeholder="e.g. AB12CD" />
          </label>
          <Button type="submit" variant="secondary" disabled={!code.trim() || live.rooms === null}>
            Join with code
          </Button>
        </form>
        {live.error && <p className="room-note is-error">{live.error}</p>}
        {live.rooms === null && (
          <p className="room-note">Live rooms are unavailable right now. The examples below still show.</p>
        )}
        <div className="room-list">
          {live.rooms?.map((room) => (
            <article key={room.meeting_code}>
              <span>
                <Icon name="gamepad" size={19} />
              </span>
              <div>
                <small>{gameLabel(room.game_type)} · Live room</small>
                <h3>{room.meeting_title}</h3>
                <p>Code {room.meeting_code}</p>
              </div>
              <div>
                <span>
                  <Icon name="users" size={13} />
                  {room.player_count} player{room.player_count === 1 ? "" : "s"}
                </span>
                <span>
                  <Icon name="clock" size={13} />
                  {room.status === "playing" ? "Playing now" : "In lobby"}
                </span>
              </div>
              <Button onClick={() => live.join(room.meeting_code, room.game_type)}>Join room</Button>
            </article>
          ))}
          {live.rooms && live.rooms.length === 0 && (
            <p className="room-note">No live rooms yet. Start Sketch & Guess or UNO to open the first one.</p>
          )}
          {rooms.map(([name, host, game, people, time]) => (
            <article key={name}>
              <span>
                <Icon name="gamepad" size={19} />
              </span>
              <div>
                <small>{game} · Preview room</small>
                <h3>{name}</h3>
                <p>Hosted by {host}</p>
              </div>
              <div>
                <span>
                  <Icon name="users" size={13} />
                  {people}
                </span>
                <span>
                  <Icon name="calendar" size={13} />
                  {time}
                </span>
              </div>
              <Button variant="secondary">View room</Button>
            </article>
          ))}
        </div>
      </section>
      {create && (
        <Drawer title="Create a Game Room" onClose={() => setCreate(false)}>
          <form className="module-form" onSubmit={(event) => event.preventDefault()}>
            <div className="preview-notice">
              <Icon name="gamepad" size={17} />
              <span>
                {LIVE_GAMES[gameId]
                  ? `${LIVE_GAMES[gameId].label} starts a real room now and takes you into it.`
                  : "This game is a visual preview. No multiplayer session will be launched."}
              </span>
            </div>
            <label>
              Room name
              <input
                value={roomName}
                onChange={(event) => setRoomName(event.target.value)}
                placeholder="e.g. Friday Team Trivia"
              />
            </label>
            <label>
              Game
              <select value={gameId} onChange={(event) => setGameId(event.target.value)}>
                {games.map((game) => (
                  <option key={game.id} value={game.id}>
                    {game.title}
                  </option>
                ))}
              </select>
            </label>
            <label>
              Preferred time
              <input type="datetime-local" />
            </label>
            <label>
              Participant limit
              <input type="number" defaultValue="12" />
            </label>
            <label>
              Visibility
              <select>
                <option>Everyone at DGS</option>
                <option>My Guilds</option>
                <option>My Community</option>
              </select>
            </label>
            {live.error && LIVE_GAMES[gameId] && <p className="room-note is-error">{live.error}</p>}
            <Button
              type="button"
              disabled={live.busy || (!!LIVE_GAMES[gameId] && live.rooms === null)}
              onClick={async () => {
                const liveGame = LIVE_GAMES[gameId];
                if (!liveGame) return setCreate(false);
                if (await live.start(roomName, liveGame.key)) {
                  setRoomName("");
                  setCreate(false);
                }
              }}
            >
              {LIVE_GAMES[gameId] ? (live.busy ? "Creating room…" : "Create room and play") : "Save room preview"}
            </Button>
          </form>
        </Drawer>
      )}
    </main>
  );
}

export function SettingsPage() {
  const state = usePrototypeState();
  const [confirmReset, setConfirmReset] = useState(false);
  const [directory, setDirectory] = useState<DirectoryEmployee[] | null>(null);
  const [directoryError, setDirectoryError] = useState(false);
  const [query, setQuery] = useState("");
  const [shuffleSeed, setShuffleSeed] = useState(0);

  useEffect(() => {
    let cancelled = false;
    fetchAllEmployees()
      .then((all) => {
        if (!cancelled) setDirectory(all);
      })
      .catch(() => {
        if (!cancelled) setDirectoryError(true);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const current = personaById(state.activePersonaId);

  // No hardcoded name list: 10 random real employees from the live
  // directory, re-rolled with "Shuffle", or a live name/role search across
  // all of them -- so picking a demo login never depends on a name baked
  // into the frontend.
  const shown = useMemo(() => {
    if (!directory) return [];
    const q = query.trim().toLowerCase();
    if (q) {
      return directory
        .filter((p) => p.name.toLowerCase().includes(q) || p.role.toLowerCase().includes(q))
        .slice(0, 10);
    }
    const pool = [...directory];
    for (let i = pool.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [pool[i], pool[j]] = [pool[j], pool[i]];
    }
    return pool.slice(0, 10);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [directory, query, shuffleSeed]);

  const choose = (person: DirectoryEmployee) => {
    adoptAsPersona(person);
    prototypeStore.setPersona(person.id);
  };

  return (
    <main className="module-page settings-page">
      <PageHeader
        eyebrow="Hackathon utility"
        title="Demo Settings"
        description="Switch who you're logged in as and restore the canonical demonstration dataset. This is not production authentication."
      />
      <section className="demo-settings-card">
        <SectionHeader title="Demo persona" />
        <p>
          Currently logged in as <strong>{current.name}</strong> · {current.role}
        </p>
        <div className="persona-search-row">
          <input
            type="search"
            placeholder="Search any employee by name or role"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
          />
          <Button variant="secondary" onClick={() => setShuffleSeed((n) => n + 1)}>
            Shuffle
          </Button>
        </div>
        {directoryError && (
          <p className="persona-selector-error">
            Couldn't reach the employee directory -- staying on {current.name}.
          </p>
        )}
        <div className="persona-selector">
          {shown.map((person) => (
            <button
              className={state.activePersonaId === person.id ? "active" : ""}
              key={person.id}
              onClick={() => choose(person)}
            >
              <Avatar initials={person.initials} tone="indigo" size="lg" />
              <span>
                <strong>{person.name}</strong>
                <small>{person.role}</small>
                <em>{person.team ?? "GrowSphere"}</em>
              </span>
              {state.activePersonaId === person.id && <Icon name="award" size={18} />}
            </button>
          ))}
          {directory && shown.length === 0 && <p>No one matches "{query}".</p>}
        </div>
      </section>
      {state.activePersonaId === "18e90086-b694-4322-bb3a-341fc91c4840" && state.introductions.length > 0 && (
        <section className="demo-settings-card">
          <SectionHeader title="Consent requests for Priya" />
          {state.introductions
            .filter((item) => item.recipientId === "18e90086-b694-4322-bb3a-341fc91c4840")
            .map((item) => (
              <article className="consent-request-row" key={item.id}>
                <span>
                  <Icon name="users" size={19} />
                </span>
                <div>
                  <strong>{item.topic}</strong>
                  <small>{item.status} · Synthetic request</small>
                </div>
                <Button
                  variant="secondary"
                  onClick={() => actions.respondToIntroduction(item.id, false)}
                >
                  Decline
                </Button>
                <Button onClick={() => actions.respondToIntroduction(item.id, true)}>
                  Accept introduction
                </Button>
              </article>
            ))}
        </section>
      )}
      <section className="demo-settings-card danger-zone">
        <SectionHeader title="Reset demonstration data" />
        <p>
          Restore initial memberships, learning progress, XP transactions, forms, conversations,
          notifications and sample activity. User-created prototype records will be removed.
        </p>
        {!confirmReset ? (
          <Button variant="secondary" onClick={() => setConfirmReset(true)}>
            Prepare demo reset
          </Button>
        ) : (
          <div className="reset-confirmation">
            <span>This cannot be undone. Reset to the canonical synthetic dataset?</span>
            <Button variant="secondary" onClick={() => setConfirmReset(false)}>
              Cancel
            </Button>
            <Button
              onClick={() => {
                prototypeStore.reset();
                setConfirmReset(false);
              }}
            >
              Confirm reset
            </Button>
          </div>
        )}
      </section>
    </main>
  );
}

export function ModuleRouter({ path, fallback }: { path: string; fallback: ReactNode }) {
  const pathname = path.split("?")[0];
  if (pathname === "/discover") return <DiscoverPage />;
  if (pathname === "/guilds") return <MyGuildsPage />;
  if (pathname.startsWith("/guilds/")) return <GuildWorkspace path={path} />;
  if (pathname === "/copilot" || pathname.startsWith("/copilot/")) return <CopilotPage />;
  if (pathname === "/profile") return <ProfilePage />;
  if (pathname === "/achievements") return <AchievementsPage />;
  if (pathname === "/rewards") return <RewardsPage />;
  if (pathname === "/insights") return <InsightsPage />;
  if (pathname === "/communities") return <CommunitiesPage />;
  if (pathname === "/events") return <EventsPage />;
  if (pathname === "/tea") return <TeaPage />;
  if (isMeetingPath(pathname)) return <MeetingRouter path={path} />;
  if (pathname === "/games") return <GamesPage />;
  if (pathname === "/settings") return <SettingsPage />;
  return <>{fallback}</>;
}
