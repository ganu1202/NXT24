import { callerId, item, route } from '../../../../../server/http'
import { write } from '../../../../../server/db'
import * as community from '../../../../../server/services/community'

/** POST /challenges/{id}/entries */
export const POST = route(({ request, params }) => {
  const me = callerId(request)
  return item(write((db) => community.joinChallenge(db, me, params.id)), 201)
})
