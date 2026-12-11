import { array, callerId, route } from '../../../../../server/http'
import { read } from '../../../../../server/db'
import * as extras from '../../../../../server/services/extras'

/** GET /guilds/{id}/reward-budgets */
export const GET = route(({ request, params }) => {
  const me = callerId(request)
  return array(read((db) => extras.rewardBudgets(db, me, params.id)))
})
