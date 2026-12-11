"use client";

import { useEffect, useMemo, useState, type ReactNode } from "react";
import { Avatar, Icon, navigate, SectionHeader } from "./App";
import { achievementsCatalog, directoryGuilds, eventsCatalog, games } from "./level2Data";
import {
  chapters,
  courses,
  curriculum,
  guildChallenges,
  guildFeed,
  guildLeadership,
  guildMembers,
  guildProjects,
  guildQuestions,
  guildResources,
  leaderboard,
  mentors,
  polls,
  squads,
  xpTransactions,
} from "./level3Data";
import { prototypeStore } from "./store";
import { usePrototypeState } from "./usePrototypeState";
import { actions, getCourseProgress, getGuildXp, getProgression } from "./actions";

type GuildRecord = (typeof directoryGuilds)[number];

const guildNav = [
  {
    group: "Community",
    items: [
      ["Overview", "home", "overview"],
      ["Members & Squads", "users", "members"],
      ["Knowledge Q/A", "message", "qa"],
      ["Polls & Discussions", "chart", "polls"],
    ],
  },
  {
    group: "Learn",
    items: [
      ["Learning & Cohorts", "book", "learning"],
      ["Mentorship", "heart", "mentorship"],
      ["Resources", "layers", "resources"],
    ],
  },
  {
    group: "Participate",
    items: [
      ["Events & Meetups", "calendar", "events"],
      ["Challenges", "trophy", "challenges"],
      ["Game Rooms", "gamepad", "games"],
      // Leaves the Guild for the app-wide Join for Tea page.
      ["Join for Tea", "coffee", "/tea"],
    ],
  },
  {
    group: "Collaborate",
    items: [
      ["Projects & POCs", "lightbulb", "projects"],
      ["Opportunities", "compass", "opportunities"],
      ["Cross-Guild Activities", "activity", "cross-guild"],
    ],
  },
  {
    group: "My progress",
    items: [
      ["Leaderboard", "chart", "leaderboard"],
      ["Achievements & Missions", "award", "achievements"],
      ["Rewards & Recognition", "gift", "rewards"],
    ],
  },
  { group: "Management", items: [["Manage Guild", "settings", "manage"]] },
];

function GButton({
  children,
  onClick,
  variant = "primary",
}: {
  children: ReactNode;
  onClick?: () => void;
  variant?: "primary" | "secondary" | "ghost";
}) {
  return (
    <button type="button" className={`g-button ${variant}`} onClick={onClick}>
      {children}
    </button>
  );
}

function GuildArt({ guild, large = false }: { guild: GuildRecord; large?: boolean }) {
  return (
    <div
      className={`guild-work-art ${large ? "large" : ""}`}
      style={{ "--g-accent": guild.accent, "--g-soft": guild.soft } as React.CSSProperties}
    >
      <i />
      <b />
      <em />
      <span>
        <Icon name={guild.icon} size={large ? 30 : 20} />
      </span>
    </div>
  );
}

function GuildHeader({
  guild,
  joined,
  compact,
  onJoin,
}: {
  guild: GuildRecord;
  joined: boolean;
  compact: boolean;
  onJoin: () => void;
}) {
  const [menuOpen, setMenuOpen] = useState(false);
  const [confirmLeave, setConfirmLeave] = useState(false);
  const context = encodeURIComponent(`${guild.name} Guild`);
  return (
    <header
      className={`guild-identity ${compact ? "compact" : ""}`}
      style={{ "--g-accent": guild.accent, "--g-soft": guild.soft } as React.CSSProperties}
    >
      <div className="guild-identity-art">
        <i />
        <b />
        <em />
      </div>
      <div className="guild-identity-main">
        <GuildArt guild={guild} large />
        <div>
          <span>{guild.category} · Global Guild</span>
          <h1>{guild.name} Guild</h1>
          {!compact && (
            <p>
              {guild.id === "guild-ai-generative-ai"
                ? "Explore, experiment and build the future of intelligent systems together."
                : guild.description}
            </p>
          )}
          <div className="guild-header-meta">
            <span>
              <Icon name="users" size={13} />
              {guild.members} members
            </span>
            <span>
              <Icon name="award" size={13} />
              Led by {guildLeadership[0].name}
            </span>
            <span>
              <Icon name="wifi" size={13} />
              Global · Online-friendly
            </span>
          </div>
        </div>
      </div>
      <div className="guild-header-actions">
        <GButton
          variant="secondary"
          onClick={() => navigate(`/copilot?agent=guild&context=${context}&guildId=${guild.id}`)}
        >
          <Icon name="sparkles" size={15} />
          Ask Nova about this Guild
        </GButton>
        {joined ? (
          <span className="guild-joined">
            <Icon name="award" size={15} />
            Joined
          </span>
        ) : (
          <GButton onClick={onJoin}>Join Guild</GButton>
        )}
        <button
          className="guild-more"
          aria-label="More Guild options"
          onClick={() => setMenuOpen(!menuOpen)}
        >
          •••
        </button>
        {menuOpen && (
          <div className="guild-membership-menu">
            <button onClick={() => navigate(`/guilds/${guild.id}/rewards`)}>
              View historical progression
            </button>
            {joined && <button onClick={() => setConfirmLeave(true)}>Leave Guild</button>}
          </div>
        )}
      </div>
      {confirmLeave && (
        <div className="inline-confirmation">
          <div>
            <strong>Leave {guild.name} Guild?</strong>
            <span>
              Member-only participation may become unavailable. Historical XP, achievements and
              contributions will be preserved.
            </span>
          </div>
          <GButton variant="secondary" onClick={() => setConfirmLeave(false)}>
            Cancel
          </GButton>
          <GButton
            onClick={() => {
              actions.leaveGuild(guild.id);
              setConfirmLeave(false);
              setMenuOpen(false);
            }}
          >
            Leave Guild
          </GButton>
        </div>
      )}
    </header>
  );
}

/** Guild routes are relative; a route starting with "/" is an app page. */
function guildNavPath(guildId: string, route: string) {
  return route.startsWith("/") ? route : `/guilds/${guildId}/${route}`;
}

function GuildSidebar({ guild, active }: { guild: GuildRecord; active: string }) {
  return (
    <aside className="guild-sidebar">
      <button className="guild-switcher" onClick={() => navigate("/guilds")}>
        <GuildArt guild={guild} />
        <span>
          <small>Current Guild</small>
          <strong>{guild.name}</strong>
        </span>
        <Icon name="chevronDown" size={14} />
      </button>
      <nav>
        {guildNav.map((group) => (
          <section key={group.group}>
            <p>{group.group}</p>
            {group.items.map(([label, icon, route]) => (
              <button
                key={route}
                className={active === route ? "active" : ""}
                onClick={() => navigate(guildNavPath(guild.id, route))}
              >
                <Icon name={icon} size={16} />
                <span>{label}</span>
                {route === "games" && <em>Preview</em>}
              </button>
            ))}
          </section>
        ))}
      </nav>
    </aside>
  );
}

function GuildMobileNav({ guild, active }: { guild: GuildRecord; active: string }) {
  return (
    <nav className="guild-mobile-tabs">
      {guildNav
        .flatMap((group) => group.items)
        .map(([label, icon, route]) => (
          <button
            className={active === route ? "active" : ""}
            key={route}
            onClick={() => navigate(guildNavPath(guild.id, route))}
          >
            <Icon name={icon} size={15} />
            {label}
          </button>
        ))}
    </nav>
  );
}

function WorkspaceTitle({
  eyebrow,
  title,
  text,
  actions,
}: {
  eyebrow?: string;
  title: string;
  text: string;
  actions?: ReactNode;
}) {
  return (
    <div className="guild-page-title">
      <div>
        {eyebrow && <span>{eyebrow}</span>}
        <h2>{title}</h2>
        <p>{text}</p>
      </div>
      {actions && <div>{actions}</div>}
    </div>
  );
}

function OverviewPage({ guild, joined }: { guild: GuildRecord; joined: boolean }) {
  const state = usePrototypeState();
  const xp = getGuildXp(state, guild.id);
  const progression = getProgression(xp);
  const ask = (prompt: string) => {
    sessionStorage.setItem("growsphere-copilot-prompt", prompt);
    navigate(
      `/copilot?agent=guild&context=${encodeURIComponent(guild.name + " Guild")}&guildId=${guild.id}`,
    );
  };
  if (!joined) return <NonMemberOverview guild={guild} />;
  return (
    <div className="guild-overview">
      <div className="guild-stat-row">
        {[
          [guild.members, "Members", "users"],
          [2, "Active cohorts", "book"],
          [guild.activities, "Upcoming activities", "calendar"],
          [4, "Open projects", "lightbulb"],
          [3, "Challenges", "trophy"],
        ].map(([value, label, icon]) => (
          <article key={String(label)}>
            <span>
              <Icon name={String(icon)} size={17} />
            </span>
            <div>
              <strong>{value}</strong>
              <small>{label}</small>
            </div>
          </article>
        ))}
      </div>
      <section className="guild-journey-card">
        <div>
          <small>YOUR GUILD JOURNEY</small>
          <h2>
            {xp} XP · {progression.name}
          </h2>
          <p>Participation progression, not a professional competency certification.</p>
          <div className="guild-level-track">
            <i style={{ width: `${progression.progress}%` }} />
            <span className="level-dot explorer">Explorer</span>
            <span className="level-dot learner">Learner</span>
            <span className="level-dot contributor">Contributor</span>
            <span className="level-dot specialist">Specialist</span>
          </div>
          <footer>
            <span>Recent: Knowledge Contributor</span>
            <strong>{progression.remaining} XP to next level</strong>
          </footer>
        </div>
        <span className="journey-badge">
          <Icon name="award" size={32} />
        </span>
      </section>
      <div className="guild-overview-grid">
        <div>
          <section>
            <SectionHeader
              eyebrow="Community conversation"
              title="Guild feed"
              action="Create post"
            />{" "}
            <div className="guild-feed">
              {guildFeed.map((post) => (
                <article key={post.id}>
                  <Avatar initials={post.initials} tone="violet" />
                  <div>
                    <header>
                      <strong>{post.author}</strong>
                      <span>
                        {post.role} · {post.time}
                      </span>
                    </header>
                    <p>{post.text}</p>
                    <div className="feed-entity">
                      <span>
                        <Icon name={post.icon} size={19} />
                      </span>
                      <div>
                        <small>{post.type}</small>
                        <strong>
                          {post.type === "Challenge announcement"
                            ? "December AI Innovation Challenge"
                            : post.type === "New resource"
                              ? "RAG Evaluation Scorecard"
                              : "Knowledge Assistant POC"}
                        </strong>
                      </div>
                      <button>
                        View
                        <Icon name="chevron" size={13} />
                      </button>
                    </div>
                    <footer>
                      <button>
                        <Icon name="heart" size={14} />
                        {post.reactions}
                      </button>
                      <button>
                        <Icon name="message" size={14} />
                        {post.comments}
                      </button>
                    </footer>
                  </div>
                </article>
              ))}
            </div>
          </section>
          <ContinueLearning guild={guild} />
          <ContributionOpportunities guild={guild} />
        </div>
        <aside className="guild-right-panel">
          <GuildAgenda guild={guild} state={state} />
          <LeaderboardPreview guild={guild} />
          <section className="guild-copilot-card">
            <span>
              <Icon name="sparkles" size={20} />
            </span>
            <div>
              <small>NOVA · GUILD CONTEXT</small>
              <h3>Where could you go next?</h3>
            </div>
            {[
              "What should I learn next?",
              "Find a mentor",
              "Find a POC to contribute to",
              "Summarise recent Guild activity",
              "Recommend upcoming activities",
            ].map((prompt) => (
              <button key={prompt} onClick={() => ask(`${prompt} in the ${guild.name} Guild`)}>
                {prompt}
                <Icon name="chevron" size={13} />
              </button>
            ))}
          </section>
        </aside>
      </div>
    </div>
  );
}

