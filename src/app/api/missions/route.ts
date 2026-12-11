import { callerId, paged, route } from '../../../server/http'
import { read } from '../../../server/db'
import * as extras from '../../../server/services/extras'

/** GET /missions */
export const GET = route(({ request, url }) => {
  const me = callerId(request)
  const q = url.searchParams
  return paged(read((db) => extras.listMissions(db, me, q)), url)
})
