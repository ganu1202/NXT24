import { callerId, item, route } from '../../../../../server/http'
import { write } from '../../../../../server/db'
import * as community from '../../../../../server/services/community'

/** PUT /resources/{id}/bookmark */
export const PUT = route(({ request, params }) => {
  const me = callerId(request)
  return item(write((db) => community.setBookmark(db, me, params.id, true)))
})

/** DELETE /resources/{id}/bookmark */
export const DELETE = route(({ request, params }) => {
  const me = callerId(request)
  return item(write((db) => community.setBookmark(db, me, params.id, false)))
})
