import { route, array, callerId } from '../../../../server/http'
import { read } from '../../../../server/db'
import * as xp from '../../../../server/services/xp'

/** GET /me/progression: XP, level and progress per guild, calculated from verified XP. */
export const GET = route(({ request }) => array(read((db) => xp.myProgression(db, callerId(request)))))
