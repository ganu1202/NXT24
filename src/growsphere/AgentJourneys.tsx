"use client";

import { useState, type ReactNode } from "react";
import { Avatar, Icon, navigate } from "./App";
import { directoryGuilds, eventsCatalog } from "./level2Data";
import { courses, guildProjects, mentors } from "./level3Data";
import { prototypeStore } from "./store";
import { usePrototypeState } from "./usePrototypeState";
import { actions } from "./actions";

function ACard({
  icon,
  tone,
  label,
  title,
  text,
  children,
}: {
  icon: string;
  tone: string;
  label: string;
  title: string;
  text?: string;
  children?: ReactNode;
}) {
  return (
    <article className="agent-rich-card">
      <span className={tone}>
        <Icon name={icon} size={19} />
      </span>
      <div>
        <small>{label}</small>
        <h4>{title}</h4>
        {text && <p>{text}</p>}
        {children}
      </div>
    </article>
  );
}

function AButton({
  children,
  onClick,
  secondary = false,
}: {
  children: ReactNode;
  onClick?: () => void;
  secondary?: boolean;
}) {
  return (
    <button className={`agent-action-button ${secondary ? "secondary" : ""}`} onClick={onClick}>
      {children}
    </button>
  );
}

function ActionPlan({
  title,
  items,
}: {
  title: string;
  items: { agent: string; title: string; reason: string; mode: string; consent?: string }[];
}) {
  const [selected, setSelected] = useState(items.map((_, index) => index));
  const [status, setStatus] = useState("review");
  const approve = () => {
    selected.forEach((index) => {
      const item = items[index];
      const action = actions.createAgentAction({
        type: item.agent,
        targetEntityId: item.title,
        source: "Copilot action plan",
        executionMode: item.mode.toLowerCase().includes("mock") ? "Mock Adapter" : "Local",
      });
      actions.updateAgentAction(action.id, "Executing");
      let result = { success: true, message: "Action approved." };
      if (item.title.includes("Join AI")) result = actions.joinGuild("guild-ai-generative-ai");
      if (item.title.includes("Join Cloud")) result = actions.joinGuild("guild-cloud-devops");
      if (item.title.includes("Agentic AI"))
        result = actions.enrollCourse("course-agentic-ai", "guild-ai-generative-ai");
      if (item.title.includes("Cloud Foundations"))
        result = actions.enrollCourse(courses[1].id, "guild-cloud-devops");
      if (item.title.toLowerCase().includes("introduction"))
        result = actions.requestIntroduction(
          "18e90086-b694-4322-bb3a-341fc91c4840",
          "Agentic AI mentoring",
          "Would you be open to a short introduction?",
        );
      actions.updateAgentAction(action.id, result.success ? "Completed" : "Failed", result.message);
    });
    setStatus("approved");
  };
  return (
    <section className={`agent-plan ${status}`}>
      <header>
        <span>
          <Icon name="sparkles" size={18} />
        </span>
        <div>
          <small>MULTI-AGENT ACTION PLAN · PROTOTYPE</small>
          <h4>{title}</h4>
        </div>
      </header>
      <div>
        {items.map((item, index) => (
          <label key={item.title}>
            <input
              type="checkbox"
              checked={selected.includes(index)}
              disabled={status === "approved"}
              onChange={() =>
                setSelected(
                  selected.includes(index)
                    ? selected.filter((i) => i !== index)
                    : [...selected, index],
                )
              }
            />
            <span>
              <strong>{item.title}</strong>
              <small>
                {item.agent} · {item.reason}
              </small>
              <em>
                {item.mode}
                {item.consent ? ` · ${item.consent}` : ""}
              </em>
            </span>
          </label>
        ))}
      </div>
      {status === "review" ? (
        <footer>
          <AButton onClick={approve}>Approve selected</AButton>
          <AButton secondary>Review plan</AButton>
          <button onClick={() => setSelected([])}>Cancel</button>
        </footer>
      ) : (
        <div className="agent-plan-receipt">
          <Icon name="award" size={17} />
          <span>
            <strong>Selected actions approved for prototype execution</strong>Each action still
            depends on its local or mock execution result.
          </span>
        </div>
      )}
    </section>
  );
}

