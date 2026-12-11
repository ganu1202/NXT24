import type { Db, Row } from '../db/engine'
import { badRequest, conflict, forbidden, notFound } from '../http'
import { canRunGuild } from './identity'
import { awardXp, notify, recordEvent } from './xp'
import { contains, must, newId, newest, nowIso, oldest, optNumber, optText, optTime, requireMember, text } from './util'

// ------------------------------------------------------------ courses
export function listCourses(db: Db, q: URLSearchParams): Row[] {
  const guild = q.get('guild_id')
  const status = q.get('status')
  const term = q.get('q')
  return newest(
    db.find('courses', (c) => (!guild || c.guild_id === guild) && (!status || c.status === status) && (contains(c.title, term) || contains(c.description, term))),
  )
}

export function createCourse(db: Db, me: string, body: Record<string, unknown>): Row {
  const guildId = text(body, 'guild_id')
  must(db, 'guilds', guildId, 'Guild')
  if (!canRunGuild(db, guildId, me)) throw forbidden('Only a captain, co-captain, driver or admin can add a course')
  return db.insert('courses', {
    id: `course-${newId()}`,
    guild_id: guildId,
    title: text(body, 'title'),
    description: optText(body, 'description'),
    creator_id: me,
    format: text(body, 'format'),
    difficulty: optText(body, 'difficulty'),
    duration_minutes: optNumber(body, 'duration_minutes'),
    external_url: optText(body, 'external_url'),
    completion_xp: optNumber(body, 'completion_xp') ?? 0,
    art: optText(body, 'art'),
    status: 'PUBLISHED',
    created_at: nowIso(),
  })
}

const enrolmentOf = (db: Db, me: string, courseId: string) => db.findOne('course_enrolments', (e) => e.employee_id === me && e.course_id === courseId) ?? null

export function courseDetail(db: Db, me: string, id: string): Row {
  const course = must(db, 'courses', id, 'Course')
  const modules = oldest(db.find('course_modules', (m) => m.course_id === id), 'position').map((m) => ({
    ...m,
    lessons: oldest(db.find('lessons', (l) => l.module_id === m.id), 'position'),
  }))
  return { ...course, modules, cohorts: oldest(db.find('cohorts', (c) => c.course_id === id), 'starts_at'), my_enrolment: enrolmentOf(db, me, id) }
}

export function createCohort(db: Db, me: string, courseId: string, body: Record<string, unknown>): Row {
  const course = must(db, 'courses', courseId, 'Course')
  if (!canRunGuild(db, course.guild_id as string, me)) throw forbidden('Only a captain, co-captain, driver or admin can add a cohort')
  return db.insert('cohorts', {
    id: `cohort-${newId()}`,
    course_id: courseId,
    name: text(body, 'name'),
    facilitator_id: optText(body, 'facilitator_id'),
    starts_at: optTime(body, 'starts_at'),
    ends_at: optTime(body, 'ends_at'),
    capacity: optNumber(body, 'capacity'),
  })
}

// ------------------------------------------------------------ enrolments
export function enrol(db: Db, me: string, courseId: string, body: Record<string, unknown>): Row {
  const course = must(db, 'courses', courseId, 'Course')
  requireMember(db, course.guild_id as string, me)
  if (enrolmentOf(db, me, courseId)) throw conflict('You are already enrolled in this course')
  const cohortId = optText(body, 'cohort_id')
  if (cohortId) {
    const cohort = db.get('cohorts', cohortId)
    if (!cohort || cohort.course_id !== courseId) throw badRequest('cohort_id is not a cohort of this course')
    const taken = db.find('course_enrolments', (e) => e.cohort_id === cohortId && e.status !== 'WITHDRAWN').length
    if (cohort.capacity !== null && cohort.capacity !== undefined && taken >= (cohort.capacity as number)) throw conflict('This cohort is full')
  }
  return db.insert('course_enrolments', {
    id: `enrol-${newId()}`,
    employee_id: me,
    course_id: courseId,
    guild_id: course.guild_id,
    cohort_id: cohortId,
    status: 'ENROLLED',
    enrolled_at: nowIso(),
    completed_at: null,
  })
}

