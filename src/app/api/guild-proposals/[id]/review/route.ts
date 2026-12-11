import { route, item, readBody, callerId } from '../../../../../server/http'
import { write } from '../../../../../server/db'
import * as guilds from '../../../../../server/services/guilds'

/** POST /guild-proposals/{id}/review  { "decision": "APPROVED" } (platform admin only) */
export const POST = route(async ({ request, params }) => {
  const body = await readBody(request)
  return item(write((db) => guilds.reviewProposal(db, callerId(request), params.id, body.decision)))
})
