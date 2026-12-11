import { item, route } from '../../../../server/http'
import { read } from '../../../../server/db'
import * as learning from '../../../../server/services/learning'

/** GET /quizzes/{id} */
export const GET = route(({ params }) => item(read((db) => learning.quizDetail(db, params.id))))