function BuddyJourney() {
  return (
    <div className="agent-journey">
      <div className="agent-context-summary">
        <span>
          <Avatar initials="NJ" tone="green" />
        </span>
        <div>
          <small>DEMO NEW-JOINER SCENARIO</small>
          <h4>Welcome context</h4>
          <p>Technology · Remote · Interested in AI, learning and meeting colleagues</p>
        </div>
      </div>
      <h3>Your optional first-week connection plan</h3>
      <div className="week-plan">
        {[
          ["Day 1", "Explore your DGS community", "users"],
          ["Day 2", "Discover the AI Guild", "layers"],
          ["Day 3", "Join a beginner learning circle", "book"],
          ["Day 4", "Meet a remote colleague", "coffee"],
          ["Day 5", "Attend an online activity", "calendar"],
        ].map(([day, item, icon]) => (
          <div key={day}>
            <span>
              <Icon name={icon} size={15} />
            </span>
            <div>
              <small>{day}</small>
              <strong>{item}</strong>
            </div>
            <input type="checkbox" aria-label={`Select ${item}`} />
          </div>
        ))}
      </div>
      <div className="agent-card-grid">
        <ACard
          icon="layers"
          tone="indigo"
          label="RECOMMENDED GUILD"
          title="AI & Generative AI"
          text="Matches the new joiner’s declared interest in AI."
        >
          <AButton onClick={() => navigate("/guilds/guild-ai-generative-ai/overview")}>
            View Guild
          </AButton>
        </ACard>
        <ACard
          icon="users"
          tone="green"
          label="PEOPLE RECOMMENDATION"
          title="Kamya Bandi"
          text="AI Engineer · Available for virtual mentoring."
        >
          <AButton onClick={() => navigate("/profile")}>View profile</AButton>
        </ACard>
        <ACard
          icon="calendar"
          tone="pink"
          label="REMOTE-FRIENDLY ACTIVITY"
          title="AI Guild welcome circle"
          text="Virtual · Friday · 30 minutes"
        >
          <AButton>View activity</AButton>
        </ACard>
      </div>
      <ActionPlan
        title="Your first-week GrowSphere plan"
        items={[
          {
            agent: "Guild Agent",
            title: "Join AI & Generative AI Guild",
            reason: "Matches AI interest",
            mode: "Local prototype",
          },
          {
            agent: "Activity Agent",
            title: "Register for welcome circle",
            reason: "Remote-friendly introduction",
            mode: "Local prototype",
          },
          {
            agent: "Connection Agent",
            title: "Request introduction to Priya",
            reason: "Opted-in mentor",
            mode: "Mock adapter",
            consent: "Recipient consent required",
          },
        ]}
      />
    </div>
  );
}

