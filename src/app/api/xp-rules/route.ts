import { route, array } from '../../../server/http'
import { read } from '../../../server/db'

/** GET /xp-rules */
export const GET = route(() => array(read((db) => db.rows('xp_rules').slice())))
