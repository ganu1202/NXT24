import { paged, route } from '../../../server/http'
import { read } from '../../../server/db'
import * as connect from '../../../server/services/connect'

/** GET /forms */
export const GET = route(({ url }) => paged(read((db) => connect.listForms(db)), url))