function GuildAgentJourney() {
  const state = usePrototypeState();
  const cloud = directoryGuilds.find((guild) => guild.id === "guild-cloud-devops")!;
  return (
    <div className="agent-journey">
      <div className="agent-status-line">
        <span>
          <i />
          Finding relevant Guilds
        </span>
        <span>
          <i />
          Checking learning options
        </span>
        <span>
          <i />
          Matching your weekly availability
        </span>
      </div>
      <div className="agent-card-grid">
        <ACard
          icon={cloud.icon}
          tone="blue"
          label="BEST GUILD MATCH"
          title="Cloud & DevOps Guild"
          text="Open membership · 276 members · Online-friendly"
        >
          <div className="recommendation-why">
            <Icon name="sparkles" size={12} />
            Matches Cloud Computing and a two-hour weekly commitment.
          </div>
          <AButton onClick={() => navigate(`/guilds/${cloud.id}/overview`)}>
            {state.membershipIds.includes(cloud.id) ? "View Guild" : "Explore Guild"}
          </AButton>
        </ACard>
        <ACard
          icon="book"
          tone="indigo"
          label="COURSE SERIES"
          title="Cloud Foundations"
          text="Self-paced · 6 lessons · About 2 hours/week"
        >
          <AButton onClick={() => navigate(`/guilds/${cloud.id}/learning`)}>View learning</AButton>
        </ACard>
        <ACard
          icon="users"
          tone="green"
          label="SUGGESTED MENTOR"
          title={mentors[1].name}
          text="Cloud architecture · Hybrid availability"
        >
          <AButton onClick={() => navigate(`/guilds/${cloud.id}/mentorship`)}>View mentor</AButton>
        </ACard>
        <ACard
          icon="trophy"
          tone="orange"
          label="UPCOMING CHALLENGE"
          title="Cloud Cost Optimisation Sprint"
          text="Team challenge · Starts 8 January"
        >
          <AButton>View challenge</AButton>
        </ACard>
      </div>
      <section className="weekly-plan">
        <header>
          <Icon name="calendar" size={18} />
          <div>
            <small>SUGGESTED WEEKLY PLAN</small>
            <h4>Two focused hours each week</h4>
          </div>
        </header>
        <div>
          <span>30 min</span>
          <p>Watch one Cloud Foundations lesson</p>
        </div>
        <div>
          <span>45 min</span>
          <p>Try the hands-on architecture exercise</p>
        </div>
        <div>
          <span>30 min</span>
          <p>Join the asynchronous Guild discussion</p>
        </div>
        <div>
          <span>15 min</span>
          <p>Capture questions for a mentor or office hour</p>
        </div>
      </section>
      <ActionPlan
        title="Cloud learning and participation plan"
        items={[
          {
            agent: "Guild Agent",
            title: "Join Cloud & DevOps Guild",
            reason: "Best community match",
            mode: "Local prototype",
          },
          {
            agent: "Guild Agent",
            title: "Enrol in Cloud Foundations",
            reason: "Fits weekly availability",
            mode: "Local prototype",
          },
          {
            agent: "Connection Agent",
            title: "Request mentor introduction",
            reason: "Architecture expertise",
            mode: "Mock adapter",
            consent: "Recipient consent required",
          },
        ]}
      />
    </div>
  );
}

function SupportJourney() {
  const [missing, setMissing] = useState(false);
  return (
    <div className="agent-journey">
      <section className="grounded-answer">
        <header>
          <span>
            <Icon name="message" size={18} />
          </span>
          <div>
            <small>SYNTHETIC KNOWLEDGE BASE</small>
            <h4>
              {missing ? "I couldn’t find this information" : "How to participate in a Guild"}
            </h4>
          </div>
        </header>
        {missing ? (
          <p>
            I couldn’t find this in the available knowledge base. You may need to contact the
            appropriate internal support team. No official support link is available in this
            prototype.
          </p>
        ) : (
          <>
            <p>
              Guilds are voluntary, open-membership communities. You can explore a Guild publicly,
              join from Discover or its overview, and choose activities that fit your interests and
              availability.
            </p>
            <ol>
              <li>Open Discover Guilds.</li>
              <li>Review the Guild description and upcoming opportunities.</li>
              <li>Select Join Guild.</li>
              <li>Choose learning, events or contribution opportunities voluntarily.</li>
            </ol>
          </>
        )}
        <footer>
          <button onClick={() => setMissing(!missing)}>
            {missing ? "Show available answer" : "Preview insufficient information state"}
          </button>
          <AButton onClick={() => navigate("/discover")}>Explore Guilds</AButton>
        </footer>
      </section>
      {!missing && (
        <div className="source-cards">
          <ACard
            icon="book"
            tone="blue"
            label="SYNTHETIC REFERENCE"
            title="GrowSphere Guild Participation Guide"
            text="Section: Open membership and voluntary participation"
          >
            <blockquote>
              “Employees may join interest-based Guilds and choose activities that suit their goals
              and availability.”
            </blockquote>
          </ACard>
          <ACard
            icon="layers"
            tone="indigo"
            label="PRODUCT REFERENCE"
            title="Proposing a new Guild"
            text="Section: Proposal review"
          >
            <blockquote>
              “Guild proposals require administrator review but no minimum number of interested
              employees.”
            </blockquote>
          </ACard>
        </div>
      )}
      <div className="related-questions">
        <small>RELATED QUESTIONS</small>
        {[
          "How do I propose a new Guild?",
          "What is my assigned DGS community?",
          "How can I recognise a colleague?",
        ].map((item) => (
          <button key={item}>
            {item}
            <Icon name="chevron" size={13} />
          </button>
        ))}
      </div>
    </div>
  );
}

