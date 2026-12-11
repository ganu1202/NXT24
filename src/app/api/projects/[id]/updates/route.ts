import { callerId, item, paged, readBody, route } from '../../../../../server/http'
import { read, write } from '../../../../../server/db'
import * as community from '../../../../../server/services/community'

/** GET /projects/{id}/updates */
export const GET = route(({ url, params }) => paged(read((db) => community.listProjectUpdates(db, params.id)), url))

/** POST /projects/{id}/updates */
export const POST = route(async ({ request, params }) => {
  const me = callerId(request)
  const body = await readBody(request)
  return item(write((db) => community.createProjectUpdate(db, me, params.id, body)), 201)
})