function NonMemberOverview({ guild }: { guild: GuildRecord }) {
  return (
    <div className="nonmember-overview">
      <section className="nonmember-welcome">
        <span>
          <Icon name="users" size={27} />
        </span>
        <div>
          <small>OPEN EMPLOYEE MEMBERSHIP</small>
          <h2>Find your place in {guild.name}.</h2>
          <p>
            Join a global, voluntary community for shared learning, practical activities and
            meaningful collaboration. Membership is open to every DGS employee.
          </p>
          <GButton onClick={() => actions.joinGuild(guild.id, "Guild Detail")}>
            Join this Guild
          </GButton>
        </div>
      </section>
      <div className="guild-stat-row">
        {[
          [guild.members, "Members", "users"],
          [guild.activities, "Upcoming", "calendar"],
          [3, "Learning paths", "book"],
          [2, "Open projects", "lightbulb"],
        ].map(([value, label, icon]) => (
          <article key={String(label)}>
            <span>
              <Icon name={String(icon)} size={17} />
            </span>
            <div>
              <strong>{value}</strong>
              <small>{label}</small>
            </div>
          </article>
        ))}
      </div>
      <div className="nonmember-grid">
        <section>
          <SectionHeader title="What this Guild explores" />
          <p>
            {guild.description} Members learn through a mix of asynchronous resources, collaborative
            cohorts and practical activities.
          </p>
          <div className="objective-list">
            {[
              "Learn with colleagues across teams and locations",
              "Try ideas through challenges and lightweight POCs",
              "Share practical knowledge and useful resources",
            ].map((item) => (
              <span key={item}>
                <Icon name="award" size={15} />
                {item}
              </span>
            ))}
          </div>
        </section>
        <section>
          <SectionHeader title="Guild leadership" />
          {guildLeadership.slice(0, 3).map((leader) => (
            <div className="leader-mini" key={leader.id}>
              <Avatar initials={leader.initials} tone={leader.tone} />
              <span>
                <strong>{leader.name}</strong>
                <small>
                  {leader.role} · {leader.job}
                </small>
              </span>
            </div>
          ))}
        </section>
        <section>
          <SectionHeader title="Coming up" />
          <div className="public-activity">
            <span>
              <Icon name="calendar" size={19} />
            </span>
            <div>
              <small>VIRTUAL LEARNING</small>
              <strong>{guild.highlight}</strong>
              <p>Open preview for all employees.</p>
            </div>
          </div>
        </section>
      </div>
    </div>
  );
}

function ContinueLearning({ guild }: { guild: GuildRecord }) {
  return (
    <section>
      <SectionHeader
        eyebrow="Your learning"
        title="Continue learning"
        action="View all"
        onAction={() => navigate(`/guilds/${guild.id}/learning`)}
      />
      <article className="guild-course-feature">
        <div className="course-visual">
          <span>
            <Icon name="sparkles" size={27} />
          </span>
          <i />
          <b />
        </div>
        <div>
          <small>LIVE COHORT · 40% COMPLETE</small>
          <h3>Agentic AI Engineering — Cohort 01</h3>
          <p>Next: Tools, Functions & MCP Fundamentals</p>
          <div className="module-progress">
            <i style={{ width: "40%" }} />
          </div>
          <footer>
            <span>
              <Icon name="clock" size={14} />
              20 min lesson
            </span>
            <GButton onClick={() => navigate(`/guilds/${guild.id}/learning/course-agentic-ai`)}>
              Continue
            </GButton>
          </footer>
        </div>
      </article>
    </section>
  );
}

function ContributionOpportunities({ guild }: { guild: GuildRecord }) {
  const items = [
    ["Unanswered question", "How can we manage context across agents?", "message"],
    ["POC contributors", "Knowledge assistant needs frontend support", "lightbulb"],
    ["Speaking opportunity", "Share a practical AI story in January", "calendar"],
    ["Mentorship request", "New learner seeking RAG guidance", "heart"],
  ];
  return (
    <section>
      <SectionHeader
        eyebrow="Make an impact"
        title="Opportunities to contribute"
        action="See opportunities"
        onAction={() => navigate(`/guilds/${guild.id}/opportunities`)}
      />
      <div className="opportunity-list">
        {items.map(([type, title, icon]) => (
          <button key={title}>
            <span>
              <Icon name={icon} size={17} />
            </span>
            <div>
              <small>{type}</small>
              <strong>{title}</strong>
            </div>
            <Icon name="chevron" size={15} />
          </button>
        ))}
      </div>
    </section>
  );
}

function GuildAgenda({
  guild,
  state,
}: {
  guild: GuildRecord;
  state: ReturnType<typeof usePrototypeState>;
}) {
  return (
    <section className="guild-panel-card">
      <SectionHeader
        title="Upcoming activities"
        action="View all"
        onAction={() => navigate(`/guilds/${guild.id}/events`)}
      />
      {eventsCatalog
        .filter((event) => event.guildId === "guild-ai-generative-ai")
        .slice(0, 3)
        .map((event) => (
          <button
            className="agenda-mini"
            key={event.id}
            onClick={() => navigate(`/guilds/${guild.id}/events/${event.id}`)}
          >
            <span>
              <strong>{event.date.split(" ")[0]}</strong>
              <small>{event.date.split(" ")[1]}</small>
            </span>
            <div>
              <strong>{event.title}</strong>
              <small>
                {event.mode} ·{" "}
                {state.registeredEventIds.includes(event.id) ? "Registered" : event.time}
              </small>
            </div>
          </button>
        ))}
    </section>
  );
}

function LeaderboardPreview({ guild }: { guild: GuildRecord }) {
  return (
    <section className="guild-panel-card">
      <SectionHeader
        title="Monthly leaderboard"
        action="View all"
        onAction={() => navigate(`/guilds/${guild.id}/leaderboard`)}
      />
      <div className="podium-mini">
        {leaderboard.slice(0, 3).map((person) => (
          <div key={person.rank} className={`place-${person.rank}`}>
            <Avatar initials={person.initials} tone={person.tone} />
            <strong>#{person.rank}</strong>
            <span>{person.name.split(" ")[0]}</span>
          </div>
        ))}
      </div>
      <div className="my-rank">
        <Avatar initials="MM" tone="indigo" size="sm" />
        <span>
          <strong>Your position</strong>
          <small>850 eligible XP this month</small>
        </span>
        <em>#4</em>
      </div>
    </section>
  );
}

function MembersPage({ guild }: { guild: GuildRecord }) {
  const [tab, setTab] = useState("Members");
  const [query, setQuery] = useState("");
  const filtered = guildMembers.filter((member) =>
    `${member.name} ${member.job} ${member.skills.join(" ")}`
      .toLowerCase()
      .includes(query.toLowerCase()),
  );
  return (
    <div>
      <WorkspaceTitle
        eyebrow={`${guild.members} global members`}
        title="Members, leadership & squads"
        text="Discover people, chapters and focused groups within this Guild."
        actions={
          <GButton
            variant="secondary"
            onClick={() =>
              navigate(
                `/copilot?agent=connection&context=${encodeURIComponent(guild.name + " Guild")}`,
              )
            }
          >
            <Icon name="sparkles" size={15} />
            Find an introduction
          </GButton>
        }
      />
      <div className="guild-subtabs">
        {["Members", "Leadership", "Chapters", "Squads"].map((item) => (
          <button className={tab === item ? "active" : ""} key={item} onClick={() => setTab(item)}>
            {item}
          </button>
        ))}
      </div>
      {tab === "Members" && (
        <>
          <div className="guild-toolbar">
            <label>
              <Icon name="search" size={16} />
              <input
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search members by name, role or skill..."
              />
            </label>
            {["All roles", "All locations", "Work arrangement", "Chapter or squad"].map((item) => (
              <select key={item}>
                <option>{item}</option>
              </select>
            ))}
          </div>
          <div className="member-grid">
            {filtered.map((member) => (
              <article key={member.id}>
                <div className="member-cover">
                  <i />
                  <b />
                </div>
                <Avatar initials={member.initials} tone={member.tone} size="lg" />
                <span className="member-role">{member.role}</span>
                <h3>{member.name}</h3>
                <p>{member.job}</p>
                <div className="member-meta">
                  <span>
                    <Icon name="compass" size={12} />
                    {member.location}
                  </span>
                  <span>
                    <Icon name="wifi" size={12} />
                    {member.arrangement}
                  </span>
                </div>
                <div className="member-skills">
                  {member.skills.map((skill) => (
                    <span key={skill}>{skill}</span>
                  ))}
                </div>
                <small>{member.highlight}</small>
                <footer>
                  <button onClick={() => navigate("/profile")}>View profile</button>
                  <button
                    onClick={() => navigate(`/copilot?agent=connection&context=${member.id}`)}
                  >
                    Ask for intro
                  </button>
                </footer>
              </article>
            ))}
          </div>
        </>
      )}
      {tab === "Leadership" && (
        <div className="leadership-grid">
          {guildLeadership.map((leader) => (
            <article key={leader.id}>
              <span className="leader-badge">
                <Icon name="award" size={20} />
              </span>
              <Avatar initials={leader.initials} tone={leader.tone} size="lg" />
              <small>{leader.role}</small>
              <h3>{leader.name}</h3>
              <p>{leader.job}</p>
              <div>
                Leadership is appointed for the prototype and is not determined by XP or leaderboard
                rank.
              </div>
            </article>
          ))}
        </div>
      )}
      {tab === "Chapters" && <GroupGrid items={chapters} type="chapter" />}
      {tab === "Squads" && <GroupGrid items={squads} type="squad" />}
    </div>
  );
}

function GroupGrid({ items, type }: { items: typeof chapters | typeof squads; type: string }) {
  return (
    <div className="group-grid">
      {items.map((item) => (
        <article key={item.id}>
          <span>
            <Icon name={type === "chapter" ? "compass" : "users"} size={21} />
          </span>
          <small>{item.type}</small>
          <h3>{item.name}</h3>
          <p>{"objective" in item ? item.objective : item.activity}</p>
          <div>
            <span>Led by {item.lead}</span>
            <strong>{item.members} members</strong>
          </div>
          <button>
            View {type}
            <Icon name="arrow" size={14} />
          </button>
        </article>
      ))}
    </div>
  );
}

function LearningPage({
  guild,
  courseId,
  lessonId,
}: {
  guild: GuildRecord;
  courseId?: string;
  lessonId?: string;
}) {
  if (courseId && lessonId)
    return <LessonWorkspace guild={guild} courseId={courseId} lessonId={lessonId} />;
  if (courseId) return <CourseDetail guild={guild} courseId={courseId} />;
  return <LearningLanding guild={guild} />;
}

