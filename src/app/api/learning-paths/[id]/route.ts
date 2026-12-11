import { item, route } from '../../../../server/http'
import { read } from '../../../../server/db'
import * as learning from '../../../../server/services/learning'

/** GET /learning-paths/{id} */
export const GET = route(({ params }) => item(read((db) => learning.pathDetail(db, params.id))))
