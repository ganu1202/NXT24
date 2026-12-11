import { callerId, item, route } from '../../../../server/http'
import { read } from '../../../../server/db'
import * as community from '../../../../server/services/community'

/** GET /challenges/{id} */
export const GET = route(({ request, params }) => {
  const me = callerId(request)
  return item(read((db) => community.getChallenge(db, me, params.id)))
})
