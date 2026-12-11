import { callerId, item, readBody, route } from '../../../../../server/http'
import { write } from '../../../../../server/db'
import * as extras from '../../../../../server/services/extras'

/** PUT /game-rooms/{id}/membership */
export const PUT = route(async ({ request, params }) => {
  const me = callerId(request)
  const body = await readBody(request)
  return item(write((db) => extras.setRoomMembership(db, me, params.id, body)))
})
