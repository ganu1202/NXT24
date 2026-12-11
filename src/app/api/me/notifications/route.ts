import { route, paged, callerId } from '../../../../server/http'
import { read } from '../../../../server/db'
import * as xp from '../../../../server/services/xp'

/** GET /me/notifications?unread=true */
export const GET = route(({ request, url }) =>
  paged(read((db) => xp.myNotifications(db, callerId(request), url.searchParams.get('unread') === 'true')), url),
)
