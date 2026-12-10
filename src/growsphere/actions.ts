import { directoryGuilds, eventsCatalog } from "./level2Data";
import { api } from "./apiBridge";
import { courses, guildQuestions } from "./level3Data";
import {
  createEvent,
  createNotification,
  prototypeStore,
  syncApi,
  type AgentAction,
  type ExecutionMode,
  type PrototypeState,
  type XpTransaction,
} from "./store";

export type ActionResult<T = unknown> = {
  success: boolean;
  message: string;
  updated?: T;
  error?: string;
  eventId?: string;
  xpTransactionId?: string;
  receiptId?: string;
  duplicate?: boolean;
};

function eventWithAction(
  type: string,
  source: string,
  entityId: string,
  actionId: string,
  options = {},
) {
  return createEvent(type, source, entityId, { sourceActionId: actionId, ...options });
}

function addXp(
  current: PrototypeState,
  input: Omit<XpTransaction, "id" | "timestamp" | "employeeId" | "synthetic">,
): { state: PrototypeState; transaction?: XpTransaction } {
  const existing = current.xpTransactions.find((item) => item.businessKey === input.businessKey);
  if (existing) return { state: current, transaction: existing };
  const transaction: XpTransaction = {
    ...input,
    id: `xp-${Date.now()}-${input.businessKey}`,
    employeeId: current.activePersonaId,
    timestamp: new Date().toISOString(),
    synthetic: false,
  };
  return {
    state: { ...current, xpTransactions: [transaction, ...current.xpTransactions] },
    transaction,
  };
}

function notification(type: string, title: string, detail: string, path: string) {
  return createNotification(type, title, detail, path);
}

