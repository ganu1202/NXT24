import { callerId, paged, route } from '../../../server/http'
import { read } from '../../../server/db'
import * as connect from '../../../server/services/connect'

/** GET /topics */
export const GET = route(({ request, url }) => {
  const me = callerId(request)
  return paged(read((db) => connect.listTopics(db, me)), url)
})
