import type { Db, Row } from './engine'
import { topics as uiTopics } from '../../growsphere/level2Data'
import { curriculum, guildChallenges, guildProjects, guildQuestions, guildResources, mentors, polls } from '../../growsphere/level3Data'

/**
 * Seed rows for the tables beyond slice 1 (learning, feed, Q&A, challenges, projects,
 * mentorship, Copilot, forms, recognition, achievements, rewards, games).
 * All of it is synthetic sample data in the shape of the PostgreSQL tables.
 */
type Ctx = { db: Db; put: (table: string, row: Row) => Row; ago: (days: number) => string; ahead: (days: number, hour?: number, minute?: number) => string; now: Date }

const AI = 'guild-ai-generative-ai'
const ALEX = 'emp-alex-morgan'
const PRIYA = 'emp-priya-sharma'
const DANIEL = 'emp-daniel-williams'
const AISHA = 'emp-aisha-khan'
const EMILY = 'emp-emily-chen'
const NEHA = 'emp-neha-patel'
const ROHAN = 'emp-rohan-mehta'
const LUCAS = 'emp-lucas-martin'
const SAMIR = 'emp-samir-gupta'
const PEOPLE = [ALEX, PRIYA, DANIEL, AISHA, ROHAN, EMILY, NEHA, LUCAS, SAMIR]

