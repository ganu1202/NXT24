import { route, paged, callerId } from '../../../../server/http'
import { read } from '../../../../server/db'

/** GET /me/xp-transactions?guild_id= */
export const GET = route(({ request, url }) => {
  const guild = url.searchParams.get('guild_id')
  const rows = read((db) =>
    db.find('xp_transactions', (t) => t.employee_id === callerId(request) && (!guild || t.guild_id === guild)),
  ).sort((a, b) => String(b.occurred_at).localeCompare(String(a.occurred_at)))
  return paged(rows, url)
})
