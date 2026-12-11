import { callerId, item, route } from '../../../../../server/http'
import { write } from '../../../../../server/db'
import * as community from '../../../../../server/services/community'

/** PUT /opportunities/{id}/interest */
export const PUT = route(({ request, params }) => {
  const me = callerId(request)
  return item(write((db) => community.setInterest(db, me, params.id, true)))
})

/** DELETE /opportunities/{id}/interest */
export const DELETE = route(({ request, params }) => {
  const me = callerId(request)
  return item(write((db) => community.setInterest(db, me, params.id, false)))
})
