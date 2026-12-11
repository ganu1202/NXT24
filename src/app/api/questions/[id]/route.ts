import { callerId, item, route } from '../../../../server/http'
import { read } from '../../../../server/db'
import * as community from '../../../../server/services/community'

/** GET /questions/{id} */
export const GET = route(({ request, params }) => {
  const me = callerId(request)
  return item(read((db) => community.questionDetail(db, me, params.id)))
})
