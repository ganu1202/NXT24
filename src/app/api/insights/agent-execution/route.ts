import { array, callerId, route } from '../../../../server/http'
import { read } from '../../../../server/db'
import * as extras from '../../../../server/services/extras'

/** GET /insights/agent-execution */
export const GET = route(({ request }) => {
  const me = callerId(request)
  return array(read((db) => extras.agentExecution(db, me)))
})
