import { array, route } from '../../../../server/http'
import { read } from '../../../../server/db'
import * as copilot from '../../../../server/services/copilot'

/** GET /knowledge/search */
export const GET = route(({ url }) => {
  const q = url.searchParams
  return array(read((db) => copilot.searchKnowledge(db, q.get('q'), Math.min(50, Number(q.get('limit')) || 10))))
})
