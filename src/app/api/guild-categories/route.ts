import { route, array } from '../../../server/http'
import { read } from '../../../server/db'

/** GET /guild-categories */
export const GET = route(() => array(read((db) => db.rows('guild_categories').slice())))
