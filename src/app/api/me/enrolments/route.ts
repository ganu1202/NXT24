import { callerId, paged, route } from '../../../../server/http'
import { read } from '../../../../server/db'
import * as learning from '../../../../server/services/learning'

/** GET /me/enrolments */
export const GET = route(({ request, url }) => {
  const me = callerId(request)
  return paged(read((db) => learning.myEnrolments(db, me)), url)
})
