import { callerId, item, route } from '../../../../server/http'
import { read } from '../../../../server/db'
import * as learning from '../../../../server/services/learning'

/** GET /courses/{id} */
export const GET = route(({ request, params }) => {
  const me = callerId(request)
  return item(read((db) => learning.courseDetail(db, me, params.id)))
})
