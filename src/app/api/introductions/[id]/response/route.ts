import { callerId, item, readBody, route } from '../../../../../server/http'
import { write } from '../../../../../server/db'
import * as connect from '../../../../../server/services/connect'

/** POST /introductions/{id}/response */
export const POST = route(async ({ request, params }) => {
  const me = callerId(request)
  const body = await readBody(request)
  return item(write((db) => connect.respondIntroduction(db, me, params.id, body)))
})
