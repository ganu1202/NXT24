import { callerId, item, paged, readBody, route } from '../../../server/http'
import { read, write } from '../../../server/db'
import * as copilot from '../../../server/services/copilot'

/** GET /agent-actions */
export const GET = route(({ request, url }) => {
  const me = callerId(request)
  const q = url.searchParams
  return paged(read((db) => copilot.listActions(db, me, q)), url)
})

/** POST /agent-actions */
export const POST = route(async ({ request }) => {
  const me = callerId(request)
  const body = await readBody(request)
  const result = write((db) => copilot.createAction(db, me, body))
  return item(result.value, result.created ? 201 : 200)
})
