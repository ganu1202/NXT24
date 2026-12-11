import { array, callerId, route } from '../../../../server/http'
import { read } from '../../../../server/db'
import * as extras from '../../../../server/services/extras'

/** GET /insights/sample-metrics */
export const GET = route(({ request, url }) => {
  const me = callerId(request)
  const q = url.searchParams
  return array(read((db) => extras.sampleMetrics(db, me, q)))
})
