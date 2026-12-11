import { callerId, item, paged, readBody, route } from '../../../server/http'
import { read, write } from '../../../server/db'
import * as copilot from '../../../server/services/copilot'

/** GET /conversations */
export const GET = route(({ request, url }) => {
  const me = callerId(request)
  const q = url.searchParams
  return paged(read((db) => copilot.listConversations(db, me, q)), url)
})

/** POST /conversations */
export const POST = route(async ({ request }) => {
  const me = callerId(request)
  const body = await readBody(request)
  return item(write((db) => copilot.createConversation(db, me, body)), 201)
})