function LearningLanding({ guild }: { guild: GuildRecord }) {
  const [tab, setTab] = useState("Overview");
  return (
    <div>
      <WorkspaceTitle
        eyebrow="Learn together"
        title="Learning & Cohorts"
        text="Build practical capability through community-created learning, live cohorts and trusted resources."
        actions={
          <GButton
            variant="secondary"
            onClick={() =>
              navigate(
                `/copilot?agent=guild&context=${encodeURIComponent(guild.name + " learning")}`,
              )
            }
          >
            <Icon name="sparkles" size={15} />
            Recommend learning
          </GButton>
        }
      />
      <div className="guild-subtabs">
        {["Overview", "Learning Paths", "Courses", "Cohorts", "My Learning"].map((item) => (
          <button className={tab === item ? "active" : ""} key={item} onClick={() => setTab(item)}>
            {item}
          </button>
        ))}
      </div>
      <section className="learning-continue">
        <div className="learning-art">
          <span>
            <Icon name="sparkles" size={30} />
          </span>
          <i />
          <b />
        </div>
        <div>
          <small>CONTINUE LEARNING · LIVE COHORT</small>
          <h2>Agentic AI Engineering — Cohort 01</h2>
          <p>Current module: Tools, Functions & MCP Fundamentals</p>
          <div className="module-progress">
            <i style={{ width: "40%" }} />
          </div>
          <footer>
            <span>4 of 10 lessons complete · 20 min next lesson</span>
            <GButton
              onClick={() =>
                navigate(
                  `/guilds/${guild.id}/learning/course-agentic-ai/lesson/why-agents-use-tools`,
                )
              }
            >
              Continue lesson
            </GButton>
          </footer>
        </div>
      </section>
      <section>
        <SectionHeader eyebrow="Foundation to practice" title="Learning paths" />
        <div className="learning-paths">
          {[
            ["AI Foundations", "Build shared fundamentals", 3, "blue"],
            ["Agentic Engineering", "Design tool-using systems", 4, "violet"],
            ["Responsible AI Delivery", "Ship with human-centred safeguards", 3, "green"],
          ].map(([title, text, count, tone]) => (
            <article key={String(title)}>
              <span className={String(tone)}>
                <Icon name="book" size={22} />
              </span>
              <small>{count} courses</small>
              <h3>{title}</h3>
              <p>{text}</p>
              <button>
                View path
                <Icon name="arrow" size={14} />
              </button>
            </article>
          ))}
        </div>
      </section>
      <section>
        <SectionHeader eyebrow="Matched to your interests" title="Recommended for you" />
        <CourseGrid guild={guild} items={courses.slice(1, 4)} />
      </section>
      <section>
        <SectionHeader
          eyebrow="Explore the catalogue"
          title="All courses"
          action="Search & filter"
        />
        <CourseGrid guild={guild} items={courses} />
      </section>
      <section>
        <SectionHeader eyebrow="Learn with others" title="Upcoming cohorts" />
        <div className="cohort-card">
          <span>
            <strong>20</strong>
            <small>DEC</small>
          </span>
          <div>
            <small>8-WEEK COLLABORATIVE COHORT</small>
            <h3>Agentic AI Engineering — Cohort 01</h3>
            <p>Facilitated by Kamya Bandi and Yatan Dua · 48 participants</p>
          </div>
          <div>
            <span>Hybrid</span>
            <GButton onClick={() => navigate(`/guilds/${guild.id}/learning/course-agentic-ai`)}>
              View cohort
            </GButton>
          </div>
        </div>
      </section>
    </div>
  );
}

function CourseGrid({ guild, items }: { guild: GuildRecord; items: typeof courses }) {
  const state = usePrototypeState();
  const progress = getCourseProgress(state, 10);
  return (
    <div className="course-grid">
      {items.map((course) => (
        <article key={course.id}>
          <div className={`course-card-art ${course.art}`}>
            <span>
              <Icon name="book" size={25} />
            </span>
            <i />
            <b />
            <em>{course.format}</em>
          </div>
          <div>
            <small>
              {course.level} · {course.creator}
            </small>
            <h3>{course.title}</h3>
            <p>{course.description}</p>
            <div className="course-facts">
              <span>
                <Icon name="book" size={12} />
                {course.lessons} lessons
              </span>
              <span>
                <Icon name="clock" size={12} />
                {course.duration}
              </span>
              <span>
                <Icon name="award" size={12} />
                {course.xp} XP
              </span>
            </div>
            {state.enrolments.some((item) => item.courseId === course.id) && (
              <>
                <div className="module-progress">
                  <i style={{ width: `${progress}%` }} />
                </div>
                <small>{progress}% complete</small>
              </>
            )}
            <footer>
              <span>{course.participants} learners</span>
              <button onClick={() => navigate(`/guilds/${guild.id}/learning/${course.id}`)}>
                {state.enrolments.some((item) => item.courseId === course.id)
                  ? "Continue"
                  : "View course"}
                <Icon name="arrow" size={14} />
              </button>
            </footer>
          </div>
        </article>
      ))}
    </div>
  );
}

