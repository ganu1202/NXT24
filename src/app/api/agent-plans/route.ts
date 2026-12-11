import { callerId, item, readBody, route } from '../../../server/http'
import { write } from '../../../server/db'
import * as copilot from '../../../server/services/copilot'

/** POST /agent-plans */
export const POST = route(async ({ request }) => {
  const me = callerId(request)
  const body = await readBody(request)
  return item(write((db) => copilot.createPlan(db, me, body)), 201)
})
