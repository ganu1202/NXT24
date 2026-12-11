import { callerId, item, readBody, route } from '../../../../../server/http'
import { write } from '../../../../../server/db'
import * as community from '../../../../../server/services/community'

/** PUT /answers/{id}/vote */
export const PUT = route(async ({ request, params }) => {
  const me = callerId(request)
  const body = await readBody(request)
  return item(write((db) => community.voteAnswer(db, me, params.id, body)))
})
