import { item, route } from '../../../../server/http'
import { read } from '../../../../server/db'
import * as community from '../../../../server/services/community'

/** GET /mentors/{id} */
export const GET = route(({ params }) => item(read((db) => community.getMentor(db, params.id))))
