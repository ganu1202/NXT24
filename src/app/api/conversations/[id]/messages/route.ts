import { callerId, item, paged, readBody, route } from '../../../../../server/http'
import { read, write } from '../../../../../server/db'
import * as copilot from '../../../../../server/services/copilot'

/** GET /conversations/{id}/messages */
export const GET = route(({ request, url, params }) => {
  const me = callerId(request)
  return paged(read((db) => copilot.listMessages(db, me, params.id)), url)
})

/** POST /conversations/{id}/messages */
export const POST = route(async ({ request, params }) => {
  const me = callerId(request)
  const body = await readBody(request)
  return item(write((db) => copilot.postMessage(db, me, params.id, body)), 201)
})