function FormsJourney() {
  const [step, setStep] = useState(0);
  const [status, setStatus] = useState("In Progress");
  const [responses, setResponses] = useState<Record<string, string[]>>({});
  const forms = [
    ["Annual Employee Interests & Engagement Survey", "Due 20 Dec", "5 min"],
    ["Learning Preferences Questionnaire", "No fixed due date", "3 min"],
    ["Community Participation Preferences", "Due 8 Jan", "4 min"],
    ["Employee Skills Update — Demo", "Draft saved", "6 min"],
  ];
  const questions = [
    {
      label: "Which professional capabilities are you interested in developing?",
      options: ["Generative AI", "Cloud Engineering", "Data Engineering", "Leadership"],
    },
    {
      label: "What is your preferred participation mode?",
      options: ["Virtual", "Hybrid", "In-person", "No preference"],
    },
    {
      label: "How much time would you voluntarily allocate each week?",
      options: ["Less than 1 hour", "1–2 hours", "2–4 hours", "Flexible"],
    },
  ];
  return (
    <div className="agent-journey">
      <div className="pending-forms">
        {forms.map(([title, due, time], index) => (
          <article key={title}>
            <span>
              <Icon name="book" size={18} />
            </span>
            <div>
              <small>SAMPLE ORGANISATIONAL FORM</small>
              <h4>{title}</h4>
              <p>
                {due} · About {time}
              </p>
            </div>
            <AButton secondary onClick={() => index === 0 && setStep(1)}>
              {index === 3 ? "Resume" : "Start form"}
            </AButton>
          </article>
        ))}
      </div>
      {step > 0 && step <= questions.length && (
        <section className="conversational-form">
          <header>
            <div>
              <small>ANNUAL EMPLOYEE INTERESTS & ENGAGEMENT SURVEY</small>
              <h4>
                Question {step} of {questions.length}
              </h4>
            </div>
            <span>{Math.round((step / questions.length) * 100)}%</span>
          </header>
          <div className="module-progress">
            <i style={{ width: `${(step / questions.length) * 100}%` }} />
          </div>
          <p>{questions[step - 1].label}</p>
          <span className="required-label">Required</span>
          <div className="form-choice-grid">
            {questions[step - 1].options.map((option) => (
              <label key={option}>
                <input
                  type={step === 1 ? "checkbox" : "radio"}
                  name={`question-${step}`}
                  checked={(responses[`question-${step}`] || []).includes(option)}
                  onChange={() =>
                    setResponses((current) => {
                      const key = `question-${step}`;
                      const values = current[key] || [];
                      return {
                        ...current,
                        [key]:
                          step === 1
                            ? values.includes(option)
                              ? values.filter((item) => item !== option)
                              : [...values, option]
                            : [option],
                      };
                    })
                  }
                />
                {option}
              </label>
            ))}
          </div>
          <footer>
            <button disabled={step === 1} onClick={() => setStep(step - 1)}>
              Previous
            </button>
            <button
              onClick={() => {
                setStatus("Draft");
                actions.saveFormDraft("annual-engagement-survey", responses);
              }}
            >
              Save and continue later
            </button>
            <AButton onClick={() => responses[`question-${step}`]?.length && setStep(step + 1)}>
              Continue
            </AButton>
          </footer>
        </section>
      )}
      {step > questions.length && (
        <section className="form-review">
          <header>
            <span>
              <Icon name="award" size={18} />
            </span>
            <div>
              <small>READY FOR REVIEW</small>
              <h4>Annual Employee Interests & Engagement Survey</h4>
            </div>
            <em>{status}</em>
          </header>
          {[
            ["Capabilities", "Generative AI, Cloud Engineering"],
            ["Participation mode", "Virtual"],
            ["Weekly time", "1–2 hours"],
          ].map(([label, answer]) => (
            <div key={label}>
              <span>
                <strong>{label}</strong>
                <small>{answer}</small>
              </span>
              <button>Edit response</button>
            </div>
          ))}
          <div className="form-destination">
            <Icon name="shield" size={16} />
            <span>
              This form will be submitted to the GrowSphere prototype using a mock organisational
              form adapter.
            </span>
          </div>
          {status !== "Mock Submitted" ? (
            <footer>
              <AButton secondary>Edit responses</AButton>
              <AButton
                onClick={() => {
                  const result = actions.submitForm("annual-engagement-survey", responses, [
                    "question-1",
                    "question-2",
                    "question-3",
                  ]);
                  if (result.success) setStatus("Mock Submitted");
                }}
              >
                Submit form
              </AButton>
            </footer>
          ) : (
            <div className="submission-receipt">
              <Icon name="award" size={20} />
              <span>
                <strong>Mock form submitted</strong>Confirmation ID: GS-DEMO-2412 · No live Workday
                or Microsoft system was contacted.
              </span>
            </div>
          )}
        </section>
      )}
    </div>
  );
}

