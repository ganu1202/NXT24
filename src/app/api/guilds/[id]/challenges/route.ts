import { callerId, item, readBody, route } from '../../../../../server/http'
import { write } from '../../../../../server/db'
import * as community from '../../../../../server/services/community'

/** POST /guilds/{id}/challenges */
export const POST = route(async ({ request, params }) => {
  const me = callerId(request)
  const body = await readBody(request)
  return item(write((db) => community.createChallenge(db, me, params.id, body)), 201)
})