function CourseDetail({ guild, courseId }: { guild: GuildRecord; courseId: string }) {
  const course = courses.find((item) => item.id === courseId) || courses[0];
  const state = usePrototypeState();
  const [tab, setTab] = useState("Overview");
  const enrolled = state.enrolments.some((item) => item.courseId === course.id);
  const progress = enrolled ? getCourseProgress(state, 10) : 0;
  return (
    <div className="entity-detail">
      <button className="back-link" onClick={() => navigate(`/guilds/${guild.id}/learning`)}>
        <Icon name="chevron" size={14} />
        Back to Learning
      </button>
      <section className="course-detail-hero">
        <div className={`detail-art ${course.art}`}>
          <span>
            <Icon name="book" size={35} />
          </span>
          <i />
          <b />
        </div>
        <div>
          <small>
            {course.format} · {course.level}
          </small>
          <h2>{course.title}</h2>
          <p>{course.description}</p>
          <div className="detail-facts">
            <span>
              <Icon name="user" size={14} />
              {course.creator}
            </span>
            <span>
              <Icon name="clock" size={14} />
              {course.duration}
            </span>
            <span>
              <Icon name="book" size={14} />
              {course.lessons} lessons
            </span>
            <span>
              <Icon name="users" size={14} />
              {course.participants} participants
            </span>
            <span>
              <Icon name="award" size={14} />
              {course.xp} XP available
            </span>
          </div>
          <div className="course-detail-progress">
            <div>
              <span>Your progress</span>
              <strong>{progress}%</strong>
            </div>
            <div className="module-progress">
              <i style={{ width: `${progress}%` }} />
            </div>
          </div>
          <GButton
            onClick={() => {
              if (!enrolled) {
                const result = actions.enrollCourse(course.id, guild.id);
                if (!result.success) return;
              }
              navigate(`/guilds/${guild.id}/learning/${course.id}/lesson/why-agents-use-tools`);
            }}
          >
            <Icon name="play" size={15} />
            {enrolled ? "Continue learning" : "Enrol and start"}
          </GButton>
        </div>
      </section>
      <div className="guild-subtabs">
        {["Overview", "Curriculum", "Resources", "Participants"].map((item) => (
          <button className={tab === item ? "active" : ""} key={item} onClick={() => setTab(item)}>
            {item}
          </button>
        ))}
      </div>
      {tab === "Overview" && (
        <div className="course-overview">
          <section>
            <h3>What you’ll learn</h3>
            {[
              "Design goal-oriented agent workflows",
              "Connect agents to tools through functions and MCP",
              "Build grounded knowledge systems",
              "Coordinate multiple specialised agents",
              "Demonstrate a practical POC",
            ].map((item) => (
              <span key={item}>
                <Icon name="award" size={15} />
                {item}
              </span>
            ))}
          </section>
          <aside>
            <h3>Facilitators</h3>
            {guildLeadership.slice(0, 2).map((leader) => (
              <div key={leader.id}>
                <Avatar initials={leader.initials} tone={leader.tone} />
                <span>
                  <strong>{leader.name}</strong>
                  <small>{leader.job}</small>
                </span>
              </div>
            ))}
          </aside>
        </div>
      )}
      {tab === "Curriculum" && <Curriculum guild={guild} courseId={course.id} />}
      {tab === "Resources" && <ResourceRows items={guildResources.slice(0, 3)} />}
      {tab === "Participants" && (
        <div className="participant-row">
          {guildMembers.slice(0, 6).map((member) => (
            <div key={member.id}>
              <Avatar initials={member.initials} tone={member.tone} />
              <strong>{member.name}</strong>
              <small>{member.job}</small>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

function Curriculum({ guild, courseId }: { guild: GuildRecord; courseId: string }) {
  return (
    <div className="curriculum-list">
      {curriculum.map((module, index) => (
        <article key={module.id}>
          <span className={module.complete ? "complete" : ""}>
            {module.complete ? <Icon name="award" size={16} /> : index + 1}
          </span>
          <div>
            <small>MODULE {index + 1}</small>
            <h3>{module.title}</h3>
            {module.lessons.map((lesson, lessonIndex) => (
              <button
                key={lesson}
                onClick={() =>
                  navigate(
                    `/guilds/${guild.id}/learning/${courseId}/lesson/${lessonIndex === 0 && index === 2 ? "why-agents-use-tools" : `lesson-${index}-${lessonIndex}`}`,
                  )
                }
              >
                <Icon name={module.complete ? "award" : "play"} size={13} />
                {lesson}
                <span>{module.complete ? "Complete" : "12–20 min"}</span>
              </button>
            ))}
          </div>
        </article>
      ))}
    </div>
  );
}

function LessonWorkspace({
  guild,
  courseId,
  lessonId,
}: {
  guild: GuildRecord;
  courseId: string;
  lessonId: string;
}) {
  const [quiz, setQuiz] = useState(false);
  const [answer, setAnswer] = useState("");
  const [submitted, setSubmitted] = useState(false);
  const [result, setResult] = useState<{ score: number; passed: boolean } | null>(null);
  const state = usePrototypeState();
  const lessonComplete = state.completedLessonIds.includes(lessonId);
  const progress = getCourseProgress(state, 10);
  return (
    <div className="lesson-workspace">
      <aside className="lesson-curriculum">
        <button onClick={() => navigate(`/guilds/${guild.id}/learning/${courseId}`)}>
          <Icon name="chevron" size={14} />
          Back to course
        </button>
        <small>AGENTIC AI ENGINEERING</small>
        <h3>Course curriculum</h3>
        <div className="lesson-overall">
          <span>Overall progress</span>
          <strong>{progress}%</strong>
          <div className="module-progress">
            <i style={{ width: `${progress}%` }} />
          </div>
        </div>
        {curriculum.map((module, index) => (
          <section key={module.id}>
            <p>
              {index + 1}. {module.title}
            </p>
            {module.lessons.map((lesson) => (
              <span
                className={
                  lesson === "Why agents use tools" ? "active" : module.complete ? "complete" : ""
                }
                key={lesson}
              >
                <Icon name={module.complete ? "award" : "play"} size={12} />
                {lesson}
              </span>
            ))}
          </section>
        ))}
      </aside>
      <main className="lesson-content">
        <header>
          <div>
            <small>MODULE 3 · LESSON 1</small>
            <h1>Why agents use tools</h1>
            <p>Estimated time: 20 minutes · Reading + knowledge check</p>
          </div>
          <span>Draft progress saved locally</span>
        </header>
        {!quiz ? (
          <article className="lesson-reading">
            <div className="video-placeholder">
              <span>
                <Icon name="play" size={28} />
              </span>
              <p>Lesson video placeholder</p>
              <small>08:42 · Captions available</small>
            </div>
            <h2>From conversation to goal-oriented action</h2>
            <p>
              A conventional chatbot primarily generates a response. An AI agent can decide when a
              task requires an external capability, select an approved tool and use the result to
              move toward a defined goal.
            </p>
            <blockquote>
              <Icon name="lightbulb" size={19} />
              <span>
                <strong>Key idea</strong>Tool use should be constrained, observable and subject to
                human approval whenever an action changes data or affects another person.
              </span>
            </blockquote>
            <h3>A practical tool-use loop</h3>
            <ol>
              <li>Understand the employee’s intended outcome.</li>
              <li>Identify whether a tool is necessary.</li>
              <li>Prepare a transparent action proposal.</li>
              <li>Request approval when required.</li>
              <li>Execute through an approved adapter and return a receipt.</li>
            </ol>
            <div className="lesson-code">
              <span>Illustrative agent action</span>
              <code>{`request → proposal → approval → execution → receipt`}</code>
            </div>
            <footer>
              <GButton variant="secondary">Previous lesson</GButton>
              <GButton
                onClick={() => {
                  actions.completeLesson(courseId, lessonId, guild.id, "module-3", [
                    "why-agents-use-tools",
                  ]);
                  setQuiz(true);
                }}
              >
                {lessonComplete ? "Retake knowledge check" : "Mark complete & take knowledge check"}
                <Icon name="arrow" size={15} />
              </GButton>
            </footer>
          </article>
        ) : (
          <article className="quiz-card">
            <header>
              <div>
                <small>KNOWLEDGE CHECK · 1 OF 1</small>
                <h2>Check your understanding</h2>
              </div>
              <span>25 XP available in Level 4</span>
            </header>
            <p>What differentiates an AI agent from a conventional chatbot?</p>
            <div className="quiz-options">
              {[
                "It always generates longer responses.",
                "It can use tools to execute goal-oriented actions.",
                "It never requires human input.",
                "It cannot access external information.",
              ].map((option) => (
                <button
                  className={`${answer === option ? "selected" : ""} ${submitted && option.includes("use tools") ? "correct" : ""} ${submitted && answer === option && !option.includes("use tools") ? "incorrect" : ""}`}
                  key={option}
                  onClick={() => !submitted && setAnswer(option)}
                >
                  <i>{answer === option && <span />}</i>
                  {option}
                  {submitted && option.includes("use tools") && <Icon name="award" size={17} />}
                </button>
              ))}
            </div>
            {submitted && (
              <div className={result?.passed ? "quiz-feedback success" : "quiz-feedback error"}>
                <Icon name={result?.passed ? "award" : "help"} size={19} />
                <div>
                  <strong>{result?.passed ? `Passed · ${result.score}%` : "Not quite"}</strong>
                  <span>
                    Agents can use approved tools to take goal-oriented actions. Human input and
                    safeguards are still important.
                  </span>
                </div>
              </div>
            )}
            <footer>
              <GButton variant="secondary" onClick={() => setQuiz(false)}>
                Back to lesson
              </GButton>
              {!submitted ? (
                <GButton
                  onClick={() => {
                    if (!answer) return;
                    const response = actions.submitQuiz(
                      `${courseId}-tools-check`,
                      { differentiator: [answer] },
                      {
                        differentiator: ["It can use tools to execute goal-oriented actions."],
                      },
                      100,
                      guild.id,
                    );
                    if (response.updated) setResult(response.updated);
                    setSubmitted(true);
                  }}
                >
                  Submit answer
                </GButton>
              ) : (
                <GButton onClick={() => navigate(`/guilds/${guild.id}/learning/${courseId}`)}>
                  Review course
                </GButton>
              )}
            </footer>
          </article>
        )}
      </main>
      <aside className="lesson-resources">
        <h3>Lesson resources</h3>
        {guildResources.slice(0, 3).map((resource) => (
          <button key={resource.id}>
            <span>
              <Icon name="book" size={15} />
            </span>
            <div>
              <strong>{resource.title}</strong>
              <small>{resource.type}</small>
            </div>
          </button>
        ))}
        <div className="lesson-ai">
          <Icon name="sparkles" size={18} />
          <strong>Ask about this lesson</strong>
          <p>Ask Nova while keeping this lesson in context.</p>
          <button
            onClick={() =>
              navigate(
                `/copilot?agent=guild&context=${encodeURIComponent("Why agents use tools lesson")}&courseId=${courseId}&lessonId=${lessonId}`,
              )
            }
          >
            Ask Nova
          </button>
        </div>
      </aside>
    </div>
  );
}

function QAPage({ guild, questionId }: { guild: GuildRecord; questionId?: string }) {
  const [filter, setFilter] = useState("All Questions");
  const [compose, setCompose] = useState(false);
  const [draft, setDraft] = useState({ title: "", description: "", tags: "" });
  if (questionId) return <QuestionDetail guild={guild} questionId={questionId} />;
  return (
    <div>
      <WorkspaceTitle
        eyebrow="Knowledge exchange"
        title="Knowledge Q/A"
        text="Ask focused questions, share attributable answers and build reusable community knowledge."
        actions={
          <>
            <GButton
              variant="secondary"
              onClick={() =>
                navigate(
                  `/copilot?agent=support&context=${encodeURIComponent(guild.name + " Knowledge Q&A")}`,
                )
              }
            >
              <Icon name="sparkles" size={15} />
              AI knowledge search
            </GButton>
            <GButton onClick={() => setCompose(true)}>Ask a question</GButton>
          </>
        }
      />
      <div className="qa-toolbar">
        <label>
          <Icon name="search" size={16} />
          <input placeholder="Search questions, answers and tags..." />
        </label>
        <div>
          {[
            "All Questions",
            "Newest",
            "Unanswered",
            "Most Voted",
            "Accepted Answers",
            "My Questions",
          ].map((item) => (
            <button
              className={filter === item ? "active" : ""}
              onClick={() => setFilter(item)}
              key={item}
            >
              {item}
            </button>
          ))}
        </div>
      </div>
      <div className="qa-layout">
        <main className="question-list">
          {guildQuestions
            .filter((q) => filter !== "Unanswered" || !q.answers)
            .map((question) => (
              <button
                key={question.id}
                onClick={() => navigate(`/guilds/${guild.id}/qa/${question.id}`)}
              >
                <div className="question-metrics">
                  <span>
                    <strong>{question.votes}</strong>votes
                  </span>
                  <span className={question.accepted ? "answered" : ""}>
                    <strong>{question.answers}</strong>answers
                  </span>
                </div>
                <div>
                  <h3>{question.title}</h3>
                  <p>{question.excerpt}</p>
                  <footer>
                    <div>
                      {question.tags.map((tag) => (
                        <span key={tag}>{tag}</span>
                      ))}
                    </div>
                    <small>
                      {question.author} · {question.age}
                    </small>
                  </footer>
                </div>
              </button>
            ))}
        </main>
        <aside>
          <section className="guild-panel-card">
            <h3>Popular topics</h3>
            {["Agentic AI", "MCP", "RAG", "Evaluation", "Multi-Agent", "Responsible AI"].map(
              (tag, index) => (
                <button key={tag}>
                  {tag}
                  <span>{18 - index * 2}</span>
                </button>
              ),
            )}
          </section>
          <section className="guild-copilot-card">
            <span>
              <Icon name="sparkles" size={19} />
            </span>
            <h3>Search with AI</h3>
            <p>Find relevant employee-authored answers and synthetic reference content.</p>
            <GButton
              onClick={() =>
                navigate(
                  `/copilot?agent=support&context=${encodeURIComponent(guild.name + " Q&A")}`,
                )
              }
            >
              Ask Nova
            </GButton>
          </section>
        </aside>
      </div>
      {compose && (
        <SimpleDrawer title="Ask a question" close={() => setCompose(false)}>
          <form className="g-form">
            <div className="duplicate-hint">
              <Icon name="search" size={16} />
              <span>
                <strong>Check for similar questions</strong>We’ll suggest possible duplicates as you
                write.
              </span>
            </div>
            <label>
              Question title
              <input
                value={draft.title}
                onChange={(event) => setDraft({ ...draft, title: event.target.value })}
                placeholder="Be specific and imagine you’re asking another person"
              />
            </label>
            <label>
              Description
              <textarea
                value={draft.description}
                onChange={(event) => setDraft({ ...draft, description: event.target.value })}
                placeholder="Include context, what you tried and what a useful answer would cover."
              />
            </label>
            <label>
              Topic tags
              <input
                value={draft.tags}
                onChange={(event) => setDraft({ ...draft, tags: event.target.value })}
                placeholder="Agentic AI, MCP, Tools..."
              />
            </label>
            <label>
              Supporting link (optional)
              <input placeholder="https://" />
            </label>
            <GButton
              onClick={() => {
                const result = actions.publishQuestion(
                  draft.title,
                  draft.description,
                  draft.tags
                    .split(",")
                    .map((tag) => tag.trim())
                    .filter(Boolean),
                  guild.id,
                );
                if (result.success) setCompose(false);
              }}
            >
              Publish question
            </GButton>
          </form>
        </SimpleDrawer>
      )}
    </div>
  );
}

function QuestionDetail({ guild, questionId }: { guild: GuildRecord; questionId: string }) {
  const question = guildQuestions.find((item) => item.id === questionId) || guildQuestions[0];
  const [answering, setAnswering] = useState(false);
  const [answerText, setAnswerText] = useState("");
  return (
    <div className="entity-detail">
      <button className="back-link" onClick={() => navigate(`/guilds/${guild.id}/qa`)}>
        <Icon name="chevron" size={14} />
        Back to Q/A
      </button>
      <div className="question-detail-layout">
        <main>
          <article className="question-full">
            <header>
              <div>
                <h1>{question.title}</h1>
                <p>Asked {question.age} ago · Active today</p>
              </div>
              <GButton onClick={() => setAnswering(true)}>Add answer</GButton>
            </header>
            <div className="post-layout">
              <aside>
                <button onClick={() => actions.vote(question.id)}>▲</button>
                <strong>{question.votes}</strong>
                <button>▼</button>
                <Icon name="bookmark" size={18} />
              </aside>
              <div>
                <p>{question.excerpt}</p>
                <p>
                  We need a pattern that keeps tool contracts discoverable without making every
                  agent carry all tool definitions in its context. I’m especially interested in
                  approval boundaries and failure handling.
                </p>
                <pre>
                  <code>{`agent → tool registry → approval policy → execution adapter`}</code>
                </pre>
                <div className="question-tags">
                  {question.tags.map((tag) => (
                    <span key={tag}>{tag}</span>
                  ))}
                </div>
                <div className="author-box">
                  <Avatar initials="DB" tone="indigo" />
                  <span>
                    <strong>{question.author}</strong>
                    <small>Software Engineer · Guild member</small>
                  </span>
                </div>
              </div>
            </div>
          </article>
          <h2 className="answers-title">{question.answers} community answers</h2>
          <article className="answer-card accepted">
            <div className="post-layout">
              <aside>
                <button>▲</button>
                <strong>24</strong>
                <button>▼</button>
                <Icon name="award" size={20} />
              </aside>
              <div>
                <span className="accepted-label">
                  <Icon name="award" size={14} />
                  Accepted community answer
                </span>
                <p>
                  Use a small capability registry and provide each agent only the tool descriptions
                  relevant to its current task. MCP can make that discovery layer consistent, while
                  your application still owns policy, approval and execution boundaries.
                </p>
                <ol>
                  <li>Discover the minimum relevant capability set.</li>
                  <li>Validate parameters before proposing an action.</li>
                  <li>Separate read-only retrieval from state-changing execution.</li>
                  <li>Return a structured receipt after execution.</li>
                </ol>
                <div className="author-box">
                  <Avatar initials="YD" tone="blue" />
                  <span>
                    <strong>Yatan Dua</strong>
                    <small>Data Architect · Co-Captain</small>
                  </span>
                </div>
              </div>
            </div>
          </article>
          <article className="ai-answer">
            <Icon name="sparkles" size={18} />
            <div>
              <small>AI-ASSISTED REFERENCE · NOT A COMMUNITY ANSWER</small>
              <p>
                The available synthetic knowledge base also recommends capability scoping and
                explicit approval boundaries.
              </p>
              <button onClick={() => navigate(`/copilot?agent=support&context=${question.id}`)}>
                Find related sources
              </button>
            </div>
          </article>
        </main>
        <aside>
          <section className="guild-panel-card">
            <h3>Related resources</h3>
            {guildResources.slice(0, 3).map((resource) => (
              <button key={resource.id}>
                {resource.title}
                <Icon name="chevron" size={13} />
              </button>
            ))}
          </section>
          <section className="guild-panel-card">
            <h3>Related questions</h3>
            {guildQuestions.slice(1, 4).map((item) => (
              <button onClick={() => navigate(`/guilds/${guild.id}/qa/${item.id}`)} key={item.id}>
                {item.title}
              </button>
            ))}
          </section>
        </aside>
      </div>
      {answering && (
        <SimpleDrawer title="Add your answer" close={() => setAnswering(false)}>
          <form className="g-form">
            <label>
              Your answer
              <textarea
                className="tall"
                value={answerText}
                onChange={(event) => setAnswerText(event.target.value)}
                placeholder="Share a clear explanation, practical example or useful resource..."
              />
            </label>
            <div className="preview-notice">
              <Icon name="help" size={16} />
              <span>Employee-authored answers remain distinct from AI-generated assistance.</span>
            </div>
            <GButton
              onClick={() => {
                const result = actions.publishAnswer(question.id, answerText, guild.id);
                if (result.success) setAnswering(false);
              }}
            >
              Publish answer
            </GButton>
          </form>
        </SimpleDrawer>
      )}
    </div>
  );
}

function EventsGuildPage({ guild, eventId }: { guild: GuildRecord; eventId?: string }) {
  const state = usePrototypeState();
  const [create, setCreate] = useState(false);
  if (eventId) {
    const event = eventsCatalog.find((item) => item.id === eventId) || eventsCatalog[0];
    const registered = state.registeredEventIds.includes(event.id);
    return (
      <div className="entity-detail">
        <button className="back-link" onClick={() => navigate(`/guilds/${guild.id}/events`)}>
          <Icon name="chevron" size={14} />
          Back to Guild events
        </button>
        <section className="event-detail-hero">
          <div className={`event-detail-art ${event.accent}`}>
            <span>
              <Icon name="calendar" size={35} />
            </span>
            <i />
            <b />
          </div>
          <div>
            <small>
              {event.category} · {event.mode}
            </small>
            <h1>{event.title}</h1>
            <p>
              Join Guild members for a practical, welcoming session with time for questions and
              shared examples.
            </p>
            <div className="detail-facts">
              <span>
                <Icon name="calendar" size={14} />
                {event.date} · {event.time}
              </span>
              <span>
                <Icon name="wifi" size={14} />
                {event.mode}
              </span>
              <span>
                <Icon name="users" size={14} />
                {event.people} participants
              </span>
            </div>
            <div className="event-detail-actions">
              <GButton
                onClick={() =>
                  registered
                    ? actions.cancelRegistration(event.id)
                    : actions.registerEvent(event.id)
                }
              >
                {registered ? "Cancel registration" : "Register for event"}
              </GButton>
              <GButton variant="secondary">Add to Calendar · Preview</GButton>
            </div>
            <small className="registration-note">
              Registration does not represent verified attendance.
            </small>
          </div>
        </section>
        <div className="event-detail-grid">
          <main>
            <section>
              <h3>About this event</h3>
              <p>
                This session combines concise demonstrations with community discussion. Remote
                participants can join through the mock virtual attendance details shown below.
              </p>
            </section>
            <section>
              <h3>Agenda</h3>
              {[
                ["3:00 PM", "Welcome and context"],
                ["3:10 PM", "Building a multi-agent workflow"],
                ["3:40 PM", "Practical demo and safeguards"],
                ["4:00 PM", "Community Q/A"],
              ].map(([time, item]) => (
                <div className="agenda-detail" key={time}>
                  <strong>{time}</strong>
                  <span>{item}</span>
                </div>
              ))}
            </section>
            <section>
              <h3>Participation details</h3>
              <div className="virtual-details">
                <Icon name="wifi" size={20} />
                <div>
                  <strong>Online participation available</strong>
                  <span>Mock meeting details become visible after local registration.</span>
                </div>
              </div>
            </section>
          </main>
          <aside>
            <section className="guild-panel-card">
              <h3>Host & speakers</h3>
              {guildLeadership.slice(0, 2).map((person) => (
                <div className="leader-mini" key={person.id}>
                  <Avatar initials={person.initials} tone={person.tone} />
                  <span>
                    <strong>{person.name}</strong>
                    <small>{person.role}</small>
                  </span>
                </div>
              ))}
            </section>
            <section className="guild-copilot-card">
              <Icon name="sparkles" size={19} />
              <h3>Ask about this event</h3>
              <GButton onClick={() => navigate(`/copilot?context=${event.id}`)}>
                Find activities with Nova
              </GButton>
            </section>
          </aside>
        </div>
      </div>
    );
  }
  return (
    <div>
      <WorkspaceTitle
        eyebrow="Learn, meet and share"
        title="Events & Meetups"
        text="Discover Guild activities with clear participation modes for every working arrangement."
        actions={<GButton onClick={() => setCreate(true)}>Create activity</GButton>}
      />
      <div className="guild-subtabs">
        {["Upcoming", "Registered", "Past", "Calendar"].map((item) => (
          <button key={item}>{item}</button>
        ))}
      </div>
      <div className="guild-toolbar">
        <label>
          <Icon name="search" size={16} />
          <input placeholder="Search Guild events..." />
        </label>
        {["All event types", "All modes", "All locations", "Registration status"].map((item) => (
          <select key={item}>
            <option>{item}</option>
          </select>
        ))}
      </div>
      <div className="guild-event-grid">
        {eventsCatalog
          .filter((event) => event.guildId)
          .map((event) => (
            <article key={event.id}>
              <div className={`event-cover ${event.accent}`}>
                <span>
                  <Icon name="calendar" size={24} />
                </span>
                <i />
                <b />
                <em>{event.mode}</em>
              </div>
              <div>
                <small>{event.category}</small>
                <h3>{event.title}</h3>
                <p>
                  <Icon name="calendar" size={13} />
                  {event.date} · {event.time}
                </p>
                <p>
                  <Icon name="users" size={13} />
                  {event.people} participants
                </p>
                <footer>
                  <span>
                    {state.registeredEventIds.includes(event.id)
                      ? "Registered"
                      : "Registration open"}
                  </span>
                  <button onClick={() => navigate(`/guilds/${guild.id}/events/${event.id}`)}>
                    View details
                    <Icon name="arrow" size={13} />
                  </button>
                </footer>
              </div>
            </article>
          ))}
      </div>
      {create && (
        <SimpleDrawer title="Create a Guild activity" close={() => setCreate(false)}>
          <form className="g-form">
            <div className="preview-notice">
              <Icon name="help" size={16} />
              <span>
                Low-risk activities can be published locally. Sensitive activities may require
                illustrative approval.
              </span>
            </div>
            {[
              "Activity title",
              "Description",
              "Date and time",
              "Location",
              "Expected duration",
            ].map((field) => (
              <label key={field}>
                {field}
                <input />
              </label>
            ))}
            <label>
              Activity type
              <select>
                <option>Tech Talk</option>
                <option>Workshop</option>
                <option>Weekly Meetup</option>
                <option>Office Hours</option>
                <option>Social Activity</option>
              </select>
            </label>
            <label>
              Participation mode
              <select>
                <option>Virtual</option>
                <option>Hybrid</option>
                <option>In-person</option>
              </select>
            </label>
            <GButton onClick={() => setCreate(false)}>Save activity preview</GButton>
          </form>
        </SimpleDrawer>
      )}
    </div>
  );
}

function ChallengesPage({ guild, challengeId }: { guild: GuildRecord; challengeId?: string }) {
  if (challengeId) return <ChallengeDetail guild={guild} challengeId={challengeId} />;
  return <ChallengesList guild={guild} />;
}

function ChallengeDetail({ guild, challengeId }: { guild: GuildRecord; challengeId: string }) {
  const challenge = guildChallenges.find((item) => item.id === challengeId) || guildChallenges[0];
  const state = usePrototypeState();
  const [status, setStatus] = useState(
    state.challengeRecords[challenge.id]?.status || challenge.status,
  );
  const [submit, setSubmit] = useState(false);
  const [entry, setEntry] = useState({ title: "", link: "", description: "" });
  return (
    <div className="entity-detail">
      <button className="back-link" onClick={() => navigate(`/guilds/${guild.id}/challenges`)}>
        <Icon name="chevron" size={14} />
        Back to Challenges
      </button>
      <section className="challenge-detail-hero">
        <div className={`challenge-detail-art ${challenge.tone}`}>
          <Icon name="trophy" size={42} />
          <i />
          <b />
        </div>
        <div>
          <span>
            {challenge.type} · {challenge.format}
          </span>
          <h1>{challenge.title}</h1>
          <h3>{challenge.subtitle}</h3>
          <p>
            Design and demonstrate a grounded research assistant that helps employees explore
            trusted information with clear source references.
          </p>
          <div className="detail-facts">
            <span>
              <Icon name="clock" size={14} />
              Deadline {challenge.deadline}
            </span>
            <span>
              <Icon name="users" size={14} />
              {challenge.participants} participants
            </span>
            <span>
              <Icon name="award" size={14} />
              {challenge.xp} XP · {challenge.rp} RP
            </span>
          </div>
          <div>
            <GButton
              onClick={() => {
                const result = actions.joinChallenge(challenge.id);
                if (result.success) setStatus("Joined");
              }}
            >
              {status === "Open" ? "Join challenge" : "Challenge joined"}
            </GButton>
            <GButton variant="secondary" onClick={() => setSubmit(true)}>
              Submit entry
            </GButton>
          </div>
        </div>
      </section>
      <div className="challenge-detail-grid">
        <main>
          {[
            [
              "Challenge objective",
              "Build an approachable research assistant that retrieves from approved sample sources and explains where its answer came from.",
            ],
            [
              "Rules",
              "Use synthetic or public data only. Clearly label generated content. Include a human review point before any state-changing action.",
            ],
            [
              "Required submission",
              "A short problem statement, repository or supporting link, demo summary and reflection on safeguards.",
            ],
            [
              "Evaluation criteria",
              "Usefulness 30% · Grounding 25% · Experience 20% · Responsible design 15% · Demonstration 10%",
            ],
          ].map(([title, text]) => (
            <section key={title}>
              <h3>{title}</h3>
              <p>{text}</p>
            </section>
          ))}
        </main>
        <aside>
          <section className="guild-panel-card">
            <h3>Challenge status</h3>
            <div className="status-timeline">
              {["Joined", "Submission pending", "Under evaluation", "Completed"].map(
                (item, index) => (
                  <span className={index === 0 ? "active" : ""} key={item}>
                    <i />
                    {item}
                  </span>
                ),
              )}
            </div>
          </section>
          <section className="guild-panel-card">
            <h3>Judges</h3>
            {guildLeadership.slice(0, 2).map((person) => (
              <div className="leader-mini" key={person.id}>
                <Avatar initials={person.initials} tone={person.tone} />
                <span>
                  <strong>{person.name}</strong>
                  <small>Guild evaluator</small>
                </span>
              </div>
            ))}
          </section>
        </aside>
      </div>
      {submit && (
        <SimpleDrawer title="Submit challenge entry" close={() => setSubmit(false)}>
          <form className="g-form">
            <label>
              Submission title
              <input
                value={entry.title}
                onChange={(event) => setEntry({ ...entry, title: event.target.value })}
              />
            </label>
            <label>
              Repository or supporting link
              <input
                value={entry.link}
                onChange={(event) => setEntry({ ...entry, link: event.target.value })}
              />
            </label>
            <label>
              Description
              <textarea
                className="tall"
                value={entry.description}
                onChange={(event) => setEntry({ ...entry, description: event.target.value })}
              />
            </label>
            <label>
              Attachment placeholder
              <input type="file" />
            </label>
            <div className="preview-notice">
              <Icon name="shield" size={16} />
              <span>
                Submission evaluation and scoring are synthetic in Level 3. XP is not awarded from
                this preview.
              </span>
            </div>
            <GButton
              onClick={() => {
                const result = actions.submitChallenge(
                  challenge.id,
                  entry.title,
                  entry.description,
                  entry.link,
                );
                if (result.success) {
                  setStatus("Submitted");
                  setSubmit(false);
                }
              }}
            >
              Submit for synthetic evaluation
            </GButton>
          </form>
        </SimpleDrawer>
      )}
    </div>
  );
}

function ChallengesList({ guild }: { guild: GuildRecord }) {
  return (
    <div>
      <WorkspaceTitle
        eyebrow="Friendly competition"
        title="Challenges"
        text="Try something practical, learn with others and celebrate thoughtful participation."
      />
      <section className="featured-challenge">
        <div>
          <small>FEATURED MONTHLY CHALLENGE</small>
          <h2>Build an AI-powered research assistant</h2>
          <p>
            Form a small team, use approved sample sources and demonstrate a grounded experience.
          </p>
          <div>
            <span>
              <Icon name="clock" size={14} />8 days left
            </span>
            <span>
              <Icon name="users" size={14} />
              62 participants
            </span>
            <span>
              <Icon name="award" size={14} />
              300 XP
            </span>
          </div>
          <GButton onClick={() => navigate(`/guilds/${guild.id}/challenges/challenge-december-ai`)}>
            View challenge
          </GButton>
        </div>
        <div className="featured-trophy">
          <Icon name="trophy" size={42} />
          <i />
          <b />
        </div>
      </section>
      <div className="guild-subtabs">
        {["Open challenges", "My challenges", "Completed", "Winners", "Cross-Guild"].map((item) => (
          <button key={item}>{item}</button>
        ))}
      </div>
      <div className="challenge-grid">
        {guildChallenges.map((challenge) => (
          <article key={challenge.id}>
            <div className={`challenge-art ${challenge.tone}`}>
              <Icon name="trophy" size={28} />
              <i />
              <b />
            </div>
            <div>
              <small>
                {challenge.type} · {challenge.difficulty}
              </small>
              <h3>{challenge.title}</h3>
              <p>{challenge.subtitle}</p>
              <div className="challenge-facts">
                <span>{challenge.format}</span>
                <span>{challenge.deadline}</span>
                <span>{challenge.participants} participants</span>
              </div>
              <footer>
                <strong>
                  {challenge.xp} XP {challenge.rp ? `· ${challenge.rp} RP` : ""}
                </strong>
                <button onClick={() => navigate(`/guilds/${guild.id}/challenges/${challenge.id}`)}>
                  View challenge
                  <Icon name="arrow" size={13} />
                </button>
              </footer>
            </div>
          </article>
        ))}
      </div>
    </div>
  );
}

function ProjectsPage({ guild, projectId }: { guild: GuildRecord; projectId?: string }) {
  if (projectId) return <ProjectDetail guild={guild} projectId={projectId} />;
  return <ProjectsList guild={guild} />;
}

function ProjectDetail({ guild, projectId }: { guild: GuildRecord; projectId: string }) {
  const project = guildProjects.find((item) => item.id === projectId) || guildProjects[0];
  const state = usePrototypeState();
  const request = state.projectRequests.find((item) => item.projectId === project.id);
  return (
    <div className="entity-detail">
      <button className="back-link" onClick={() => navigate(`/guilds/${guild.id}/projects`)}>
        <Icon name="chevron" size={14} />
        Back to Projects
      </button>
      <section className="project-detail-head">
        <div>
          <span>{project.stage} · Guild POC</span>
          <h1>{project.title}</h1>
          <p>{project.description}</p>
          <div className="project-skills">
            {project.skills.map((skill) => (
              <span key={skill}>{skill}</span>
            ))}
          </div>
          <div>
            <GButton onClick={() => actions.requestProject(project.id)}>
              {request?.status || "Express interest"}
            </GButton>
            <GButton variant="secondary" onClick={() => actions.requestProject(project.id)}>
              {request?.status || "Request to join"}
            </GButton>
            <GButton
              variant="ghost"
              onClick={() => navigate(`/copilot?agent=connection&context=${project.id}`)}
            >
              <Icon name="sparkles" size={15} />
              Find collaborators
            </GButton>
          </div>
        </div>
        <div className="project-progress-ring">
          <strong>{project.progress}%</strong>
          <span>Milestone progress</span>
        </div>
      </section>
      <div className="project-detail-grid">
        <main>
          {[
            [
              "Business problem",
              "Employees can spend significant time locating trusted information across disconnected sources.",
            ],
            [
              "Proposed solution",
              "A transparent assistant that retrieves from a small approved source set and cites every answer.",
            ],
            [
              "Expected outcome",
              "A demonstrable POC and reusable guidance for grounded internal assistants.",
            ],
          ].map(([title, text]) => (
            <section key={title}>
              <h3>{title}</h3>
              <p>{text}</p>
            </section>
          ))}
          <section>
            <h3>Milestones</h3>
            {[
              ["Problem framing", "Complete"],
              ["Source and retrieval prototype", "Complete"],
              ["Experience and safeguards", "In progress"],
              ["Guild demo", "Upcoming"],
            ].map(([item, status], index) => (
              <div className="milestone" key={item}>
                <span className={status === "Complete" ? "complete" : ""}>
                  {status === "Complete" ? <Icon name="award" size={14} /> : index + 1}
                </span>
                <div>
                  <strong>{item}</strong>
                  <small>{status}</small>
                </div>
              </div>
            ))}
          </section>
        </main>
        <aside>
          <section className="guild-panel-card">
            <h3>Project team</h3>
            {guildMembers.slice(0, project.members).map((person) => (
              <div className="leader-mini" key={person.id}>
                <Avatar initials={person.initials} tone={person.tone} />
                <span>
                  <strong>{person.name}</strong>
                  <small>{person.job}</small>
                </span>
              </div>
            ))}
          </section>
          <section className="guild-panel-card">
            <h3>Open opportunities</h3>
            <strong>{project.openings} contributor roles</strong>
            <p>Seeking: {project.skills.join(", ")}</p>
          </section>
        </aside>
      </div>
    </div>
  );
}

function ProjectsList({ guild }: { guild: GuildRecord }) {
  const [idea, setIdea] = useState(false);
  return (
    <div>
      <WorkspaceTitle
        eyebrow="Collaborate on ideas"
        title="Projects & POCs"
        text="Discover lightweight innovation projects, form cross-functional teams and build practical demonstrations."
        actions={<GButton onClick={() => setIdea(true)}>Propose an idea</GButton>}
      />
      <div className="guild-subtabs">
        {["Open Ideas", "Seeking Contributors", "Active Projects", "Completed", "My Projects"].map(
          (item) => (
            <button key={item}>{item}</button>
          ),
        )}
      </div>
      <div className="project-grid">
        {guildProjects.map((project) => (
          <article key={project.id}>
            <header>
              <span>{project.stage}</span>
              <em>{project.openings} openings</em>
            </header>
            <h3>{project.title}</h3>
            <p>{project.description}</p>
            <div className="project-people">
              <div className="mini-avatars">
                {guildMembers.slice(0, 3).map((person) => (
                  <Avatar key={person.id} initials={person.initials} tone={person.tone} size="sm" />
                ))}
              </div>
              <span>Led by {project.creator}</span>
            </div>
            <div className="project-skills">
              {project.skills.map((skill) => (
                <span key={skill}>{skill}</span>
              ))}
            </div>
            <div className="module-progress">
              <i style={{ width: `${project.progress}%` }} />
            </div>
            <footer>
              <span>{project.progress}% milestone progress</span>
              <button onClick={() => navigate(`/guilds/${guild.id}/projects/${project.id}`)}>
                View project
                <Icon name="arrow" size={13} />
              </button>
            </footer>
          </article>
        ))}
      </div>
      {idea && (
        <SimpleDrawer title="Propose a POC idea" close={() => setIdea(false)}>
          <form className="g-form">
            {[
              "Idea title",
              "Problem statement",
              "Proposed solution",
              "Expected benefit",
              "Required skills",
              "Supporting links",
            ].map((field) => (
              <label key={field}>
                {field}
                {field.includes("statement") ||
                field.includes("solution") ||
                field.includes("benefit") ? (
                  <textarea />
                ) : (
                  <input />
                )}
              </label>
            ))}
            <label>
              Collaboration preference
              <select>
                <option>Open to all Guild members</option>
                <option>Seeking specific skills</option>
                <option>Cross-Guild collaboration</option>
              </select>
            </label>
            <GButton onClick={() => setIdea(false)}>Publish idea preview</GButton>
          </form>
        </SimpleDrawer>
      )}
    </div>
  );
}

function MentorshipPage({ guild }: { guild: GuildRecord }) {
  const [selected, setSelected] = useState<(typeof mentors)[number] | null>(null);
  const [objective, setObjective] = useState("");
  return (
    <div>
      <WorkspaceTitle
        eyebrow="Learn through people"
        title="Mentorship"
        text="Connect with opted-in Guild members for voluntary, focused guidance."
        actions={<GButton variant="secondary">Become a mentor</GButton>}
      />
      <div className="guild-subtabs">
        {["Recommended mentors", "All mentors", "My requests", "Active mentorships"].map((item) => (
          <button key={item}>{item}</button>
        ))}
      </div>
      <div className="mentor-topics">
        {[
          "Agentic AI",
          "RAG systems",
          "MCP development",
          "AI product design",
          "Responsible AI",
          "Technical leadership",
        ].map((topic) => (
          <button key={topic}>{topic}</button>
        ))}
      </div>
      <div className="mentor-grid">
        {mentors.map((mentor) => (
          <article key={mentor.id}>
            <div className="mentor-cover">
              <i />
              <b />
            </div>
            <Avatar initials={mentor.initials} tone={mentor.tone} size="lg" />
            <span>Available to mentor</span>
            <h3>{mentor.name}</h3>
            <p>{mentor.role}</p>
            <div className="mentor-expertise">
              {mentor.expertise.map((item) => (
                <span key={item}>{item}</span>
              ))}
            </div>
            <blockquote>{mentor.intro}</blockquote>
            <div className="mentor-meta">
              <span>
                <Icon name="clock" size={13} />
                {mentor.availability}
              </span>
              <span>
                <Icon name="wifi" size={13} />
                {mentor.mode}
              </span>
            </div>
            <footer>
              <button onClick={() => navigate("/profile")}>View profile</button>
              <GButton onClick={() => setSelected(mentor)}>Request mentorship</GButton>
            </footer>
          </article>
        ))}
      </div>
      {selected && (
        <SimpleDrawer
          title={`Request mentorship from ${selected.name}`}
          close={() => setSelected(null)}
        >
          <div className="mentor-drawer-head">
            <Avatar initials={selected.initials} tone={selected.tone} size="lg" />
            <div>
              <h3>{selected.name}</h3>
              <p>{selected.intro}</p>
            </div>
          </div>
          <form className="g-form">
            <label>
              Learning objective
              <textarea
                value={objective}
                onChange={(event) => setObjective(event.target.value)}
                placeholder="What would you like to achieve?"
              />
            </label>
            <label>
              Requested topic
              <select>
                {selected.expertise.map((item) => (
                  <option key={item}>{item}</option>
                ))}
              </select>
            </label>
            <label>
              Preferred format
              <select>
                <option>Virtual conversation</option>
                <option>Structured mentorship</option>
                <option>Office hours</option>
              </select>
            </label>
            <label>
              Approximate commitment
              <select>
                <option>One 30-minute conversation</option>
                <option>Monthly for 3 months</option>
                <option>Flexible</option>
              </select>
            </label>
            <label>
              Optional message
              <textarea />
            </label>
            <div className="preview-notice">
              <Icon name="shield" size={16} />
              <span>The mentor must accept before a mentorship becomes active.</span>
            </div>
            <GButton
              onClick={() => {
                const result = actions.requestMentorship(selected.id, objective);
                if (result.success) setSelected(null);
              }}
            >
              Send request
            </GButton>
          </form>
        </SimpleDrawer>
      )}
    </div>
  );
}

function ResourcesPage() {
  const [view, setView] = useState("grid");
  const [bookmarks, setBookmarks] = useState<string[]>([]);
  return (
    <div>
      <WorkspaceTitle
        eyebrow="Guild library"
        title="Resources & Collections"
        text="Find useful articles, recordings, repositories, templates and curated learning collections."
        actions={
          <div className="view-buttons">
            <button className={view === "grid" ? "active" : ""} onClick={() => setView("grid")}>
              <Icon name="layers" size={15} />
            </button>
            <button className={view === "list" ? "active" : ""} onClick={() => setView("list")}>
              <Icon name="menu" size={15} />
            </button>
          </div>
        }
      />
      <div className="guild-toolbar">
        <label>
          <Icon name="search" size={16} />
          <input placeholder="Search resources and collections..." />
        </label>
        <select>
          <option>All resource types</option>
        </select>
        <select>
          <option>Recently added</option>
        </select>
      </div>
      <section>
        <SectionHeader eyebrow="Curated by Guild members" title="Featured collections" />
        <div className="collection-row">
          {guildResources.slice(0, 3).map((resource, index) => (
            <article key={resource.id}>
              <span>
                <Icon name={index === 0 ? "code" : index === 1 ? "sparkles" : "book"} size={21} />
              </span>
              <small>CURATED COLLECTION</small>
              <h3>{resource.title}</h3>
              <p>{resource.description}</p>
              <button>
                Explore collection
                <Icon name="arrow" size={13} />
              </button>
            </article>
          ))}
        </div>
      </section>
      <section>
        <SectionHeader
          eyebrow={`${guildResources.length} sample resources`}
          title="Browse the library"
        />
        <div className={`resource-library ${view}`}>
          {guildResources.map((resource) => (
            <article key={resource.id}>
              <span>
                <Icon
                  name={
                    resource.type.includes("Code")
                      ? "code"
                      : resource.type.includes("recording")
                        ? "play"
                        : "book"
                  }
                  size={20}
                />
              </span>
              <div>
                <small>{resource.type}</small>
                <h3>{resource.title}</h3>
                <p>{resource.description}</p>
                <div className="resource-tags">
                  {resource.tags.map((tag) => (
                    <span key={tag}>{tag}</span>
                  ))}
                </div>
                <footer>
                  Added by {resource.contributor} · {resource.date}
                </footer>
              </div>
              <aside>
                <button
                  className={bookmarks.includes(resource.id) ? "active" : ""}
                  onClick={() =>
                    setBookmarks(
                      bookmarks.includes(resource.id)
                        ? bookmarks.filter((id) => id !== resource.id)
                        : [...bookmarks, resource.id],
                    )
                  }
                >
                  <Icon name="bookmark" size={16} />
                </button>
                <GButton variant="secondary">Open resource</GButton>
              </aside>
            </article>
          ))}
        </div>
      </section>
      <div className="preview-notice resource-note">
        <Icon name="help" size={16} />
        <span>
          These are clearly labelled sample resources. GrowSphere does not claim access to
          enterprise files or internal content.
        </span>
      </div>
    </div>
  );
}

function ResourceRows({ items }: { items: typeof guildResources }) {
  return (
    <div className="resource-library list">
      {items.map((resource) => (
        <article key={resource.id}>
          <span>
            <Icon name="book" size={20} />
          </span>
          <div>
            <small>{resource.type}</small>
            <h3>{resource.title}</h3>
            <p>{resource.description}</p>
          </div>
          <aside>
            <GButton variant="secondary">Open</GButton>
          </aside>
        </article>
      ))}
    </div>
  );
}

function PollsPage() {
  const [votes, setVotes] = useState<Record<string, string>>({});
  return (
    <div>
      <WorkspaceTitle
        eyebrow="Voluntary community input"
        title="Polls & Discussions"
        text="Help shape upcoming Guild topics and activities through lightweight, transparent polls."
        actions={<GButton>Create poll preview</GButton>}
      />
      <div className="poll-grid">
        {polls.map((poll) => (
          <article key={poll.id}>
            <header>
              <div>
                <small>{poll.anonymous ? "ANONYMOUS RESULTS" : "COMMUNITY POLL"}</small>
                <h3>{poll.question}</h3>
                <p>
                  By {poll.author} · {poll.deadline}
                </p>
              </div>
              <span>{poll.participants} votes</span>
            </header>
            <div>
              {poll.options.map(([option, result]) => (
                <button
                  className={votes[poll.id] === option ? "selected" : ""}
                  onClick={() => setVotes({ ...votes, [poll.id]: String(option) })}
                  key={String(option)}
                >
                  <span>
                    <i>{votes[poll.id] === option && <b />}</i>
                    {option}
                  </span>
                  {votes[poll.id] && (
                    <>
                      <em>{result}%</em>
                      <div>
                        <i style={{ width: `${result}%` }} />
                      </div>
                    </>
                  )}
                </button>
              ))}
            </div>
            <footer>
              <span>Participation is optional</span>
              <GButton onClick={() => votes[poll.id] && setVotes({ ...votes })}>
                {votes[poll.id] ? "Vote recorded locally" : "Vote"}
              </GButton>
            </footer>
          </article>
        ))}
      </div>
    </div>
  );
}

function GamesGuildPage() {
  return (
    <div>
      <WorkspaceTitle
        eyebrow="Multiplayer preview"
        title="Guild Game Rooms"
        text="Enjoy low-pressure social play with Guild members across locations."
        actions={<GButton>Create room preview</GButton>}
      />
      <div className="preview-notice">
        <Icon name="gamepad" size={16} />
        <span>
          Multiplayer synchronisation and external game integrations are not active in the hackathon
          MVP.
        </span>
      </div>
      <section>
        <SectionHeader eyebrow="Coming up" title="Guild rooms" />
        <div className="guild-room-row">
          {[
            ["AI Trivia Friday", "Quiz Arena", "Friday · 5 PM", "8 / 16"],
            ["Guess the Technology", "Sketch & Guess", "Tuesday · 1 PM", "6 / 12"],
            ["Guild Word Challenge", "Word Code", "Thursday · 4 PM", "9 / 10"],
          ].map(([title, game, time, people]) => (
            <article key={title}>
              <span>
                <Icon name="gamepad" size={20} />
              </span>
              <div>
                <small>{game} · Preview</small>
                <h3>{title}</h3>
                <p>
                  {time} · {people} participants
                </p>
              </div>
              <GButton variant="secondary">View room</GButton>
            </article>
          ))}
        </div>
      </section>
      <section>
        <SectionHeader title="Game catalogue" />
        <div className="mini-game-grid">
          {games.slice(0, 4).map((game) => (
            <article key={game.id}>
              <span className={game.tone}>
                <Icon name={game.icon} size={24} />
              </span>
              <small>{game.category}</small>
              <h3>{game.title}</h3>
              <p>{game.description}</p>
              <footer>
                {game.players} · {game.duration}
              </footer>
            </article>
          ))}
        </div>
      </section>
    </div>
  );
}

function OpportunitiesPage({
  guild,
  crossGuild = false,
}: {
  guild: GuildRecord;
  crossGuild?: boolean;
}) {
  const items = crossGuild
    ? [
        [
          "Cross-Guild Project",
          "AI + Data Engineering knowledge quality POC",
          "RAG, Data",
          "2 hours/week",
        ],
        [
          "Technical Workshop",
          "Cloud + Cybersecurity secure agent tools",
          "Cloud, Security",
          "90 min",
        ],
        [
          "Creative Campaign",
          "Photography + Social Impact storytelling",
          "Photography",
          "Flexible",
        ],
      ]
    : [
        [
          "Speaker opportunity",
          "Share a practical AI story in January",
          "Presentation, AI",
          "45 min",
        ],
        [
          "Unanswered question",
          "Context management across multiple agents",
          "Agentic AI",
          "20 min",
        ],
        [
          "Mentorship request",
          "Help a new learner understand RAG basics",
          "RAG, Mentoring",
          "30 min",
        ],
        [
          "Project opening",
          "Frontend contributor for knowledge assistant",
          "React, UX",
          "2 hours/week",
        ],
        ["Learning creator", "Create an MCP starter exercise", "MCP, Teaching", "3 hours"],
        ["Challenge evaluator", "Review December challenge demos", "AI Product", "90 min"],
      ];
  return (
    <div>
      <WorkspaceTitle
        eyebrow={crossGuild ? "Joint initiatives" : "Contribute your way"}
        title={crossGuild ? "Cross-Guild Activities" : "Opportunities"}
        text={
          crossGuild
            ? "Explore collaboration across voluntary Guild communities without duplicate points attribution."
            : "Find flexible ways to share knowledge, help others and build together."
        }
        actions={
          <GButton
            variant="secondary"
            onClick={() =>
              navigate(
                `/copilot?agent=guild&context=${encodeURIComponent(guild.name + " opportunities")}`,
              )
            }
          >
            <Icon name="sparkles" size={15} />
            Match me with AI
          </GButton>
        }
      />
      <div className="opportunity-board">
        {items.map(([type, title, skills, commitment], index) => (
          <article key={title}>
            <span>
              <Icon
                name={["calendar", "message", "heart", "lightbulb", "book", "award"][index % 6]}
                size={19}
              />
            </span>
            <div>
              <small>{type}</small>
              <h3>{title}</h3>
              <div>
                <span>{skills}</span>
                <span>
                  <Icon name="clock" size={12} />
                  {commitment}
                </span>
              </div>
            </div>
            {crossGuild && (
              <div className="guild-attribution">Eligible points: {guild.name} only</div>
            )}
            <GButton variant="secondary">Express interest</GButton>
          </article>
        ))}
      </div>
    </div>
  );
}

function LeaderboardPage({ guild }: { guild: GuildRecord }) {
  const state = usePrototypeState();
  const alexXp = getGuildXp(state, guild.id, "058b1a5b-b516-4afd-ad55-9d47a5a25d50");
  const ranked = leaderboard
    .map((person) =>
      person.name === "Matthew Mander"
        ? { ...person, xp: alexXp, level: getProgression(alexXp).name }
        : person,
    )
    .sort((a, b) => b.xp - a.xp)
    .map((person, index) => ({ ...person, rank: index + 1 }));
  return (
    <div>
      <WorkspaceTitle
        eyebrow="Guild-scoped progression"
        title="Leaderboard"
        text="Celebrate visible, eligible participation within this Guild. Rankings are voluntary and never represent employee performance."
        actions={
          <>
            <select>
              <option>Monthly</option>
              <option>Seasonal</option>
              <option>Lifetime</option>
            </select>
            <select>
              <option>All activities</option>
              <option>Learning</option>
              <option>Contributions</option>
            </select>
          </>
        }
      />
      <section className="leaderboard-explainer">
        <Icon name="help" size={17} />
        <span>
          Monthly and seasonal rankings are date-bounded views. Lifetime Guild XP never resets.
          Employees with hidden leaderboard visibility are not shown.
        </span>
      </section>
      <div className="podium">
        {[ranked[1], ranked[0], ranked[2]].map((person) => (
          <article className={`rank-${person.rank}`} key={person.rank}>
            <span className="podium-medal">{person.rank}</span>
            <Avatar initials={person.initials} tone={person.tone} size="lg" />
            <h3>{person.name}</h3>
            <p>{person.level}</p>
            <strong>{person.xp} XP</strong>
            <i />
          </article>
        ))}
      </div>
      <section className="rank-table">
        <header>
          <span>Rank</span>
          <span>Employee</span>
          <span>Level</span>
          <span>Eligible XP</span>
          <span>Change</span>
        </header>
        {ranked.map((person) => (
          <div className={person.name === "Matthew Mander" ? "current" : ""} key={person.rank}>
            <strong>#{person.rank}</strong>
            <span>
              <Avatar initials={person.initials} tone={person.tone} size="sm" />
              <div>
                <strong>{person.name}</strong>
                <small>
                  {person.name === "Matthew Mander" ? "You · Visible by choice" : "Guild member"}
                </small>
              </div>
            </span>
            <span>{person.level}</span>
            <strong>{person.xp} XP</strong>
            <em>{person.change}</em>
          </div>
        ))}
      </section>
      <section className="points-explainer">
        <SectionHeader title="How eligible points are calculated" />
        <div>
          {[
            ["Learning module", "30 XP"],
            ["Passed quiz", "25 XP"],
            ["Verified meetup attendance", "20 XP"],
            ["Accepted knowledge answer", "40 XP"],
            ["Verified challenge completion", "100 XP"],
          ].map(([item, points]) => (
            <span key={item}>
              <strong>{item}</strong>
              <em>{points}</em>
            </span>
          ))}
        </div>
        <p>
          Illustrative prototype rules. No points are awarded for page views, repeated clicks or
          unsupported attendance claims.
        </p>
      </section>
    </div>
  );
}

function GuildAchievementsPage({ guild }: { guild: GuildRecord }) {
  const items = achievementsCatalog.filter(
    (item) => item.guild.includes("AI") || item.guild === "Across Guilds",
  );
  return (
    <div>
      <WorkspaceTitle
        eyebrow="Optional progress"
        title="Achievements & Missions"
        text={`Collect meaningful milestones within the ${guild.name} Guild—without streaks or inactivity penalties.`}
      />
      <div className="guild-achievement-layout">
        <section>
          <SectionHeader title="Guild achievements" />
          <div className="guild-achievement-grid">
            {items.map((item) => (
              <article className={item.progress < 100 ? "locked" : ""} key={item.id}>
                <span className={`large-badge ${item.tone}`}>
                  <i />
                  <Icon name={item.icon} size={25} />
                </span>
                <small>{item.category}</small>
                <h3>{item.name}</h3>
                <p>{item.description}</p>
                <div className="module-progress">
                  <i style={{ width: `${item.progress}%` }} />
                </div>
                <footer>{item.progress === 100 ? "Unlocked" : `${item.progress}% complete`}</footer>
              </article>
            ))}
          </div>
        </section>
        <aside>
          <SectionHeader title="Optional missions" />
          {[
            ["Complete a learning module", "Asynchronous option", 70],
            ["Attend or watch a Guild meetup", "Live or recording", 40],
            ["Answer a community question", "Knowledge sharing", 20],
            ["Contribute to an open POC", "Flexible collaboration", 15],
            ["Appreciate a fellow member", "Recognition", 80],
          ].map(([title, label, progress]) => (
            <article className="mission-card" key={String(title)}>
              <span>{progress}%</span>
              <div>
                <strong>{title}</strong>
                <small>{label}</small>
                <div className="module-progress">
                  <i style={{ width: `${progress}%` }} />
                </div>
              </div>
            </article>
          ))}
        </aside>
      </div>
    </div>
  );
}

function RewardsRecognitionPage({ guild }: { guild: GuildRecord }) {
  return (
    <div>
      <WorkspaceTitle
        eyebrow="Independent Guild wallet"
        title="Rewards & Recognition"
        text="Lifetime XP and redeemable Reward Points remain separate and scoped to this Guild."
      />
      <div className="guild-wallet">
        <div>
          <small>{guild.name.toUpperCase()} GUILD</small>
          <h2>850 lifetime XP</h2>
          <p>Contributor · 650 XP to Specialist</p>
        </div>
        <div>
          <span>
            Available reward points<strong>180 RP</strong>
          </span>
          <span>
            Appreciation allowance<strong>3 remaining</strong>
          </span>
        </div>
      </div>
      <div className="rewards-recognition-grid">
        <section>
          <SectionHeader title="Point history" />
          <div className="transaction-table">
            <header>
              <span>Activity</span>
              <span>Date</span>
              <span>Points</span>
              <span>Type</span>
              <span>Status</span>
            </header>
            {xpTransactions.map((item) => (
              <div key={item.id}>
                <span>
                  <strong>{item.activity}</strong>
                  <small>{item.entity}</small>
                </span>
                <span>{item.date}</span>
                <strong>+{item.points}</strong>
                <span>{item.type}</span>
                <em>{item.status}</em>
              </div>
            ))}
          </div>
        </section>
        <aside>
          <SectionHeader title="Recent appreciation" />
          <article className="appreciation-card">
            <span>
              <Icon name="heart" size={20} />
            </span>
            <p>
              “Alex made our first agent prototype feel achievable and brought everyone into the
              learning.”
            </p>
            <small>Kamya Bandi · Knowledge Sharing</small>
          </article>
          <article className="appreciation-card">
            <span>
              <Icon name="award" size={20} />
            </span>
            <p>“Thank you for sharing a clear MCP starter guide with the whole Guild.”</p>
            <small>Yatan Dua · Community Contribution</small>
          </article>
          <GButton onClick={() => navigate(`/copilot?agent=recognition&context=${guild.id}`)}>
            Recognise a colleague
          </GButton>
        </aside>
      </div>
      <section>
        <SectionHeader eyebrow="Future rewards" title="Catalogue preview" />
        <div className="reward-preview-row">
          {[
            ["Learning Library Pass", 140, "book"],
            ["Certification Support", 220, "award"],
            ["GrowSphere Desk Kit", 90, "gift"],
            ["Creative Workshop", 180, "camera"],
          ].map(([title, cost, icon]) => (
            <article key={String(title)}>
              <span>
                <Icon name={String(icon)} size={22} />
              </span>
              <h3>{title}</h3>
              <strong>{cost} RP</strong>
              <small>Preview only</small>
            </article>
          ))}
        </div>
      </section>
    </div>
  );
}

function ManageGuildPage({ guild }: { guild: GuildRecord }) {
  return (
    <div>
      <WorkspaceTitle
        eyebrow="Captain demo role"
        title="Manage Guild"
        text="A compact management preview for Guild leadership. Advanced administration remains outside the hackathon scope."
      />
      <div className="manage-summary">
        {[
          ["Pending approvals", 4, "clock"],
          ["Activities this month", 8, "calendar"],
          ["Member contributions", 126, "activity"],
          ["Active learners", 184, "book"],
        ].map(([label, value, icon]) => (
          <article key={String(label)}>
            <span>
              <Icon name={String(icon)} size={18} />
            </span>
            <div>
              <strong>{value}</strong>
              <small>{label}</small>
            </div>
          </article>
        ))}
      </div>
      <div className="manage-grid">
        {[
          [
            "Guild Information",
            "Review the public description, objectives and cover identity.",
            "Edit Guild Description",
            "layers",
          ],
          [
            "Leadership",
            "Captain, Co-Captain and Driver assignments are read-only in the prototype.",
            "View leadership",
            "users",
          ],
          [
            "Activities",
            "Create announcements and low-risk Guild activities.",
            "Create Activity",
            "calendar",
          ],
          [
            "Pending Approvals",
            "Review illustrative sensitive activity and idea proposals.",
            "Review Proposals",
            "clock",
          ],
          [
            "Member Contributions",
            "See aggregate contribution categories without performance scoring.",
            "View contributions",
            "award",
          ],
          [
            "Engagement Summary",
            "Open aggregate Guild participation in the shared analytics surface.",
            "View Guild Insights",
            "chart",
          ],
        ].map(([title, text, action, icon]) => (
          <article key={title}>
            <span>
              <Icon name={icon} size={20} />
            </span>
            <h3>{title}</h3>
            <p>{text}</p>
            <button onClick={() => action === "View Guild Insights" && navigate("/insights")}>
              {action}
              <Icon name="arrow" size={14} />
            </button>
          </article>
        ))}
      </div>
      <div className="preview-notice">
        <Icon name="shield" size={16} />
        <span>
          Role-aware preview only. GrowSphere does not introduce capability toggles or complex
          permission administration for individual Guilds.
        </span>
      </div>
    </div>
  );
}

function SimpleDrawer({
  title,
  close,
  children,
}: {
  title: string;
  close: () => void;
  children: ReactNode;
}) {
  return (
    <>
      <button className="drawer-backdrop" onClick={close} aria-label="Close" />
      <aside className="module-drawer">
        <div className="drawer-head">
          <div>
            <small>GrowSphere Guilds</small>
            <h2>{title}</h2>
          </div>
          <button onClick={close}>
            <Icon name="close" />
          </button>
        </div>
        <div className="drawer-body">{children}</div>
      </aside>
    </>
  );
}

export function GuildWorkspace({ path }: { path: string }) {
  const state = usePrototypeState();
  const pathname = path.split("?")[0];
  const parts = pathname.split("/").filter(Boolean);
  const guildId = parts[1];
  const guild = directoryGuilds.find((item) => item.id === guildId);
  const section = parts[2] || "overview";
  const entityId = parts[3];
  const subEntityId = parts[5];
  useEffect(() => {
    if (guild && parts.length === 2) navigate(`/guilds/${guild.id}/overview`);
  }, [guildId]);
  if (!guild)
    return (
      <div className="module-empty">
        <h3>Guild not found</h3>
        <button onClick={() => navigate("/discover")}>Return to Discover</button>
      </div>
    );
  const joined = state.membershipIds.includes(guild.id);
  const nested = parts.length > 3;
  const join = () => actions.joinGuild(guild.id, "Guild Detail");
  let content: ReactNode;
  if (section === "overview") content = <OverviewPage guild={guild} joined={joined} />;
  else if (!joined) content = <NonMemberOverview guild={guild} />;
  else if (section === "members") content = <MembersPage guild={guild} />;
  else if (section === "learning")
    content = <LearningPage guild={guild} courseId={entityId} lessonId={subEntityId} />;
  else if (section === "qa") content = <QAPage guild={guild} questionId={entityId} />;
  else if (section === "events") content = <EventsGuildPage guild={guild} eventId={entityId} />;
  else if (section === "challenges")
    content = <ChallengesPage guild={guild} challengeId={entityId} />;
  else if (section === "projects") content = <ProjectsPage guild={guild} projectId={entityId} />;
  else if (section === "mentorship") content = <MentorshipPage guild={guild} />;
  else if (section === "resources") content = <ResourcesPage />;
  else if (section === "polls") content = <PollsPage />;
  else if (section === "games") content = <GamesGuildPage />;
  else if (section === "opportunities") content = <OpportunitiesPage guild={guild} />;
  else if (section === "cross-guild") content = <OpportunitiesPage guild={guild} crossGuild />;
  else if (section === "leaderboard") content = <LeaderboardPage guild={guild} />;
  else if (section === "achievements") content = <GuildAchievementsPage guild={guild} />;
  else if (section === "rewards") content = <RewardsRecognitionPage guild={guild} />;
  else if (section === "manage") content = <ManageGuildPage guild={guild} />;
  else content = <OverviewPage guild={guild} joined={joined} />;
  return (
    <main className={`guild-workspace ${nested ? "nested" : ""}`}>
      <div className="guild-breadcrumb">
        <button onClick={() => navigate("/guilds")}>My Guilds</button>
        <Icon name="chevron" size={13} />
        <span>{guild.name}</span>
        {section !== "overview" && (
          <>
            <Icon name="chevron" size={13} />
            <strong>{section.replace("-", " ")}</strong>
          </>
        )}
      </div>
      <GuildHeader guild={guild} joined={joined} compact={nested} onJoin={join} />
      <GuildMobileNav guild={guild} active={section} />
      <div className="guild-shell">
        <GuildSidebar guild={guild} active={section} />
        <section className="guild-content">{content}</section>
      </div>
    </main>
  );
}
