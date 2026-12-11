import { callerId, item, readBody, route } from '../../../../../server/http'
import { write } from '../../../../../server/db'
import * as connect from '../../../../../server/services/connect'

/** PUT /topics/{id}/interest */
export const PUT = route(async ({ request, params }) => {
  const me = callerId(request)
  const body = await readBody(request)
  return item(write((db) => connect.setTopicInterest(db, me, params.id, body)))
})
