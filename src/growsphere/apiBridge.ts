import type { EngagementEvent, NotificationRecord, PrototypeState, XpTransaction } from "./store";

/**
 * Connects the page state to the schema-shaped API (/api/me, /api/guilds, ...).
 * The pages keep their own state shape; this file turns API rows (snake_case, SQL codes)
 * into that shape and sends the person's changes to the API.
 */
/* eslint-disable @typescript-eslint/no-explicit-any */
type Row = Record<string, any>;

export async function request(method: string, path: string, body?: unknown): Promise<any> {
  const response = await fetch(`/api${path}`, {
    method,
    headers: { "Content-Type": "application/json" },
    body: body === undefined ? undefined : JSON.stringify(body),
    cache: "no-store",
  });
  if (!response.ok) throw new Error(`${method} ${path} failed (${response.status})`);
  return response.status === 204 ? null : response.json();
}

const list = async (path: string): Promise<Row[]> =>
  (await request("GET", `${path}${path.includes("?") ? "&" : "?"}limit=100`)).data;

// ------------------------------------------------------------ code <-> label tables
const categoryCodes: Record<string, string> = {
  "Technology & Engineering": "TECHNOLOGY",
  "Professional & Business": "PROFESSIONAL",
  "Sports & Fitness": "SPORTS",
  "Creative & Cultural": "CREATIVE",
  "Gaming & Recreation": "GAMING",
  "Social Impact & Lifestyle": "SOCIAL",
};
const categoryNames = Object.fromEntries(Object.entries(categoryCodes).map(([name, code]) => [code, name]));
export const categoryCode = (name: string) => categoryCodes[name] ?? "TECHNOLOGY";

/** "AWAITING_RESPONSE" -> "Awaiting Response" */
const titleCase = (code: string) =>
  code
    .toLowerCase()
    .split("_")
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
    .join(" ");

const registrationStatus: Record<string, PrototypeState["eventRegistrations"][string]> = {
  REGISTERED: "Registered",
  ATTENDED: "Attended",
  NOT_ATTENDED: "Not Attended",
  CANCELLED: "Cancelled",
};
const introductionStatus: Record<string, string> = {
  CONSENT_PENDING: "Recipient Consent Pending",
  ACCEPTED: "Introduction Accepted",
  DECLINED: "Declined",
};
const mode: Record<string, EngagementEvent["executionMode"]> = { LOCAL: "Local", MOCK_ADAPTER: "Mock Adapter", PREVIEW: "Preview" };
const provenance: Record<string, EngagementEvent["provenance"]> = {
  SEEDED_HISTORY: "Seeded historical sample",
  LIVE_PROTOTYPE: "Live prototype interaction",
  MOCK_EXTERNAL_TRANSACTION: "Mock external transaction",
};

// Ids of server rows the pages do not keep, found while loading.
const known = { assignmentByForm: {} as Record<string, string>, entryByChallenge: {} as Record<string, string> };

