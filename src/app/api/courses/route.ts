import { callerId, item, paged, readBody, route } from '../../../server/http'
import { read, write } from '../../../server/db'
import * as learning from '../../../server/services/learning'

/** GET /courses */
export const GET = route(({ url }) => {
  const q = url.searchParams
  return paged(read((db) => learning.listCourses(db, q)), url)
})

/** POST /courses */
export const POST = route(async ({ request }) => {
  const me = callerId(request)
  const body = await readBody(request)
  return item(write((db) => learning.createCourse(db, me, body)), 201)
})
