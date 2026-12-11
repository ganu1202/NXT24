import { callerId, item, readBody, route } from '../../../../../server/http'
import { write } from '../../../../../server/db'
import * as community from '../../../../../server/services/community'

/** PUT /posts/{id}/reaction */
export const PUT = route(async ({ request, params }) => {
  const me = callerId(request)
  const body = await readBody(request)
  return item(write((db) => community.setReaction(db, me, params.id, body)))
})

/** DELETE /posts/{id}/reaction */
export const DELETE = route(({ request, params }) => {
  const me = callerId(request)
  return item(write((db) => community.setReaction(db, me, params.id, null)))
})