export const actions = {
  joinGuild(guildId: string, source = "Guilds"): ActionResult {
    const state = prototypeStore.get();
    const guild = directoryGuilds.find((item) => item.id === guildId);
    if (!guild) return { success: false, message: "Guild not found.", error: "INVALID_GUILD" };
    if (state.membershipIds.includes(guildId))
      return {
        success: true,
        message: `You’re already a member of ${guild.name} Guild.`,
        duplicate: true,
        updated: guild,
      };
    const actionId = `action-join-${state.activePersonaId}-${guildId}`;
    const event = eventWithAction("GUILD_JOINED", source, guildId, actionId, {
      guildId,
      outcome: "Success",
      meaningful: false,
    });
    prototypeStore.update((current) => ({
      ...current,
      membershipIds: [...current.membershipIds, guildId],
      events: [event, ...current.events],
      notifications: [
        notification(
          "GUILD",
          "Guild membership confirmed",
          `Welcome to ${guild.name} Guild. Your next opportunity to learn and connect is waiting.`,
          `/guilds/${guildId}/overview`,
        ),
        ...current.notifications,
      ],
    }));
    return {
      success: true,
      message: `Welcome to ${guild.name} Guild. Your next opportunity to learn and connect is waiting.`,
      updated: guild,
      eventId: event.id,
    };
  },
  leaveGuild(guildId: string): ActionResult {
    const state = prototypeStore.get();
    if (!state.membershipIds.includes(guildId))
      return { success: true, message: "You are not an active member.", duplicate: true };
    const event = createEvent("GUILD_LEFT", "Guilds", guildId, { guildId, outcome: "Success" });
    prototypeStore.update((current) => ({
      ...current,
      membershipIds: current.membershipIds.filter((id) => id !== guildId),
      events: [event, ...current.events],
    }));
    return {
      success: true,
      message: "You left the Guild. Historical progression and contributions were preserved.",
      eventId: event.id,
    };
  },
  updateProfile(
    input: Partial<PrototypeState["profile"]> & { interests?: string[]; skills?: string[] },
  ): ActionResult {
    prototypeStore.update((current) => ({
      ...current,
      interests: input.interests || current.interests,
      skills: input.skills || current.skills,
      profile: { ...current.profile, ...input },
    }));
    return { success: true, message: "Your Engagement Passport preferences were updated." };
  },
  enrollCourse(courseId: string, guildId: string): ActionResult {
    const state = prototypeStore.get();
    const course = courses.find((item) => item.id === courseId);
    if (!course) return { success: false, message: "Course not found.", error: "INVALID_COURSE" };
    if (!state.membershipIds.includes(guildId))
      return {
        success: false,
        message: "Join the Guild before enrolling in this member learning experience.",
        error: "MEMBERSHIP_REQUIRED",
      };
    const existing = state.enrolments.find(
      (item) => item.courseId === courseId && item.employeeId === state.activePersonaId,
    );
    if (existing)
      return {
        success: true,
        message: `You’re already ${existing.status.toLowerCase()} in ${course.title}.`,
        duplicate: true,
        updated: existing,
      };
    syncApi(() => api.enrol(courseId));
    const enrolment = {
      id: `enrolment-${state.activePersonaId}-${courseId}`,
      employeeId: state.activePersonaId,
      courseId,
      guildId,
      status: "Enrolled" as const,
      enrolledAt: new Date().toISOString(),
    };
    const event = createEvent("LEARNING_ENROLLED", "Learning", courseId, {
      guildId,
      outcome: "Enrolled",
      meaningful: false,
    });
    prototypeStore.update((current) => ({
      ...current,
      enrolments: [enrolment, ...current.enrolments],
      events: [event, ...current.events],
      notifications: [
        notification(
          "LEARNING",
          "Course enrolment confirmed",
          `${course.title} is ready to continue.`,
          `/guilds/${guildId}/learning/${courseId}`,
        ),
        ...current.notifications,
      ],
    }));
    return {
      success: true,
      message: `You’re enrolled in ${course.title}.`,
      updated: enrolment,
      eventId: event.id,
    };
  },
  completeLesson(
    courseId: string,
    lessonId: string,
    guildId: string,
    moduleId: string,
    moduleLessonIds: string[],
  ): ActionResult {
    const state = prototypeStore.get();
    if (!state.enrolments.some((item) => item.courseId === courseId))
      return {
        success: false,
        message: "Enrol in this course before completing lessons.",
        error: "ENROLMENT_REQUIRED",
      };
    if (state.completedLessonIds.includes(lessonId))
      return {
        success: true,
        message: "This lesson was already completed. No duplicate XP was awarded.",
        duplicate: true,
      };
    const nextCompleted = [...state.completedLessonIds, lessonId];
    syncApi(() => api.completeLesson(courseId, lessonId));
    const moduleComplete = moduleLessonIds.every((id) => nextCompleted.includes(id));
    let nextState = { ...state, completedLessonIds: nextCompleted };
    let transaction: XpTransaction | undefined;
    if (moduleComplete) {
      const awarded = addXp(nextState, {
        businessKey: `module-complete-${state.activePersonaId}-${moduleId}`,
        guildId,
        sourceActivityId: moduleId,
        eventType: "LEARNING_MODULE_COMPLETED",
        amount: 30,
        reason: "Verified learning module completion",
        eligibilityRule: "All module lessons completed",
        verificationStatus: "Verified",
      });
      nextState = awarded.state;
      transaction = awarded.transaction;
    }
    const event = createEvent(
      moduleComplete ? "LEARNING_MODULE_COMPLETED" : "LESSON_COMPLETED",
      "Learning",
      lessonId,
      { guildId, outcome: "Completed", meaningful: moduleComplete },
    );
    const unlocked =
      moduleComplete && !nextState.unlockedAchievementIds.includes("ach-first-learning")
        ? [...nextState.unlockedAchievementIds, "ach-first-learning"]
        : nextState.unlockedAchievementIds;
    prototypeStore.update(() => ({
      ...nextState,
      unlockedAchievementIds: unlocked,
      events: [event, ...nextState.events],
      notifications: [
        notification(
          "LEARNING",
          moduleComplete ? "Learning milestone completed" : "Lesson completed",
          moduleComplete
            ? `${transaction?.amount || 0} XP was added to this Guild.`
            : "Your course progress has been updated.",
          `/guilds/${guildId}/learning/${courseId}`,
        ),
        ...(moduleComplete && unlocked.includes("ach-first-learning")
          ? [
              notification(
                "ACHIEVEMENT",
                "Achievement unlocked",
                "First Learning Milestone",
                `/guilds/${guildId}/achievements`,
              ),
            ]
          : []),
        ...nextState.notifications,
      ],
    }));
    return {
      success: true,
      message: moduleComplete
        ? `Module complete. +${transaction?.amount || 0} XP awarded.`
        : "Lesson complete. Your progress was updated.",
      eventId: event.id,
      xpTransactionId: transaction?.id,
    };
  },
  submitQuiz(
    quizId: string,
    answers: Record<string, string[]>,
    correctAnswers: Record<string, string[]>,
    passingScore: number,
    guildId: string,
  ): ActionResult<{ score: number; passed: boolean }> {
    const state = prototypeStore.get();
    const questionIds = Object.keys(correctAnswers);
    const correct = questionIds.filter(
      (id) =>
        JSON.stringify([...(answers[id] || [])].sort()) ===
        JSON.stringify([...correctAnswers[id]].sort()),
    ).length;
    const score = Math.round((correct / questionIds.length) * 100);
    const passed = score >= passingScore;
    syncApi(() => api.submitQuiz(quizId, answers));
    const attempt = {
      id: `attempt-${quizId}-${Date.now()}`,
      quizId,
      score,
      passed,
      answers,
      timestamp: new Date().toISOString(),
    };
    let nextState = { ...state, quizAttempts: [attempt, ...state.quizAttempts] };
    let transaction: XpTransaction | undefined;
    if (passed) {
      const awarded = addXp(nextState, {
        businessKey: `quiz-pass-${state.activePersonaId}-${quizId}`,
        guildId,
        sourceActivityId: quizId,
        eventType: "QUIZ_PASSED",
        amount: 25,
        reason: "First successful quiz pass",
        eligibilityRule: `Score at least ${passingScore}%`,
        verificationStatus: "Verified",
      });
      nextState = awarded.state;
      transaction = awarded.transaction;
    }
    const event = createEvent(passed ? "QUIZ_PASSED" : "QUIZ_FAILED", "Learning", quizId, {
      guildId,
      outcome: passed ? "Passed" : "Failed",
      meaningful: passed,
    });
    prototypeStore.update(() => ({
      ...nextState,
      events: [event, ...nextState.events],
      notifications: passed
        ? [
            notification(
              "LEARNING",
              "Quiz passed",
              `${score}% · ${transaction && !state.xpTransactions.some((item) => item.businessKey === transaction?.businessKey) ? "+25 XP" : "XP previously awarded"}`,
              `/guilds/${guildId}/leaderboard`,
            ),
            ...nextState.notifications,
          ]
        : nextState.notifications,
    }));
    return {
      success: true,
      message: passed
        ? `Quiz passed with ${score}%.`
        : `Quiz score: ${score}%. Review the explanations and try again.`,
      updated: { score, passed },
      eventId: event.id,
      xpTransactionId: transaction?.id,
    };
  },
  registerEvent(eventId: string): ActionResult {
    const eventEntity = eventsCatalog.find((item) => item.id === eventId);
    if (!eventEntity)
      return { success: false, message: "Event not found.", error: "INVALID_EVENT" };
    const changed = prototypeStore.registerEvent(eventId, eventEntity.guildId);
    return changed
      ? {
          success: true,
          message: `Registered for ${eventEntity.title}. Attendance has not been recorded.`,
        }
      : { success: true, message: "You’re already registered for this event.", duplicate: true };
  },
  cancelRegistration(eventId: string): ActionResult {
    return prototypeStore.cancelEvent(eventId)
      ? { success: true, message: "Registration cancelled. No attendance outcome was changed." }
      : { success: false, message: "No active registration was found.", error: "NOT_REGISTERED" };
  },
  publishQuestion(
    title: string,
    description: string,
    tags: string[],
    guildId: string,
  ): ActionResult {
    if (!title.trim() || !description.trim())
      return {
        success: false,
        message: "Add a title and description before publishing.",
        error: "VALIDATION_REQUIRED",
      };
    const record = {
      id: `question-local-${Date.now()}`,
      title: title.trim(),
      description: description.trim(),
      tags,
      authorId: prototypeStore.get().activePersonaId,
      timestamp: new Date().toISOString(),
    };
    syncApi(() => api.askQuestion(guildId, title.trim(), description.trim(), tags));
    const event = createEvent("QUESTION_PUBLISHED", "Knowledge Q/A", record.id, {
      guildId,
      outcome: "Published",
      meaningful: true,
    });
    prototypeStore.update((current) => ({
      ...current,
      publishedQuestions: [record, ...current.publishedQuestions],
      events: [event, ...current.events],
    }));
    return {
      success: true,
      message: "Your question was published to the Guild knowledge exchange.",
      updated: record,
      eventId: event.id,
    };
  },
  publishAnswer(questionId: string, text: string, guildId: string): ActionResult {
    if (!text.trim())
      return {
        success: false,
        message: "Write an answer before publishing.",
        error: "VALIDATION_REQUIRED",
      };
    const record = {
      id: `answer-local-${Date.now()}`,
      questionId,
      text: text.trim(),
      authorId: prototypeStore.get().activePersonaId,
      accepted: false,
      timestamp: new Date().toISOString(),
    };
    syncApi(() => api.answerQuestion(questionId, text.trim()));
    const event = createEvent("ANSWER_PUBLISHED", "Knowledge Q/A", record.id, {
      guildId,
      outcome: "Published",
      meaningful: true,
    });
    prototypeStore.update((current) => ({
      ...current,
      publishedAnswers: [record, ...current.publishedAnswers],
      events: [event, ...current.events],
    }));
    return {
      success: true,
      message: "Your answer was published.",
      updated: record,
      eventId: event.id,
    };
  },
  vote(entityId: string): ActionResult {
    const key = `${prototypeStore.get().activePersonaId}:${entityId}`;
    if (prototypeStore.get().votes.includes(key))
      return { success: true, message: "Your vote was already recorded.", duplicate: true };
    syncApi(() => api.vote(entityId));
    prototypeStore.update((current) => ({ ...current, votes: [...current.votes, key] }));
    return { success: true, message: "Vote recorded." };
  },
  joinChallenge(challengeId: string): ActionResult {
    const current = prototypeStore.get().challengeRecords[challengeId];
    if (current)
      return { success: true, message: `Challenge status: ${current.status}.`, duplicate: true };
    syncApi(() => api.joinChallenge(challengeId));
    prototypeStore.update((state) => ({
      ...state,
      challengeRecords: { ...state.challengeRecords, [challengeId]: { status: "Joined" } },
    }));
    return {
      success: true,
      message: "Challenge joined. No XP is awarded until a configured completion is verified.",
    };
  },
  submitChallenge(
    challengeId: string,
    title: string,
    description: string,
    link: string,
  ): ActionResult {
    if (!title.trim() || !description.trim())
      return {
        success: false,
        message: "Submission title and description are required.",
        error: "VALIDATION_REQUIRED",
      };
    syncApi(() => api.submitChallenge(challengeId, title.trim(), description.trim(), link));
    prototypeStore.update((state) => ({
      ...state,
      challengeRecords: {
        ...state.challengeRecords,
        [challengeId]: { status: "Submitted", title, description, link },
      },
      events: [
        createEvent("CHALLENGE_SUBMITTED", "Challenges", challengeId, {
          outcome: "Submitted",
          meaningful: false,
        }),
        ...state.events,
      ],
    }));
    return {
      success: true,
      message: "Challenge entry submitted for synthetic evaluation. No XP has been awarded.",
    };
  },
  requestProject(projectId: string): ActionResult {
    const state = prototypeStore.get();
    const existing = state.projectRequests.find(
      (item) => item.projectId === projectId && item.employeeId === state.activePersonaId,
    );
    if (existing)
      return {
        success: true,
        message: `Project request status: ${existing.status}.`,
        duplicate: true,
      };
    syncApi(() => api.requestProject(projectId));
    const record = {
      id: `project-request-${Date.now()}`,
      projectId,
      employeeId: state.activePersonaId,
      status: "Join Requested",
      timestamp: new Date().toISOString(),
    };
    prototypeStore.update((current) => ({
      ...current,
      projectRequests: [record, ...current.projectRequests],
      events: [
        createEvent("PROJECT_INTEREST_EXPRESSED", "Projects", projectId, {
          outcome: "Join Requested",
          meaningful: false,
        }),
        ...current.events,
      ],
    }));
    return {
      success: true,
      message: "Join request created. Project lead approval is pending.",
      updated: record,
    };
  },
  requestMentorship(mentorId: string, objective: string): ActionResult {
    if (!objective.trim())
      return { success: false, message: "Add a learning objective.", error: "VALIDATION_REQUIRED" };
    const state = prototypeStore.get();
    syncApi(() => api.requestMentorship(mentorId, objective));
    const record = {
      id: `mentorship-${Date.now()}`,
      mentorId,
      employeeId: state.activePersonaId,
      objective,
      status: "Awaiting Response",
      timestamp: new Date().toISOString(),
    };
    prototypeStore.update((current) => ({
      ...current,
      mentorshipRequests: [record, ...current.mentorshipRequests],
      events: [
        createEvent("MENTORSHIP_REQUESTED", "Mentorship", mentorId, {
          outcome: "Awaiting Response",
          meaningful: false,
        }),
        ...current.events,
      ],
    }));
    return {
      success: true,
      message: "Mentorship request sent. Awaiting the mentor’s response.",
      updated: record,
    };
  },
  saveFormDraft(formId: string, responses: Record<string, unknown>): ActionResult {
    syncApi(() => api.saveForm(formId, responses));
    prototypeStore.update((state) => ({
      ...state,
      formDrafts: { ...state.formDrafts, [formId]: responses },
      formStatuses: { ...state.formStatuses, [formId]: "Draft Saved" },
      events: [
        createEvent("FORM_DRAFT_SAVED", "Forms Agent", formId, {
          outcome: "Draft Saved",
          executionMode: "Local",
        }),
        ...state.events,
      ],
    }));
    return { success: true, message: "Form draft saved locally." };
  },
  submitForm(
    formId: string,
    responses: Record<string, unknown>,
    requiredFields: string[],
  ): ActionResult {
    const missing = requiredFields.filter(
      (field) =>
        !responses[field] ||
        (Array.isArray(responses[field]) && !(responses[field] as unknown[]).length),
    );
    if (missing.length)
      return {
        success: false,
        message: `Complete ${missing.length} required field${missing.length > 1 ? "s" : ""} before submitting.`,
        error: "VALIDATION_REQUIRED",
      };
    if (prototypeStore.get().formStatuses[formId] === "Mock Submitted")
      return { success: true, message: "This sample form was already submitted.", duplicate: true };
    syncApi(() => api.submitForm(formId, responses));
    const receipt = {
      id: `receipt-form-${Date.now()}`,
      formId,
      confirmationId: `GS-DEMO-${Date.now().toString().slice(-6)}`,
      timestamp: new Date().toISOString(),
    };
    const event = createEvent("MOCK_FORM_SUBMITTED", "Forms Agent", formId, {
      outcome: "Mock Submitted",
      executionMode: "Mock Adapter",
      provenance: "Mock external transaction",
      meaningful: false,
    });
    prototypeStore.update((state) => ({
      ...state,
      formDrafts: { ...state.formDrafts, [formId]: responses },
      formStatuses: { ...state.formStatuses, [formId]: "Mock Submitted" },
      formReceipts: [receipt, ...state.formReceipts],
      events: [event, ...state.events],
      notifications: [
        notification(
          "FORM",
          "Sample form submitted",
          `Mock confirmation ${receipt.confirmationId}. No live enterprise system was contacted.`,
          "/copilot?agent=forms",
        ),
        ...state.notifications,
      ],
    }));
    return {
      success: true,
      message:
        "Sample form submitted to the GrowSphere mock adapter. No information was sent to Workday.",
      receiptId: receipt.id,
      eventId: event.id,
      updated: receipt,
    };
  },
  requestIntroduction(recipientId: string, topic: string, message: string): ActionResult {
    const state = prototypeStore.get();
    if (!state.profile.matchingConsent)
      return {
        success: false,
        message: "People matching consent is disabled in your preferences.",
        error: "CONSENT_DISABLED",
      };
    if (recipientId === state.activePersonaId)
      return { success: false, message: "Choose another employee.", error: "SELF_MATCH" };
    const existing = state.introductions.find(
      (item) =>
        item.requesterId === state.activePersonaId &&
        item.recipientId === recipientId &&
        item.topic === topic,
    );
    if (existing)
      return {
        success: true,
        message: `Introduction status: ${existing.status}.`,
        duplicate: true,
        updated: existing,
      };
    syncApi(() => api.requestIntroduction(recipientId, topic, message));
    const record = {
      id: `introduction-${Date.now()}`,
      requesterId: state.activePersonaId,
      recipientId,
      topic,
      message,
      status: "Recipient Consent Pending",
      timestamp: new Date().toISOString(),
    };
    const event = createEvent("INTRODUCTION_REQUESTED", "Connection Agent", record.id, {
      outcome: record.status,
      executionMode: "Mock Adapter",
      provenance: "Mock external transaction",
      meaningful: false,
    });
    prototypeStore.update((current) => ({
      ...current,
      introductions: [record, ...current.introductions],
      events: [event, ...current.events],
      notifications: [
        notification(
          "CONNECTION",
          "Introduction request created",
          "Recipient consent is pending.",
          "/copilot?agent=connection",
        ),
        ...current.notifications,
      ],
    }));
    return {
      success: true,
      message: "Introduction requested. Recipient consent is pending.",
      updated: record,
      eventId: event.id,
    };
  },
  respondToIntroduction(id: string, accept: boolean): ActionResult {
    const state = prototypeStore.get();
    const record = state.introductions.find((item) => item.id === id);
    if (!record)
      return { success: false, message: "Introduction request not found.", error: "NOT_FOUND" };
    syncApi(() => api.respondToIntroduction(id, accept));
    const status = accept ? "Introduction Accepted" : "Declined";
    const event = createEvent(
      accept ? "INTRODUCTION_ACCEPTED" : "INTRODUCTION_DECLINED",
      "Connection Agent",
      id,
      {
        outcome: status,
        executionMode: "Mock Adapter",
        provenance: "Mock external transaction",
        meaningful: false,
      },
    );
    prototypeStore.update((current) => ({
      ...current,
      introductions: current.introductions.map((item) =>
        item.id === id ? { ...item, status } : item,
      ),
      events: [event, ...current.events],
    }));
    return {
      success: true,
      message: accept
        ? "Introduction accepted. This is not yet a completed meeting."
        : "Introduction declined.",
      eventId: event.id,
    };
  },
  submitRecognition(input: {
    recipientId: string;
    message: string;
    category: string;
    guildId?: string;
    visibility: string;
  }): ActionResult {
    const state = prototypeStore.get();
    if (!input.recipientId || input.recipientId === state.activePersonaId)
      return {
        success: false,
        message: "Choose a valid recipient other than yourself.",
        error: "INVALID_RECIPIENT",
      };
    if (!input.message.trim())
      return {
        success: false,
        message: "Add an appreciation message.",
        error: "VALIDATION_REQUIRED",
      };
    if (state.appreciationAllowance <= 0)
      return {
        success: false,
        message: "No appreciation allowance remains in this demo period.",
        error: "ALLOWANCE_EXHAUSTED",
      };
    const businessKey = `${state.activePersonaId}:${input.recipientId}:${input.message.trim()}`;
    if (
      state.recognitions.some(
        (item) => `${item.senderId}:${item.recipientId}:${item.message}` === businessKey,
      )
    )
      return { success: true, message: "This appreciation was already recorded.", duplicate: true };
    syncApi(() => api.recognise(input, businessKey));
    const record = {
      id: `recognition-${Date.now()}`,
      senderId: state.activePersonaId,
      recipientId: input.recipientId,
      message: input.message.trim(),
      category: input.category,
      guildId: input.guildId,
      visibility: input.visibility,
      timestamp: new Date().toISOString(),
    };
    const event = createEvent("RECOGNITION_GIVEN", "Recognition Agent", record.id, {
      guildId: input.guildId,
      outcome: "Recorded",
      meaningful: true,
    });
    prototypeStore.update((current) => ({
      ...current,
      recognitions: [record, ...current.recognitions],
      appreciationAllowance: current.appreciationAllowance - 1,
      events: [event, ...current.events],
      notifications: [
        notification(
          "RECOGNITION",
          "Appreciation recorded",
          "Recognition history and live metrics were updated.",
          input.guildId ? `/guilds/${input.guildId}/rewards` : "/profile",
        ),
        ...current.notifications,
      ],
    }));
    return {
      success: true,
      message: "Appreciation recorded locally.",
      updated: record,
      eventId: event.id,
    };
  },
  createAgentAction(input: {
    type: string;
    targetEntityId: string;
    source: string;
    guildId?: string;
    parameters?: Record<string, unknown>;
    approvalRequired?: boolean;
    executionMode?: ExecutionMode;
  }): AgentAction {
    const state = prototypeStore.get();
    const action: AgentAction = {
      id: `agent-action-${Date.now()}-${input.type}`,
      type: input.type,
      employeeId: state.activePersonaId,
      source: input.source,
      targetEntityId: input.targetEntityId,
      guildId: input.guildId,
      parameters: input.parameters || {},
      approvalRequired: input.approvalRequired ?? true,
      executionMode: input.executionMode || "Local",
      status: input.approvalRequired === false ? "Approved" : "Awaiting Approval",
      createdAt: new Date().toISOString(),
    };
    prototypeStore.update((current) => ({
      ...current,
      agentActions: [action, ...current.agentActions],
      events: [
        createEvent("AGENT_ACTION_PROPOSED", "AI Copilot", action.id, {
          outcome: action.status,
          executionMode: action.executionMode,
          sourceActionId: action.id,
        }),
        ...current.events,
      ],
    }));
    return action;
  },
  updateAgentAction(id: string, status: AgentAction["status"], message?: string) {
    prototypeStore.update((state) => ({
      ...state,
      agentActions: state.agentActions.map((item) =>
        item.id === id
          ? {
              ...item,
              status,
              message,
              completedAt: [
                "Completed",
                "Failed",
                "Declined",
                "Cancelled",
                "Dependency Skipped",
              ].includes(status)
                ? new Date().toISOString()
                : item.completedAt,
            }
          : item,
      ),
      events: [
        createEvent(`AGENT_ACTION_${status.toUpperCase().replace(" ", "_")}`, "AI Copilot", id, {
          outcome: status,
          executionMode:
            state.agentActions.find((item) => item.id === id)?.executionMode || "Local",
          sourceActionId: id,
          meaningful: status === "Completed",
        }),
        ...state.events,
      ],
    }));
  },
};

