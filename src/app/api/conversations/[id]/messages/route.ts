import { callerId, item, paged, readBody, route } from '../../../../../server/http'
import { open, read, save } from '../../../../../server/db'
import * as copilot from '../../../../../server/services/copilot'

/** GET /conversations/{id}/messages */
export const GET = route(({ request, url, params }) => {
  const me = callerId(request)
  return paged(read((db) => copilot.listMessages(db, me, params.id)), url)
})

/** POST /conversations/{id}/messages */
// Not using the generic `write()` helper here: postMessage is async (it
// calls out to the AgentCore runtime), and write() assumes a synchronous fn.
export const POST = route(async ({ request, params }) => {
  const me = callerId(request)
  const body = await readBody(request)
  const db = open()
  const result = await copilot.postMessage(db, me, params.id, body)
  save(db)
  return item(result, 201)
})