/** Same numbers as the view v_course_progress. */
export function progress(db: Db, e: Row): Row {
  const required = db.find('lessons', (l) => l.course_id === e.course_id && l.required === true)
  const done = required.filter((l) => db.get('lesson_completions', e.id as string, l.id as string))
  return {
    enrolment_id: e.id,
    employee_id: e.employee_id,
    course_id: e.course_id,
    guild_id: e.guild_id,
    status: e.status,
    required_lessons: required.length,
    completed_lessons: done.length,
    progress_percent: required.length ? Math.round((10000 * done.length) / required.length) / 100 : null,
  }
}

export function myEnrolments(db: Db, me: string): Row[] {
  return newest(db.find('course_enrolments', (e) => e.employee_id === me), 'enrolled_at').map((e) => ({
    ...e,
    course: db.get('courses', e.course_id as string)!,
    progress: progress(db, e),
    completed_lesson_ids: db.find('lesson_completions', (c) => c.enrolment_id === e.id).map((c) => c.lesson_id as string),
  }))
}

export function completeLesson(db: Db, me: string, enrolmentId: string, body: Record<string, unknown>): Row {
  const enrolment = must(db, 'course_enrolments', enrolmentId, 'Enrolment')
  if (enrolment.employee_id !== me) throw forbidden('This enrolment belongs to someone else')
  if (enrolment.status !== 'ENROLLED') throw conflict('This enrolment is not active')
  const lessonId = text(body, 'lesson_id')
  const lesson = db.get('lessons', lessonId)
  if (!lesson || lesson.course_id !== enrolment.course_id) throw notFound(`Lesson ${lessonId} in this course`)
  const completion = db.insert('lesson_completions', { enrolment_id: enrolmentId, lesson_id: lessonId, course_id: enrolment.course_id, completed_at: nowIso() })

  const guildId = enrolment.guild_id as string
  const moduleLessons = db.find('lessons', (l) => l.module_id === lesson.module_id && l.required === true)
  if (moduleLessons.every((l) => db.get('lesson_completions', enrolmentId, l.id as string))) {
    const event = recordEvent(db, { employeeId: me, type: 'LEARNING_MODULE_COMPLETED', module: 'Guild Learning', entityType: 'course_module', entityId: lesson.module_id as string, guildId, outcome: 'Completed', meaningful: true, dedupeKey: `module-${enrolmentId}-${String(lesson.module_id)}` })
    awardXp(db, { employeeId: me, guildId, ruleCode: 'MODULE_COMPLETE', businessKey: `module-${String(lesson.module_id)}`, sourceActivityId: lesson.module_id as string, reason: 'Completed a module', eventId: event.id })
  }
  const required = db.find('lessons', (l) => l.course_id === enrolment.course_id && l.required === true)
  if (required.length && required.every((l) => db.get('lesson_completions', enrolmentId, l.id as string))) {
    db.update('course_enrolments', enrolment, { status: 'COMPLETED', completed_at: nowIso() })
    const course = db.get('courses', enrolment.course_id as string)!
    const event = recordEvent(db, { employeeId: me, type: 'COURSE_COMPLETED', module: 'Guild Learning', entityType: 'course', entityId: course.id as string, guildId, outcome: 'Completed', meaningful: true, dedupeKey: `course-${enrolmentId}` })
    notify(db, me, 'LEARNING', `You completed ${String(course.title)}`, null, '/guilds', event.id)
  }
  return completion
}

// ------------------------------------------------------------ quizzes
export function quizDetail(db: Db, id: string): Row {
  const quiz = must(db, 'quizzes', id, 'Quiz')
  const questions = oldest(db.find('quiz_questions', (q) => q.quiz_id === id), 'position').map((q) => ({
    id: q.id,
    quiz_id: q.quiz_id,
    question: q.question,
    question_type: q.question_type,
    position: q.position,
    options: db.find('quiz_options', (o) => o.question_id === q.id).map((o) => ({ id: o.id, question_id: o.question_id, label: o.label })),
  }))
  return { ...quiz, questions }
}