export function getGuildXp(
  state: PrototypeState,
  guildId: string,
  employeeId = state.activePersonaId,
) {
  return state.xpTransactions
    .filter(
      (item) =>
        item.guildId === guildId &&
        item.employeeId === employeeId &&
        item.verificationStatus === "Verified",
    )
    .reduce((sum, item) => sum + item.amount, 0);
}

export function getProgression(xp: number) {
  const levels = [
    { name: "Explorer", min: 0, max: 99, next: 100 },
    { name: "Learner", min: 100, max: 499, next: 500 },
    { name: "Contributor", min: 500, max: 1499, next: 1500 },
    { name: "Specialist", min: 1500, max: 2999, next: 3000 },
    { name: "Champion", min: 3000, max: 4999, next: 5000 },
    { name: "Guild Master", min: 5000, max: Infinity, next: null },
  ];
  const level = levels.find((item) => xp >= item.min && xp <= item.max) || levels[0];
  const progress = level.next ? ((xp - level.min) / (level.next - level.min)) * 100 : 100;
  return { ...level, progress, remaining: level.next ? level.next - xp : 0 };
}

export function getCourseProgress(state: PrototypeState, totalLessons = 10) {
  return Math.min(100, Math.round((state.completedLessonIds.length / totalLessons) * 100));
}

export function getLiveMetrics(state: PrototypeState) {
  const live = state.events.filter((event) => !event.synthetic);
  const meaningful = live.filter((event) => event.meaningful);
  const completedAgent = state.agentActions.filter((item) => item.status === "Completed");
  const attemptedAgent = state.agentActions.filter(
    (item) => !["Recommended", "Proposed", "Awaiting Approval"].includes(item.status),
  );
  return {
    meaningfulEmployees: new Set(meaningful.map((event) => event.employeeId)).size,
    learningCompletions: meaningful.filter((event) =>
      ["LEARNING_MODULE_COMPLETED", "COURSE_COMPLETED"].includes(event.type),
    ).length,
    aiTasksCompleted: completedAgent.length,
    aiTaskCompletionRate: attemptedAgent.length
      ? Math.round((completedAgent.length / attemptedAgent.length) * 100)
      : null,
    employeesRecognised: new Set(
      state.recognitions
        .filter((item) => !item.id.startsWith("recognition-seed"))
        .map((item) => item.recipientId),
    ).size,
    acceptedIntroductions: state.introductions.filter(
      (item) => item.status === "Introduction Accepted",
    ).length,
  };
}