function ConnectionJourney() {
  const [status, setStatus] = useState("Match recommended");
  const [message, setMessage] = useState(
    "Hi Priya, Alex is exploring Agentic AI and would value a short conversation about practical MCP integrations. Would you be open to an introduction?",
  );
  return (
    <div className="agent-journey">
      <div className="match-results">
        {[
          ["KB", "Kamya Bandi", "AI Engineer", "Agentic AI · MCP", "Virtual mentor", "violet"],
          [
            "YD",
            "Yatan Dua",
            "Data Architect",
            "RAG systems · Architecture",
            "Hybrid",
            "blue",
          ],
          ["NN", "Nakul Narain", "Cloud Engineer", "Agent tools · Cloud", "Remote", "green"],
        ].map(([initials, name, role, skills, mode, tone]) => (
          <article key={name}>
            <Avatar initials={initials} tone={tone} size="lg" />
            <div>
              <small>WORKS OUTSIDE YOUR TEAM</small>
              <h4>{name}</h4>
              <p>{role} · Technology</p>
              <div>
                <span>{skills}</span>
                <span>
                  <Icon name="wifi" size={12} />
                  {mode}
                </span>
              </div>
              <blockquote>
                Shares your interest in Agentic AI and participates in a related Guild.
              </blockquote>
              <footer>
                <button onClick={() => navigate("/profile")}>View profile</button>
                <AButton
                  onClick={() => {
                    const result = actions.requestIntroduction(
                      "18e90086-b694-4322-bb3a-341fc91c4840",
                      "Practical MCP integrations for AI agents",
                      message,
                    );
                    setStatus(result.success ? "Recipient consent pending" : result.message);
                  }}
                >
                  Request introduction
                </AButton>
              </footer>
            </div>
          </article>
        ))}
      </div>
      <section className="introduction-proposal">
        <header>
          <span>
            <Avatar initials="KB" tone="violet" />
            <Avatar initials="MM" tone="indigo" />
          </span>
          <div>
            <small>INTRODUCTION PROPOSAL</small>
            <h4>Matthew Mander + Kamya Bandi</h4>
          </div>
          <em>{status}</em>
        </header>
        <dl>
          <div>
            <dt>Topic</dt>
            <dd>Practical MCP integrations for AI agents</dd>
          </div>
          <div>
            <dt>Match rationale</dt>
            <dd>Shared Agentic AI interest; complementary implementation experience</dd>
          </div>
          <div>
            <dt>Participation</dt>
            <dd>Virtual · 30 minutes · Suggested Tuesday 3:30 PM</dd>
          </div>
        </dl>
        <label>
          Suggested introduction message
          <textarea value={message} onChange={(event) => setMessage(event.target.value)} />
        </label>
        <div className="consent-note">
          <Icon name="shield" size={16} />
          The recipient’s consent is required. This does not create a meeting or confirmed
          connection.
        </div>
        <footer>
          <AButton secondary>Review</AButton>
          <AButton secondary>Edit</AButton>
          <AButton
            onClick={() => {
              const result = actions.requestIntroduction(
                "18e90086-b694-4322-bb3a-341fc91c4840",
                "Practical MCP integrations for AI agents",
                message,
              );
              setStatus(result.success ? "Recipient consent pending" : result.message);
            }}
          >
            Request introduction
          </AButton>
        </footer>
      </section>
    </div>
  );
}

