import { route, array } from '../../../server/http'
import { read } from '../../../server/db'

/** GET /xp-levels */
export const GET = route(() => array(read((db) => db.rows('xp_levels').slice().sort((a, b) => Number(a.min_xp) - Number(b.min_xp)))))
