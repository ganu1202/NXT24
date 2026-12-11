import { callerId, route } from '../../../../server/http'
import { write } from '../../../../server/db'
import * as copilot from '../../../../server/services/copilot'

/** DELETE /conversations/{id} */
export const DELETE = route(({ request, params }) => {
  const me = callerId(request)
  write((db) => copilot.deleteConversation(db, me, params.id))
  return new Response(null, { status: 204 })
})