function ActivityJourney() {
  const state = usePrototypeState();
  const [selected, setSelected] = useState(eventsCatalog[0]);
  const [status, setStatus] = useState("Awaiting Approval");
  const recommended = eventsCatalog
    .filter((event) => ["Virtual", "Hybrid"].includes(event.mode))
    .slice(0, 4);
  return (
    <div className="agent-journey">
      <div className="agent-filter-summary">
        <Icon name="sparkles" size={15} />
        <span>
          Showing remote-friendly activities this week · Ask a follow-up to narrow by duration,
          topic or day.
        </span>
      </div>
      <div className="activity-recommendations">
        {recommended.map((event) => (
          <article key={event.id}>
            <div className={`agent-event-art ${event.accent}`}>
              <Icon name="calendar" size={20} />
            </div>
            <div>
              <small>
                {event.category} · {event.source}
              </small>
              <h4>{event.title}</h4>
              <p>
                {event.date} · {event.time} · {event.mode}
              </p>
              <blockquote>
                {event.mode === "Virtual"
                  ? "Fully accessible while working remotely."
                  : "Includes an online participation option."}
              </blockquote>
              <footer>
                <span>
                  {state.registeredEventIds.includes(event.id) ? "Registered" : "Registration open"}
                </span>
                <button onClick={() => setSelected(event)}>Coordinate</button>
              </footer>
            </div>
          </article>
        ))}
      </div>
      <section className={`coordination-card ${status.toLowerCase().replace(" ", "-")}`}>
        <header>
          <span>
            <Icon name="calendar" size={18} />
          </span>
          <div>
            <small>ACTIVITY AGENT · LOCAL + MOCK ACTIONS</small>
            <h4>Register and prepare a calendar reminder</h4>
          </div>
          <em>{status}</em>
        </header>
        <div>
          <strong>{selected.title}</strong>
          <span>
            {selected.date} · {selected.time} · {selected.mode}
          </span>
        </div>
        <ul>
          <li>Event registration — Local prototype</li>
          <li>Calendar reminder — Mock enterprise adapter</li>
        </ul>
        {status === "Awaiting Approval" ? (
          <footer>
            <AButton secondary>Review</AButton>
            <AButton
              onClick={() => {
                const action = actions.createAgentAction({
                  type: "EVENT_REGISTRATION",
                  targetEntityId: selected.id,
                  source: "Activity Agent",
                });
                actions.updateAgentAction(action.id, "Executing");
                const result = actions.registerEvent(selected.id);
                actions.updateAgentAction(
                  action.id,
                  result.success ? "Completed" : "Failed",
                  result.message,
                );
                setStatus(result.success ? "Completed" : "Failed");
              }}
            >
              Approve
            </AButton>
          </footer>
        ) : (
          <div className="submission-receipt">
            <Icon name="award" size={19} />
            <span>
              <strong>Registration completed locally</strong>Calendar reminder is a mock preview.
              Attendance has not been recorded.
            </span>
          </div>
        )}
      </section>
    </div>
  );
}

function RecognitionJourney() {
  const state = usePrototypeState();
  const [message, setMessage] = useState(
    "Thank you, Priya, for taking the time to explain MCP integrations and sharing practical examples. Your guidance helped me gain confidence and continue my Agentic AI learning journey.",
  );
  const [status, setStatus] = useState("Draft");
  return (
    <div className="agent-journey">
      <section className="recognition-composer">
        <header>
          <Avatar initials="KB" tone="violet" size="lg" />
          <div>
            <small>RECIPIENT</small>
            <h4>Kamya Bandi</h4>
            <p>AI Engineer · AI & Generative AI Guild</p>
          </div>
          <span>{state.appreciationAllowance} appreciations remaining</span>
        </header>
        <div className="recognition-fields">
          <label>
            Contribution category
            <select defaultValue="Knowledge Sharing">
              <option>Knowledge Sharing</option>
              <option>Mentorship</option>
              <option>Collaboration</option>
              <option>Innovation</option>
              <option>Community Contribution</option>
              <option>Learning Support</option>
              <option>Teamwork</option>
            </select>
          </label>
          <label>
            Related Guild
            <select>
              <option>AI & Generative AI Guild</option>
              <option>Not Guild-specific</option>
            </select>
          </label>
          <label className="full">
            Appreciation message
            <textarea value={message} onChange={(event) => setMessage(event.target.value)} />
          </label>
          <label>
            Visibility
            <select>
              <option>Visible in Guild</option>
              <option>Recipient only</option>
              <option>Visible on profiles</option>
            </select>
          </label>
          <label>
            Eligible point preview
            <input value="Up to 10 RP · Subject to policy" readOnly />
          </label>
        </div>
        <div className="allowance-note">
          <Icon name="heart" size={16} />
          Meaningful, attributable appreciation only. This is not an unrestricted reward transfer.
        </div>
      </section>
      <section className="recognition-review">
        <header>
          <span>
            <Icon name="award" size={20} />
          </span>
          <div>
            <small>APPRECIATION REVIEW</small>
            <h4>{status === "Completed" ? "Recognition receipt" : "Ready to confirm"}</h4>
          </div>
        </header>
        <div>
          <strong>Kamya Bandi · Knowledge Sharing</strong>
          <blockquote>“{message}”</blockquote>
          <span>AI & Generative AI Guild · Visible in Guild</span>
        </div>
        {status !== "Completed" ? (
          <footer>
            <AButton secondary>Edit</AButton>
            <button>Cancel</button>
            <AButton
              onClick={() => {
                const result = actions.submitRecognition({
                  recipientId: "18e90086-b694-4322-bb3a-341fc91c4840",
                  message,
                  category: "Knowledge Sharing",
                  guildId: "guild-ai-generative-ai",
                  visibility: "Visible in Guild",
                });
                if (result.success) setStatus("Completed");
              }}
            >
              Confirm appreciation
            </AButton>
          </footer>
        ) : (
          <div className="submission-receipt">
            <Icon name="award" size={19} />
            <span>
              <strong>Appreciation recorded locally</strong>Recognition history and the shared
              prototype event store were updated.
            </span>
          </div>
        )}
      </section>
    </div>
  );
}

