import { callerId, item, readBody, route } from '../../../../server/http'
import { read, write } from '../../../../server/db'
import * as community from '../../../../server/services/community'

/** GET /projects/{id} */
export const GET = route(({ request, params }) => {
  const me = callerId(request)
  return item(read((db) => community.getProject(db, me, params.id)))
})

/** PATCH /projects/{id} */
export const PATCH = route(async ({ request, params }) => {
  const me = callerId(request)
  const body = await readBody(request)
  return item(write((db) => community.updateProject(db, me, params.id, body)))
})
