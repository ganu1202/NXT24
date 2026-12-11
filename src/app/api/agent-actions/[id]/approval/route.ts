import { callerId, item, readBody, route } from '../../../../../server/http'
import { write } from '../../../../../server/db'
import * as copilot from '../../../../../server/services/copilot'

/** POST /agent-actions/{id}/approval */
export const POST = route(async ({ request, params }) => {
  const me = callerId(request)
  const body = await readBody(request)
  return item(write((db) => copilot.decideAction(db, me, params.id, body)))
})
