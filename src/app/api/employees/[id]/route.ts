import { route, item } from '../../../../server/http'
import { read } from '../../../../server/db'
import * as identity from '../../../../server/services/identity'

/** GET /employees/{id} (public fields only) */
export const GET = route(({ params }) => item(read((db) => identity.publicEmployee(identity.requireEmployee(db, params.id)))))
