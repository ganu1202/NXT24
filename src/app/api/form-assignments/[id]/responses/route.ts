import { callerId, item, readBody, route } from '../../../../../server/http'
import { write } from '../../../../../server/db'
import * as connect from '../../../../../server/services/connect'

/** PUT /form-assignments/{id}/responses */
export const PUT = route(async ({ request, params }) => {
  const me = callerId(request)
  const body = await readBody(request)
  return item(write((db) => connect.saveResponses(db, me, params.id, body)))
})
