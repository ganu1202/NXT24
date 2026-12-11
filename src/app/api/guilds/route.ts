import { route, paged, callerId } from '../../../server/http'
import { read } from '../../../server/db'
import * as guilds from '../../../server/services/guilds'

/** GET /guilds?q=&category_code=&status=&mine=true */
export const GET = route(({ request, url }) => paged(read((db) => guilds.listGuilds(db, callerId(request), url.searchParams)), url))