// ------------------------------------------------------------ read: API -> page state
export async function fetchBridged(): Promise<Partial<PrototypeState>> {
  const [me, memberships, registrations, notifications, xp, events, proposals, topics] = await Promise.all([
    request("GET", "/me").then((r) => r.data as Row),
    list("/me/memberships"),
    list("/me/registrations"),
    list("/me/notifications"),
    list("/me/xp-transactions"),
    list("/me/engagement-events"),
    list("/guild-proposals"),
    list("/topics"),
  ]);
  const [enrolments, allowance, received, sent, assignments, introductions, challenges, projects, mentorship, questions] =
    await Promise.all([
      list("/me/enrolments"),
      request("GET", "/me/appreciation-allowance").then((r) => r.data as Row),
      list("/recognitions?direction=received"),
      list("/recognitions?direction=sent"),
      list("/me/form-assignments"),
      list("/introductions"),
      list("/challenges"),
      list("/projects"),
      list("/me/mentorship-requests"),
      list("/questions"),
    ]);
  const myId: string = me.id;
  const p: Row = me.profile ?? {};

  const eventRegistrations: PrototypeState["eventRegistrations"] = {};
  for (const r of registrations) eventRegistrations[r.activity_id] = registrationStatus[r.status] ?? "Registered";

  // Answers by the person, and their votes, live inside each question.
  const answered = await Promise.all(questions.filter((q) => q.answer_count > 0).map((q) => request("GET", `/questions/${q.id}`).then((r) => r.data as Row)));
  const myAnswers = answered.flatMap((q) => q.answers.filter((a: Row) => a.author_id === myId).map((a: Row) => ({ ...a, question_id: q.id })));
  const votes = [
    ...questions.filter((q) => q.my_vote === 1).map((q) => `${myId}:${q.id}`),
    ...answered.flatMap((q) => q.answers.filter((a: Row) => a.my_vote === 1).map((a: Row) => `${myId}:${a.id}`)),
  ];

  known.assignmentByForm = Object.fromEntries(assignments.map((a) => [a.form_id, a.id]));
  known.entryByChallenge = Object.fromEntries(challenges.filter((c) => c.my_entry).map((c) => [c.id, c.my_entry.id]));

  const recognitionRows = [...received, ...sent.filter((s) => !received.some((r) => r.id === s.id))];

  return {
    membershipIds: memberships.filter((m) => m.status === "ACTIVE").map((m) => m.guild_id),
    eventRegistrations,
    registeredEventIds: registrations.filter((r) => r.status === "REGISTERED").map((r) => r.activity_id),
    interests: p.interests ?? [],
    skills: p.skills ?? [],
    profile: {
      introduction: p.introduction ?? "",
      learningAspirations: p.learning_aspirations ?? "",
      participationMode: p.participation_mode ?? "",
      availability: p.availability ?? "",
      mentorDiscovery: !!p.mentor_discovery,
      matchingConsent: !!p.matching_consent,
      achievementVisibility: !!p.achievement_visibility,
      leaderboardVisibility: !!p.leaderboard_visibility,
      aiPersonalisation: !!p.ai_personalisation,
    },
    notifications: notifications.map(
      (n): NotificationRecord => ({
        id: n.id,
        type: n.notification_type,
        title: n.title,
        detail: n.detail ?? "",
        relatedPath: n.related_path ?? "/home",
        createdAt: n.created_at,
        read: n.read_at !== null,
      }),
    ),
    xpTransactions: xp.map(
      (t): XpTransaction => ({
        id: t.id,
        businessKey: t.business_key,
        employeeId: t.employee_id,
        guildId: t.guild_id,
        sourceActivityId: t.source_activity_id,
        eventType: t.event_type,
        amount: t.amount,
        reason: t.reason,
        timestamp: t.occurred_at,
        eligibilityRule: t.eligibility_rule ?? "",
        verificationStatus: t.verification_status === "VERIFIED" ? "Verified" : "Pending",
        synthetic: t.is_seeded,
      }),
    ),
    events: events.map(
      (e): EngagementEvent => ({
        id: e.id,
        employeeId: e.employee_id,
        type: e.event_type,
        source: e.source_module,
        relatedEntityId: e.related_entity_id ?? "",
        guildId: e.guild_id ?? undefined,
        timestamp: e.occurred_at,
        outcome: e.outcome,
        executionMode: mode[e.execution_mode] ?? "Local",
        synthetic: e.provenance === "SEEDED_HISTORY",
        meaningful: e.meaningful,
        sourceActionId: e.agent_action_id ?? undefined,
        provenance: provenance[e.provenance],
      }),
    ),
    proposals: proposals.map((g) => ({
      id: g.id,
      name: g.name,
      category: categoryNames[g.category_code] ?? g.category_code,
      status: titleCase(g.status),
    })),
    interestedTopicIds: topics.filter((t) => t.my_interest === "INTERESTED").map((t) => t.id),
    skippedTopicIds: topics.filter((t) => t.my_interest === "SKIPPED").map((t) => t.id),

    // learning
    enrolments: enrolments.map((e) => ({
      id: e.id,
      employeeId: e.employee_id,
      courseId: e.course_id,
      guildId: e.guild_id,
      status: e.status === "COMPLETED" ? ("Completed" as const) : ("Enrolled" as const),
      enrolledAt: e.enrolled_at,
      completedAt: e.completed_at ?? undefined,
    })),
    completedLessonIds: [...new Set(enrolments.flatMap((e) => e.completed_lesson_ids as string[]))],

    // recognition
    appreciationAllowance: allowance.remaining,
    recognitions: recognitionRows.map((r) => ({
      id: r.id,
      senderId: r.sender_id,
      recipientId: r.recipient_id,
      message: r.message,
      category: r.category,
      guildId: r.guild_id ?? undefined,
      visibility: r.visibility,
      timestamp: r.created_at,
    })),

    // forms
    formDrafts: Object.fromEntries(assignments.filter((a) => a.responses).map((a) => [a.form_id, a.responses])),
    formStatuses: Object.fromEntries(assignments.map((a) => [a.form_id, titleCase(a.status)])),
    formReceipts: assignments
      .filter((a) => a.submission)
      .map((a) => ({ id: a.submission.id, formId: a.form_id, confirmationId: a.submission.confirmation_id, timestamp: a.submission.submitted_at })),

    // introductions (the ones the person asked for and the ones asked of them)
    introductions: introductions.map((i) => ({
      id: i.id,
      requesterId: i.requester_id,
      recipientId: i.requester_id === myId ? (i.participants[0]?.employee_id ?? "") : myId,
      topic: i.topic,
      message: i.message ?? "",
      status: introductionStatus[i.status] ?? titleCase(i.status),
      timestamp: i.created_at,
    })),

    // challenges, projects, mentorship
    challengeRecords: Object.fromEntries(
      challenges
        .filter((c) => c.my_entry)
        .map((c) => [c.id, { status: titleCase(c.my_entry.status), title: c.my_entry.title ?? undefined, description: c.my_entry.description ?? undefined, link: c.my_entry.submission_url ?? undefined }]),
    ),
    projectRequests: projects
      .filter((x) => x.my_membership && x.my_membership.role !== "LEAD")
      .map((x) => ({ id: `${x.id}:${myId}`, projectId: x.id, employeeId: myId, status: titleCase(x.my_membership.status), timestamp: x.my_membership.requested_at })),
    mentorshipRequests: mentorship.map((m) => ({
      id: m.id,
      mentorId: m.mentor_id,
      employeeId: m.employee_id,
      objective: m.objective,
      status: titleCase(m.status),
      timestamp: m.created_at,
    })),

    // knowledge Q&A
    publishedQuestions: questions
      .filter((q) => q.author_id === myId)
      .map((q) => ({ id: q.id, title: q.title, description: q.description, tags: q.tags, authorId: q.author_id, timestamp: q.created_at })),
    publishedAnswers: myAnswers.map((a) => ({ id: a.id, questionId: a.question_id, text: a.body, authorId: a.author_id, accepted: !!a.accepted_at, timestamp: a.created_at })),
    votes,
  };
}

