import { callerId, paged, route } from '../../../../server/http'
import { read } from '../../../../server/db'
import * as connect from '../../../../server/services/connect'

/** GET /me/form-assignments */
export const GET = route(({ request, url }) => {
  const me = callerId(request)
  return paged(read((db) => connect.myAssignments(db, me)), url)
})