export function attemptQuiz(db: Db, me: string, quizId: string, body: Record<string, unknown>): Row {
  const quiz = must(db, 'quizzes', quizId, 'Quiz')
  const enrolment = must(db, 'course_enrolments', text(body, 'enrolment_id'), 'Enrolment')
  if (enrolment.employee_id !== me) throw forbidden('This enrolment belongs to someone else')
  if (enrolment.course_id !== quiz.course_id) throw badRequest('This quiz is not part of that course')
  if (!Array.isArray(body.answers)) throw badRequest('answers must be a list')
  const given = new Map<string, string[]>()
  for (const a of body.answers as Record<string, unknown>[]) {
    if (!a || typeof a.question_id !== 'string' || !Array.isArray(a.option_ids) || a.option_ids.some((o) => typeof o !== 'string')) {
      throw badRequest('Each answer needs question_id and option_ids')
    }
    if (given.has(a.question_id)) throw badRequest(`Question ${a.question_id} is answered twice`)
    given.set(a.question_id, [...new Set(a.option_ids as string[])])
  }
  const questions = db.find('quiz_questions', (q) => q.quiz_id === quizId)
  for (const [qid, options] of given) {
    if (!questions.some((q) => q.id === qid)) throw badRequest(`Question ${qid} is not in this quiz`)
    for (const o of options) {
      if (db.get('quiz_options', o)?.question_id !== qid) throw badRequest(`Option ${o} does not belong to question ${qid}`)
    }
    const type = questions.find((q) => q.id === qid)!.question_type
    if (type === 'SINGLE_SELECT' && options.length > 1) throw badRequest(`Question ${qid} takes one option`)
  }

  const review = questions.map((q) => {
    const correct = db.find('quiz_options', (o) => o.question_id === q.id && o.is_correct === true).map((o) => o.id as string).sort()
    const chosen = [...(given.get(q.id as string) ?? [])].sort()
    return { question_id: q.id as string, correct: chosen.length === correct.length && chosen.every((c, i) => c === correct[i]), explanation: (q.explanation as string | null) ?? null }
  })
  const score = questions.length ? Math.round((100 * review.filter((r) => r.correct).length) / questions.length) : 0
  const passed = score >= (quiz.passing_score as number)
  const priorPass = db.findOne('quiz_attempts', (a) => a.enrolment_id === enrolment.id && a.quiz_id === quizId && a.passed === true)

  const attempt = db.insert('quiz_attempts', { id: `attempt-${newId()}`, enrolment_id: enrolment.id, quiz_id: quizId, course_id: quiz.course_id, score, passed, submitted_at: nowIso() })
  for (const [qid, options] of given) {
    for (const o of options) db.insert('quiz_attempt_answers', { attempt_id: attempt.id, quiz_id: quizId, question_id: qid, option_id: o })
  }
  let xpTransaction: Row | null = null
  if (passed && !priorPass) {
    const event = recordEvent(db, { employeeId: me, type: 'QUIZ_PASSED', module: 'Guild Learning', entityType: 'quiz', entityId: quizId, guildId: enrolment.guild_id as string, outcome: 'Passed', meaningful: true, dedupeKey: `quiz-pass-${String(enrolment.id)}-${quizId}` })
    xpTransaction = awardXp(db, { employeeId: me, guildId: enrolment.guild_id as string, ruleCode: 'QUIZ_PASS', businessKey: `quiz-pass-${quizId}`, sourceActivityId: quizId, reason: `Passed ${String(quiz.title)}`, eventId: event.id }) as unknown as Row | null
  }
  return { ...attempt, review, xp_transaction: xpTransaction }
}

export function quizAttempt(db: Db, me: string, id: string): Row {
  const attempt = must(db, 'quiz_attempts', id, 'Quiz attempt')
  const enrolment = db.get('course_enrolments', attempt.enrolment_id as string)
  if (enrolment?.employee_id !== me) throw forbidden('This attempt belongs to someone else')
  return { ...attempt, answers: db.find('quiz_attempt_answers', (a) => a.attempt_id === id).map((a) => ({ question_id: a.question_id, option_id: a.option_id })) }
}

// ------------------------------------------------------------ learning paths
export const listPaths = (db: Db, q: URLSearchParams): Row[] => {
  const guild = q.get('guild_id')
  return db.find('learning_paths', (p) => !guild || p.guild_id === guild)
}

export function pathDetail(db: Db, id: string): Row {
  const path = must(db, 'learning_paths', id, 'Learning path')
  const courses = oldest(db.find('learning_path_courses', (c) => c.path_id === id), 'position').map((c) => ({
    course_id: c.course_id,
    position: c.position,
    course: db.get('courses', c.course_id as string)!,
  }))
  return { ...path, courses }
}