// ------------------------------------------------------------ write: page actions -> API
const myEnrolmentFor = async (courseId: string): Promise<Row | undefined> => (await list("/me/enrolments")).find((e) => e.course_id === courseId);

export const api = {
  enrol: (courseId: string) => request("POST", `/courses/${courseId}/enrolments`, {}),
  async completeLesson(courseId: string, lessonId: string) {
    const enrolment = await myEnrolmentFor(courseId);
    if (enrolment) await request("POST", `/enrolments/${enrolment.id}/lesson-completions`, { lesson_id: lessonId });
  },
  /** answers: question id -> chosen option labels (or option ids). */
  async submitQuiz(quizId: string, answers: Record<string, string[]>) {
    const quiz = (await request("GET", `/quizzes/${quizId}`)).data as Row;
    const enrolment = await myEnrolmentFor(quiz.course_id);
    if (!enrolment) return;
    const optionId = (questionId: string, value: string) => {
      const question = quiz.questions.find((q: Row) => q.id === questionId);
      return question?.options.find((o: Row) => o.id === value || o.label === value)?.id ?? value;
    };
    await request("POST", `/quizzes/${quizId}/attempts`, {
      enrolment_id: enrolment.id,
      answers: Object.entries(answers).map(([questionId, values]) => ({ question_id: questionId, option_ids: values.map((v) => optionId(questionId, v)) })),
    });
  },
  askQuestion: (guildId: string, title: string, description: string, tags: string[]) => request("POST", `/guilds/${guildId}/questions`, { title, description, tags }),
  answerQuestion: (questionId: string, body: string) => request("POST", `/questions/${questionId}/answers`, { body }),
  vote: (entityId: string) => request("PUT", `/${entityId.startsWith("answer") ? "answers" : "questions"}/${entityId}/vote`, { vote: 1 }),
  joinChallenge: (challengeId: string) => request("POST", `/challenges/${challengeId}/entries`),
  async submitChallenge(challengeId: string, title: string, description: string, link: string) {
    const entryId = known.entryByChallenge[challengeId] ?? ((await request("GET", `/challenges/${challengeId}`)).data.my_entry?.id as string | undefined);
    if (entryId) await request("PATCH", `/challenge-entries/${entryId}`, { title, description, submission_url: link || undefined, status: "SUBMITTED" });
  },
  requestProject: (projectId: string) => request("POST", `/projects/${projectId}/members`, {}),
  requestMentorship: (mentorId: string, objective: string) => request("POST", `/mentors/${mentorId}/requests`, { objective }),
  async saveForm(formId: string, responses: Record<string, unknown>) {
    const assignmentId = known.assignmentByForm[formId] ?? `assign-${formId}`;
    await request("PUT", `/form-assignments/${assignmentId}/responses`, { responses });
    return assignmentId;
  },
  async submitForm(formId: string, responses: Record<string, unknown>) {
    const assignmentId = await api.saveForm(formId, responses);
    await request("POST", `/form-assignments/${assignmentId}/submission`);
  },
  requestIntroduction: (recipientId: string, topic: string, message: string) => request("POST", "/introductions", { recipient_id: recipientId, topic, message: message || undefined }),
  respondToIntroduction: (id: string, accept: boolean) => request("POST", `/introductions/${id}/response`, { consent: accept ? "ACCEPTED" : "DECLINED" }),
  recognise: (input: { recipientId: string; message: string; category: string; guildId?: string; visibility: string }, key: string) =>
    request("POST", "/recognitions", { recipient_id: input.recipientId, message: input.message, category: input.category, visibility: input.visibility, guild_id: input.guildId, idempotency_key: key }),
};
