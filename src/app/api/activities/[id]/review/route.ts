import { route, item, readBody, callerId } from '../../../../../server/http'
import { write } from '../../../../../server/db'
import * as activities from '../../../../../server/services/activities'

/** POST /activities/{id}/review  { "decision": "APPROVED" } */
export const POST = route(async ({ request, params }) => {
  const body = await readBody(request)
  return item(write((db) => activities.review(db, callerId(request), params.id, body.decision)))
})
