import { route, paged, callerId } from '../../../../server/http'
import { read } from '../../../../server/db'

/** GET /me/memberships */
export const GET = route(({ request, url }) =>
  paged(
    read((db) =>
      db.find('guild_memberships', (m) => m.employee_id === callerId(request)).sort((a, b) => String(b.joined_at).localeCompare(String(a.joined_at))),
    ),
    url,
  ),
)
