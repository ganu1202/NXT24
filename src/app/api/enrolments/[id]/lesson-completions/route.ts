import { callerId, item, readBody, route } from '../../../../../server/http'
import { write } from '../../../../../server/db'
import * as learning from '../../../../../server/services/learning'

/** POST /enrolments/{id}/lesson-completions */
export const POST = route(async ({ request, params }) => {
  const me = callerId(request)
  const body = await readBody(request)
  return item(write((db) => learning.completeLesson(db, me, params.id, body)), 201)
})