export function seedMore({ db, put, ago, ahead, now }: Ctx): void {
  const profile = (id: string, patch: Row) => db.update('employee_profiles', db.get('employee_profiles', id)!, patch)
  for (const id of [ALEX, PRIYA, DANIEL, EMILY]) profile(id, { matching_consent: true })
  for (const id of [PRIYA, DANIEL]) profile(id, { mentor_discovery: true })

  // ------------------------------------------------------------ learning
  // id, title, format, creator, difficulty, description, minutes, xp, art, guild
  const courseRows: [string, string, string, string, string, string, number, number, string, string][] = [
    ['course-agentic-ai', 'Agentic AI Engineering — Cohort 01', 'Live cohort', PRIYA, 'Intermediate', 'Build practical foundations for tool-using, goal-oriented AI systems.', 480, 300, 'violet', AI],
    ['course-prompt-foundations', 'Prompt & Context Engineering', 'Self-paced', DANIEL, 'Foundation', 'Design clearer instructions and resilient context strategies.', 180, 180, 'blue', AI],
    ['course-rag-quality', 'Evaluating RAG Quality', 'Workshop', EMILY, 'Intermediate', 'Measure retrieval and answer quality with practical evaluation methods.', 120, 120, 'green', AI],
    ['course-responsible-ai', 'Responsible AI in Practice', 'Internal course', AISHA, 'Foundation', 'Apply human-centred safeguards throughout AI product delivery.', 150, 150, 'orange', AI],
    ['course-photo-basics', 'Photography Basics', 'Self-paced', AISHA, 'Foundation', 'Light, composition and your first edits.', 90, 80, 'pink', 'guild-photography'],
  ]
  const lessonIds: Record<string, string[]> = {}
  courseRows.forEach(([id, title, format, creator, difficulty, description, minutes, xp, art, guild]) => {
    put('courses', { id, guild_id: guild, title, description, creator_id: creator, format, difficulty, duration_minutes: minutes, external_url: null, completion_xp: xp, art, status: 'PUBLISHED', created_at: ago(120) })
    lessonIds[id] = []
    if (id === 'course-agentic-ai') {
      // The same modules and lesson ids the pages use (see level3Data curriculum).
      curriculum.forEach((m, mi) => {
        put('course_modules', { id: m.id, course_id: id, title: m.title, position: mi + 1, completion_xp: 30 })
        m.lessons.forEach((lessonTitle, li) => {
          const lessonId = mi === 2 && li === 0 ? 'why-agents-use-tools' : `lesson-${mi}-${li}`
          lessonIds[id].push(lessonId)
          put('lessons', { id: lessonId, module_id: m.id, course_id: id, title: lessonTitle, position: li + 1, content: 'Sample lesson content.', resource_url: null, duration_minutes: 20, required: true })
        })
      })
      return
    }
    const modules = id === 'course-prompt-foundations' ? 2 : 1
    for (let m = 1; m <= modules; m++) {
      const moduleId = `${id}-m${m}`
      put('course_modules', { id: moduleId, course_id: id, title: `Module ${m}`, position: m, completion_xp: 30 })
      for (let l = 1; l <= 2; l++) {
        const lessonId = `${moduleId}-l${l}`
        lessonIds[id].push(lessonId)
        put('lessons', { id: lessonId, module_id: moduleId, course_id: id, title: `Lesson ${m}.${l}`, position: l, content: 'Sample lesson content.', resource_url: null, duration_minutes: 20, required: true })
      }
    }
  })
  put('cohorts', { id: 'cohort-agentic-01', course_id: 'course-agentic-ai', name: 'Cohort 01', facilitator_id: PRIYA, starts_at: ago(14), ends_at: ahead(30), capacity: 50 })
  const enrol = (id: string, who: string, course: string, status: string, cohort: string | null, done: number) => {
    const guild = courseRows.find((c) => c[0] === course)![9]
    put('course_enrolments', { id, employee_id: who, course_id: course, guild_id: guild, cohort_id: cohort, status, enrolled_at: ago(40), completed_at: status === 'COMPLETED' ? ago(30) : null })
    lessonIds[course].slice(0, done).forEach((lesson, i) => put('lesson_completions', { enrolment_id: id, lesson_id: lesson, course_id: course, completed_at: ago(35 - i) }))
  }
  enrol('enrolment-agentic-ai', ALEX, 'course-agentic-ai', 'ENROLLED', 'cohort-agentic-01', 4)
  enrol('enrol-emily-prompt', EMILY, 'course-prompt-foundations', 'ENROLLED', null, 1)
  // Quiz used by the lesson page: "What differentiates an AI agent from a conventional chatbot?"
  put('quizzes', { id: 'course-agentic-ai-tools-check', course_id: 'course-agentic-ai', lesson_id: 'why-agents-use-tools', title: 'Tools check', passing_score: 100, pass_xp: 25, required: false })
  put('quiz_questions', { id: 'differentiator', quiz_id: 'course-agentic-ai-tools-check', question: 'What differentiates an AI agent from a conventional chatbot?', question_type: 'SINGLE_SELECT', explanation: 'Agents can use approved tools to take goal-oriented actions.', position: 1 })
  ;['It always generates longer responses.', 'It can use tools to execute goal-oriented actions.', 'It never requires human input.', 'It cannot access external information.'].forEach((label, i) =>
    put('quiz_options', { id: `differentiator-o${i}`, question_id: 'differentiator', label, is_correct: i === 1 }),
  )
  put('quizzes', { id: 'quiz-prompt-basics', course_id: 'course-prompt-foundations', lesson_id: null, title: 'Prompt basics check', passing_score: 70, pass_xp: 25, required: false })
  const quizQuestions: [string, string, string, string[], number[]][] = [
    ['quiz-q1', 'SINGLE_SELECT', 'What makes a prompt clearer?', ['Stating the goal and audience', 'Making it longer', 'Using capital letters'], [0]],
    ['quiz-q2', 'MULTI_SELECT', 'Which belong in context for a model?', ['Relevant source text', 'Unrelated history', 'Output format rules'], [0, 2]],
    ['quiz-q3', 'SINGLE_SELECT', 'Why add examples?', ['They show the expected format', 'They slow the model down'], [0]],
  ]
  quizQuestions.forEach(([id, type, question, options, correct], i) => {
    put('quiz_questions', { id, quiz_id: 'quiz-prompt-basics', question, question_type: type, explanation: 'Good prompts state the goal, give context and show the format.', position: i + 1 })
    options.forEach((label, o) => put('quiz_options', { id: `${id}-o${o}`, question_id: id, label, is_correct: correct.includes(o) }))
  })
  put('learning_paths', { id: 'path-agentic', guild_id: AI, title: 'Agentic AI path', description: 'From prompts to agents, in order.' })
  ;['course-prompt-foundations', 'course-agentic-ai', 'course-rag-quality'].forEach((c, i) => put('learning_path_courses', { path_id: 'path-agentic', course_id: c, guild_id: AI, position: i + 1 }))
  put('community_announcements', { id: 'announce-1', community_id: 'community-01', author_id: SAMIR, title: 'Quarterly town hall', body: 'Join us on the last Friday of the month.', created_at: ago(3) })
  put('community_announcements', { id: 'announce-2', community_id: 'community-01', author_id: SAMIR, title: 'New learning budget', body: 'Every employee can claim one external course this quarter.', created_at: ago(9) })

  // ------------------------------------------------------------ feed and Q&A
  put('guild_posts', { id: 'post-1', guild_id: AI, author_id: PRIYA, post_type: 'ANNOUNCEMENT', body: 'Tech Talk on multi-agent systems this Friday. Bring questions.', related_entity_type: 'activity', related_entity_id: 'event-multi-agent-talk', created_at: ago(2) })
  put('guild_posts', { id: 'post-2', guild_id: AI, author_id: DANIEL, post_type: 'DISCUSSION', body: 'What is your go-to way to evaluate prompt changes?', related_entity_type: null, related_entity_id: null, created_at: ago(4) })
  put('guild_posts', { id: 'post-3', guild_id: 'guild-photography', author_id: AISHA, post_type: 'DISCUSSION', body: 'Golden hour walk next weekend?', related_entity_type: null, related_entity_id: null, created_at: ago(5) })
  put('post_reactions', { post_id: 'post-1', employee_id: ALEX, reaction: 'LIKE', created_at: ago(2) })
  put('post_reactions', { post_id: 'post-1', employee_id: EMILY, reaction: 'CELEBRATE', created_at: ago(2) })
  put('post_comments', { id: 'comment-1', post_id: 'post-2', author_id: EMILY, body: 'A small golden set and a scoring script work well for us.', created_at: ago(3) })
  const authorOf: Record<string, string> = { 'Priya Sharma': PRIYA, 'Daniel Williams': DANIEL, 'Aisha Khan': AISHA, 'Rohan Mehta': ROHAN, 'Emily Chen': EMILY, 'Neha Patel': NEHA, 'Lucas Martin': LUCAS }
  const hoursAgo = (age: string) => ago((age.endsWith('h') ? Number.parseInt(age, 10) / 24 : Number.parseInt(age, 10)) || 1)
  guildQuestions.forEach((q) => put('questions', { id: q.id, guild_id: AI, author_id: authorOf[q.author], title: q.title, description: q.excerpt, tags: q.tags, created_at: hoursAgo(q.age) }))
  put('answers', { id: 'answer-1', question_id: 'question-rag-quality', author_id: DANIEL, body: 'Start with a small golden set, score retrieval and answers separately, then track both over time.', accepted_at: ago(1), created_at: ago(1) })
  put('answers', { id: 'answer-2', question_id: 'question-rag-quality', author_id: LUCAS, body: 'Add human spot checks for groundedness.', accepted_at: null, created_at: ago(1) })
  put('question_votes', { question_id: 'question-rag-quality', employee_id: PRIYA, vote: 1 })
  put('answer_votes', { answer_id: 'answer-1', employee_id: ALEX, vote: 1 })

  // ------------------------------------------------------------ challenges and projects
  const deadlines: Record<string, string | null> = { 'challenge-december-ai': ahead(8), 'challenge-rag-eval': ahead(27), 'challenge-ai-quiz': null }
  guildChallenges.forEach((c) =>
    put('challenges', { id: c.id, guild_id: AI, title: c.title, description: c.subtitle, challenge_type: c.type, difficulty: c.difficulty, format: c.format === 'Team' ? 'TEAM' : 'INDIVIDUAL', starts_at: ago(5), deadline_at: deadlines[c.id], xp_award: c.xp, reward_points: c.rp, evaluation_mode: 'MANUAL', rules: c.format === 'Team' ? { team_size: 4 } : {}, status: 'OPEN', created_by: PRIYA }),
  )
  put('challenge_collaborating_guilds', { challenge_id: 'challenge-rag-eval', guild_id: 'guild-gaming' })
  put('challenge_entries', { id: 'entry-emily-quiz', challenge_id: 'challenge-ai-quiz', owner_id: EMILY, title: 'Quiz entry', description: 'All answers explained.', submission_url: 'https://example.com/emily', status: 'SUBMITTED', joined_at: ago(2), submitted_at: ago(1) })
  const stageOf: Record<string, string> = { 'In Progress': 'IN_PROGRESS', 'Team Formation': 'TEAM_FORMATION', 'Demo Ready': 'DEMO_READY', Idea: 'IDEA' }
  guildProjects.forEach((x) => {
    put('projects', { id: x.id, guild_id: AI, creator_id: authorOf[x.creator], title: x.title, description: x.description, problem_statement: null, expected_outcome: null, required_skills: x.skills, stage: stageOf[x.stage], openings: x.openings, repository_url: null, created_at: ago(20) })
    put('project_members', { project_id: x.id, employee_id: authorOf[x.creator], role: 'LEAD', status: 'ACTIVE', requested_at: ago(20) })
  })
  put('project_collaborating_guilds', { project_id: 'project-knowledge-assistant', guild_id: 'guild-gaming' })
  put('project_members', { project_id: 'project-knowledge-assistant', employee_id: LUCAS, role: 'CONTRIBUTOR', status: 'ACTIVE', requested_at: ago(10) })
  put('project_milestones', { id: 'milestone-1', project_id: 'project-knowledge-assistant', title: 'Draft scoring rubric', due_at: ahead(7), completed_at: null, verified_by: null })
  put('project_milestones', { id: 'milestone-2', project_id: 'project-knowledge-assistant', title: 'Kick-off', due_at: ago(10), completed_at: ago(11), verified_by: PRIYA })
  put('project_updates', { id: 'pupdate-1', project_id: 'project-knowledge-assistant', author_id: PRIYA, body: 'Rubric draft is in review.', created_at: ago(1) })

  // ------------------------------------------------------------ mentorship, resources, polls, opportunities
  profile(AISHA, { mentor_discovery: true })
  mentors.forEach((m) => put('mentors', { id: m.id, guild_id: AI, employee_id: authorOf[m.name], expertise: m.expertise, availability: m.availability, mode: m.mode.toUpperCase(), introduction: m.intro, active: true }))
  guildResources.forEach((r, i) => put('resources', { id: r.id, guild_id: AI, contributor_id: authorOf[r.contributor] ?? null, title: r.title, resource_type: r.type, description: r.description, url: null, tags: r.tags, created_at: ago(5 + i * 3) }))
  polls.forEach((poll, i) => {
    put('polls', { id: poll.id, guild_id: AI, author_id: authorOf[poll.author] ?? PRIYA, question: poll.question, anonymous: poll.anonymous, closes_at: ahead(3 + i * 4), created_at: ago(2) })
    poll.options.forEach(([label], o) => put('poll_options', { id: `${poll.id}-o${o}`, poll_id: poll.id, label }))
  })
  put('opportunities', { id: 'opp-1', guild_id: AI, title: 'Speak at the next Tech Talk', opportunity_type: 'SPEAKING', required_skills: ['presenting'], commitment: '1 hour', related_entity_type: null, related_entity_id: null, status: 'OPEN' })
  put('opportunities', { id: 'opp-2', guild_id: AI, title: 'Review course content', opportunity_type: 'VOLUNTEER', required_skills: ['teaching'], commitment: '2 hours', related_entity_type: 'course', related_entity_id: 'course-rag-quality', status: 'OPEN' })
  put('opportunity_interests', { opportunity_id: 'opp-2', employee_id: ALEX, status: 'INTERESTED', created_at: ago(1) })

  // ------------------------------------------------------------ Copilot
  const agents: [string, string, string, string][] = [
    ['auto', 'Auto', 'Picks the right agent for your request', 'sparkles'],
    ['buddy', 'Buddy Agent', 'Your day-to-day guide', 'smile'],
    ['guild', 'Guild Agent', 'Finds and joins guilds', 'users'],
    ['support', 'Conversational Support Agent', 'Answers questions from the knowledge base', 'message-circle'],
    ['forms', 'Forms Agent', 'Fills in forms with you', 'file-text'],
    ['connection', 'Connection Agent', 'Introduces you to colleagues', 'link'],
    ['activity', 'Activity Agent', 'Finds events and registers you', 'calendar'],
    ['recognition', 'Recognition Agent', 'Helps you thank colleagues', 'heart'],
  ]
  agents.forEach(([id, name, purpose, icon]) => put('agents', { id, name, purpose, icon, tone: 'friendly', suggested_prompts: [`Ask ${name} for help`], enabled: true }))
  put('conversations', { id: 'conv-1', employee_id: ALEX, agent_id: 'activity', title: 'Find a workshop', context: {}, created_at: ago(2), updated_at: ago(2), deleted_at: null })
  put('conversation_messages', { id: 'msg-1', conversation_id: 'conv-1', agent_id: null, role: 'USER', body: 'Any AI events this week?', structured_content: {}, created_at: ago(2) })
  put('conversation_messages', { id: 'msg-2', conversation_id: 'conv-1', agent_id: 'activity', role: 'ASSISTANT', body: 'There is a Tech Talk on multi-agent systems on Friday.', structured_content: { cards: [{ type: 'activity', id: 'event-multi-agent-talk' }] }, created_at: ago(2) })
  put('agent_plans', { id: 'plan-1', conversation_id: 'conv-1', employee_id: ALEX, goal: 'Attend an AI event this week', created_at: ago(2) })
  put('agent_actions', { id: 'action-1', employee_id: ALEX, agent_id: 'activity', conversation_id: 'conv-1', plan_id: 'plan-1', guild_id: AI, action_type: 'REGISTER_ACTIVITY', source: 'copilot', target_entity_type: 'activity', target_entity_id: 'event-multi-agent-talk', parameters: { activity_id: 'event-multi-agent-talk' }, approval_required: true, execution_mode: 'LOCAL', status: 'COMPLETED', idempotency_key: 'seed-action-1', result: { registered: true }, message: 'Registered', created_at: ago(2), completed_at: ago(2) })
  put('agent_actions', { id: 'action-2', employee_id: ALEX, agent_id: 'connection', conversation_id: null, plan_id: 'plan-1', guild_id: null, action_type: 'REQUEST_INTRODUCTION', source: 'copilot', target_entity_type: 'employee', target_entity_id: PRIYA, parameters: { topic: 'Agent design' }, approval_required: true, execution_mode: 'MOCK_ADAPTER', status: 'AWAITING_APPROVAL', idempotency_key: 'seed-action-2', result: null, message: 'Waiting for your approval', created_at: ago(1), completed_at: null })
  put('agent_action_dependencies', { action_id: 'action-2', depends_on_id: 'action-1' })
  put('agent_action_approvals', { id: 'approval-1', action_id: 'action-1', employee_id: ALEX, decision: 'APPROVED', reviewed_parameters: { activity_id: 'event-multi-agent-talk' }, decided_at: ago(2) })
  const transitions: [string, string | null, string][] = [['action-1', null, 'AWAITING_APPROVAL'], ['action-1', 'AWAITING_APPROVAL', 'APPROVED'], ['action-1', 'APPROVED', 'EXECUTING'], ['action-1', 'EXECUTING', 'COMPLETED'], ['action-2', null, 'AWAITING_APPROVAL']]
  transitions.forEach(([action, from, to], i) => put('agent_action_transitions', { id: i + 1, action_id: action, from_status: from, to_status: to, detail: null, created_at: ago(2) }))
  const docs: [string, string, string, string[]][] = [
    ['kb-guilds', 'Guilds handbook', 'Guilds', ['A guild is a community of practice. Anyone can join one or more guilds.', 'Captains and co-captains run each guild. Drivers help organise activities.']],
    ['kb-xp', 'XP and levels', 'Recognition', ['XP is earned inside a guild: completing modules, passing quizzes and attending verified events.', 'Levels run from Explorer to Guild Master and are calculated from verified XP.']],
    ['kb-learning-budget', 'Learning budget policy', 'Policy', ['Each employee may claim one external course per quarter with manager approval.']],
  ]
  docs.forEach(([id, title, category, sections]) => {
    put('knowledge_documents', { id, title, category, is_synthetic: true, source_url: null })
    sections.forEach((content, i) => put('knowledge_sections', { id: `${id}-s${i + 1}`, document_id: id, heading: `Section ${i + 1}`, content, position: i + 1 }))
  })

  // ------------------------------------------------------------ forms
  const questionFields = ['question-1', 'question-2', 'question-3'].map((key) => ({ key, type: 'multi-select' }))
  const formRows: [string, string, number, number][] = [
    ['annual-engagement-survey', 'Annual Employee Interests & Engagement Survey', 5, 20],
    ['learning-preferences', 'Learning Preferences Questionnaire', 3, 40],
    ['community-participation', 'Community Participation Preferences', 4, 30],
    ['skills-update-demo', 'Employee Skills Update — Demo', 6, 25],
  ]
  formRows.forEach(([id, title, minutes, due]) => {
    put('forms', { id, title, description: `${minutes} min`, version: 1, due_at: ahead(due), schema_json: { fields: questionFields }, is_mock: true })
    put('form_assignments', { id: `assign-${id}`, form_id: id, employee_id: ALEX, status: id === 'skills-update-demo' ? 'DRAFT_SAVED' : 'PENDING', assigned_at: ago(3) })
  })
  put('form_responses', { assignment_id: 'assign-skills-update-demo', responses: { 'question-1': ['Generative AI'] }, updated_at: ago(1) })

  // ------------------------------------------------------------ recognition and connections
  const start = `${now.getUTCFullYear()}-${String(now.getUTCMonth() + 1).padStart(2, '0')}-01`
  const next = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() + 1, 1)).toISOString().slice(0, 10)
  PEOPLE.forEach((id) => put('appreciation_allowances', { employee_id: id, period_start: start, period_end: next, allowance: id === ALEX ? 3 : 5 }))
  put('recognitions', { id: 'recognition-seed-priya', sender_id: PRIYA, recipient_id: ALEX, guild_id: AI, category: 'Knowledge Sharing', message: 'Alex made our first agent prototype feel achievable and brought everyone into the learning.', visibility: 'Visible in Guild', allowance_period_start: start, idempotency_key: 'seed-recognition-priya', is_seeded: true, created_at: ago(5) })
  const formatOf = (size: string) => (size === 'One-to-one' ? 'ONE_TO_ONE' : size === 'Small group' ? 'SMALL_GROUP' : 'EITHER')
  uiTopics.forEach((t) =>
    put('topics', { id: t.id, title: t.title, description: t.description, category: t.category, source: 'SEEDED', created_by: null, duration_minutes: Number.parseInt(t.duration, 10) || null, mode: t.mode.toUpperCase(), match_format: formatOf(t.size), icon: t.icon, is_preview: true, created_at: ago(30) }),
  )
  put('topic_interests', { topic_id: 'topic-ai-work', employee_id: ALEX, status: 'INTERESTED', updated_at: ago(2) })
  put('introductions', { id: 'intro-1', requester_id: PRIYA, topic_id: 'topic-culture', topic: 'Career conversations', message: 'Would love to hear about your path.', status: 'CONSENT_PENDING', execution_mode: 'MOCK_ADAPTER', created_at: ago(1), completed_at: null })
  put('introduction_participants', { introduction_id: 'intro-1', employee_id: ALEX, consent_status: 'PENDING', responded_at: null })
  put('introductions', { id: 'intro-2', requester_id: ALEX, topic_id: null, topic: 'RAG evaluation', message: null, status: 'ACCEPTED', execution_mode: 'MOCK_ADAPTER', created_at: ago(10), completed_at: null })
  put('introduction_participants', { introduction_id: 'intro-2', employee_id: DANIEL, consent_status: 'ACCEPTED', responded_at: ago(9) })

  // ------------------------------------------------------------ achievements and missions
  const defs: [string, string, string, string, string][] = [
    ['ach-curious', AI, 'Curious Explorer', 'Learning', 'Complete your first module'],
    ['ach-contributor', AI, 'Helpful Contributor', 'Community', 'Have an answer accepted'],
    ['ach-finisher', AI, 'Course Finisher', 'Learning', 'Complete a course'],
    ['ach-shutterbug', 'guild-photography', 'Shutterbug', 'Participation', 'Attend a photo walk'],
  ]
  defs.forEach(([id, guild, name, category, description]) => put('achievement_definitions', { id, guild_id: guild, name, category, description, rule_json: { description }, icon: 'award', tone: 'violet' }))
  put('employee_achievements', { employee_id: ALEX, achievement_id: 'ach-curious', guild_id: AI, unlocked_at: ago(35), source_event_id: null })
  put('employee_achievements', { employee_id: ALEX, achievement_id: 'ach-finisher', guild_id: AI, unlocked_at: ago(30), source_event_id: 'evt-seed-learning-01' })
  put('missions', { id: 'mission-1', guild_id: AI, title: 'Complete a lesson this week', rule_json: { event_type: 'LEARNING_MODULE_COMPLETED', count: 1 }, starts_at: ago(2), ends_at: ahead(5) })
  put('missions', { id: 'mission-2', guild_id: AI, title: 'Answer a question', rule_json: { event_type: 'ANSWER_PUBLISHED', count: 1 }, starts_at: ago(2), ends_at: ahead(12) })
  put('employee_missions', { employee_id: ALEX, mission_id: 'mission-1', status: 'IN_PROGRESS', completed_at: null })

  // ------------------------------------------------------------ rewards (preview)
  ;[AI, 'guild-photography', 'guild-badminton'].forEach((g) => put('reward_wallets', { employee_id: ALEX, guild_id: g, created_at: ago(100) }))
  put('reward_point_transactions', { id: 'rpt-1', employee_id: ALEX, guild_id: AI, amount: 300, reason: 'Seeded balance', business_key: 'seed-ai', is_seeded: true, created_at: ago(60) })
  put('reward_point_transactions', { id: 'rpt-2', employee_id: ALEX, guild_id: AI, amount: -50, reason: 'Seeded adjustment', business_key: 'seed-ai-adjust', is_seeded: true, created_at: ago(40) })
  put('reward_point_transactions', { id: 'rpt-3', employee_id: ALEX, guild_id: 'guild-photography', amount: 120, reason: 'Seeded balance', business_key: 'seed-photo', is_seeded: true, created_at: ago(60) })
  const rewards: [string, string, string, number][] = [['reward-1', 'Coffee voucher', 'Food', 100], ['reward-2', 'Book of your choice', 'Learning', 250], ['reward-3', 'Extra day off', 'Time', 1500]]
  rewards.forEach(([id, title, category, cost]) => put('reward_catalogue', { id, title, category, description: null, point_cost: cost, is_preview: true }))
  ;[AI, 'guild-photography', 'guild-badminton'].forEach((g) => put('guild_reward_budgets', { guild_id: g, period_start: start, period_end: next, allocated_amount: 25000, currency: 'INR' }))

  // ------------------------------------------------------------ games (preview)
  const games: [string, string, string, number, number, number][] = [
    ['game-trivia', 'Team trivia', 'Quiz', 2, 12, 30],
    ['game-chess', 'Chess ladder', 'Strategy', 2, 2, 45],
    ['game-skribbl', 'Draw and guess', 'Party', 3, 10, 25],
  ]
  games.forEach(([id, title, category, min, max, minutes]) => put('games', { id, title, category, description: null, min_players: min, max_players: max, duration_minutes: minutes, icon: 'gamepad', tone: 'blue', is_preview: true }))
  put('game_rooms', { id: 'room-1', game_id: 'game-trivia', guild_id: 'guild-gaming', community_id: null, host_id: LUCAS, title: 'Friday trivia', starts_at: ahead(4, 15), capacity: 12, visibility: 'GUILD', status: 'PREVIEW' })
  put('game_rooms', { id: 'room-2', game_id: 'game-chess', guild_id: null, community_id: 'community-01', host_id: SAMIR, title: 'Lunchtime chess', starts_at: ahead(2, 13), capacity: 2, visibility: 'COMMUNITY', status: 'PREVIEW' })
  put('game_room_members', { room_id: 'room-1', employee_id: LUCAS, status: 'JOINED' })
  put('game_room_members', { room_id: 'room-1', employee_id: ALEX, status: 'INTERESTED' })

  // ------------------------------------------------------------ chart fixtures
  for (let m = 5; m >= 0; m--) {
    const d = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - m, 1))
    const e = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - m + 1, 1))
    put('sample_metric_history', { id: `metric-participation-${m}`, metric_code: 'PARTICIPATION_RATE', period_start: d.toISOString().slice(0, 10), period_end: e.toISOString().slice(0, 10), dimensions: { label: 'Sample data' }, metric_value: 40 + (5 - m) * 4, unit: 'percent' })
  }
}
