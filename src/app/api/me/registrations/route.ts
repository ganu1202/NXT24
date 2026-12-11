import { route, paged, callerId } from '../../../../server/http'
import { read } from '../../../../server/db'
import * as activities from '../../../../server/services/activities'

/** GET /me/registrations */
export const GET = route(({ request, url }) => paged(read((db) => activities.myRegistrations(db, callerId(request))), url))