function AutoJourney() {
  return (
    <div className="agent-journey">
      <div className="orchestration-status">
        <span>
          <Icon name="heart" size={14} />
          Understanding your engagement goal
        </span>
        <span>
          <Icon name="layers" size={14} />
          Finding relevant Guilds and learning
        </span>
        <span>
          <Icon name="users" size={14} />
          Looking for consenting colleagues
        </span>
        <span>
          <Icon name="calendar" size={14} />
          Checking accessible activities
        </span>
      </div>
      <div className="agent-card-grid">
        <ACard
          icon="layers"
          tone="indigo"
          label="GUILD AGENT"
          title="AI & Generative AI Guild"
          text="A strong match for your learning goal."
        >
          <AButton onClick={() => navigate("/guilds/guild-ai-generative-ai/overview")}>
            View Guild
          </AButton>
        </ACard>
        <ACard
          icon="users"
          tone="green"
          label="CONNECTION AGENT"
          title="Kamya Bandi"
          text="Opted-in mentor · Virtual availability"
        >
          <AButton>Review match</AButton>
        </ACard>
        <ACard
          icon="calendar"
          tone="pink"
          label="ACTIVITY AGENT"
          title="Building Multi-Agent Systems"
          text="Virtual · Friday · 60 minutes"
        >
          <AButton>View event</AButton>
        </ACard>
      </div>
      <ActionPlan
        title="Your personalised AI learning and engagement plan"
        items={[
          {
            agent: "Guild Agent",
            title: "Join AI & Generative AI Guild",
            reason: "Matches your AI goal",
            mode: "Local prototype",
          },
          {
            agent: "Guild Agent",
            title: "Enrol in Agentic AI Engineering",
            reason: "Structured learning path",
            mode: "Local prototype",
          },
          {
            agent: "Connection Agent",
            title: "Request introduction to Priya",
            reason: "Available mentor",
            mode: "Mock adapter",
            consent: "Recipient consent required",
          },
          {
            agent: "Activity Agent",
            title: "Register for Multi-Agent Systems talk",
            reason: "Remote-friendly this week",
            mode: "Local prototype",
          },
        ]}
      />
    </div>
  );
}

export function AgentJourney({ agentId }: { agentId: string }) {
  if (agentId === "buddy") return <BuddyJourney />;
  if (agentId === "guild") return <GuildAgentJourney />;
  if (agentId === "support") return <SupportJourney />;
  if (agentId === "forms") return <FormsJourney />;
  if (agentId === "connection") return <ConnectionJourney />;
  if (agentId === "activity") return <ActivityJourney />;
  if (agentId === "recognition") return <RecognitionJourney />;
  return <AutoJourney />;
}
