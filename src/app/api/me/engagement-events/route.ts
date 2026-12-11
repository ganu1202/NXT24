import { route, paged, callerId } from '../../../../server/http'
import { read } from '../../../../server/db'

/** GET /me/engagement-events?guild_id=&event_type= (your own events only) */
export const GET = route(({ request, url }) => {
  const guild = url.searchParams.get('guild_id')
  const type = url.searchParams.get('event_type')
  const rows = read((db) =>
    db.find('engagement_events', (e) => e.employee_id === callerId(request) && (!guild || e.guild_id === guild) && (!type || e.event_type === type)),
  ).sort((a, b) => String(b.occurred_at).localeCompare(String(a.occurred_at)))
  return paged(rows, url)
})
