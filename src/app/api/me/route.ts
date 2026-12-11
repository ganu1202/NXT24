import { route, item, callerId } from '../../../server/http'
import { read } from '../../../server/db'
import * as identity from '../../../server/services/identity'

/** GET /me: the caller, with profile and roles. */
export const GET = route(({ request }) => item(read((db) => identity.me(db, callerId(request)))))
