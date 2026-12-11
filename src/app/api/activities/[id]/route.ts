import { route, item, readBody, callerId } from '../../../../server/http'
import { read, write } from '../../../../server/db'
import * as activities from '../../../../server/services/activities'

/** GET /activities/{id} */
export const GET = route(({ request, params }) =>
  item(read((db) => activities.detail(db, activities.requireActivity(db, params.id), callerId(request)))),
)

/** PATCH /activities/{id} */
export const PATCH = route(async ({ request, params }) => {
  const body = await readBody(request)
  return item(write((db) => activities.update(db, callerId(request), params.id, body)))
})
