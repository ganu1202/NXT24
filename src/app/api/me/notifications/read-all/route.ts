import { route, item, callerId } from '../../../../../server/http'
import { write } from '../../../../../server/db'
import * as xp from '../../../../../server/services/xp'

/** POST /me/notifications/read-all */
export const POST = route(({ request }) => item({ updated: write((db) => xp.markAllRead(db, callerId(request))) }))
