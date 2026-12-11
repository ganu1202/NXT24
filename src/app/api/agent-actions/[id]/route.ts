import { callerId, item, route } from '../../../../server/http'
import { read } from '../../../../server/db'
import * as copilot from '../../../../server/services/copilot'

/** GET /agent-actions/{id} */
export const GET = route(({ request, params }) => {
  const me = callerId(request)
  return item(read((db) => copilot.getAction(db, me, params.id)))
})
