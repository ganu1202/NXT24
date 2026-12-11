import { callerId, item, route } from '../../../../../server/http'
import { write } from '../../../../../server/db'
import * as extras from '../../../../../server/services/extras'

/** POST /missions/{id}/participation */
export const POST = route(({ request, params }) => {
  const me = callerId(request)
  return item(write((db) => extras.joinMission(db, me, params.id)), 201)
})
