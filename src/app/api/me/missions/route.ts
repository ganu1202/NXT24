import { callerId, paged, route } from '../../../../server/http'
import { read } from '../../../../server/db'
import * as extras from '../../../../server/services/extras'

/** GET /me/missions */
export const GET = route(({ request, url }) => {
  const me = callerId(request)
  return paged(read((db) => extras.myMissions(db, me)), url)
})
