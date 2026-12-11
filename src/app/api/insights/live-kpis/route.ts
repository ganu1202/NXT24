import { callerId, item, route } from '../../../../server/http'
import { read } from '../../../../server/db'
import * as extras from '../../../../server/services/extras'

/** GET /insights/live-kpis */
export const GET = route(({ request }) => {
  const me = callerId(request)
  return item(read((db) => extras.liveKpis(db, me)))
})
