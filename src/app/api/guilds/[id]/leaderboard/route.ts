import { route, array } from '../../../../../server/http'
import { read } from '../../../../../server/db'
import * as xp from '../../../../../server/services/xp'
import * as guilds from '../../../../../server/services/guilds'

/** GET /guilds/{id}/leaderboard?period_start=&period_end= */
export const GET = route(({ params, url }) =>
  array(
    read((db) => {
      guilds.requireGuild(db, params.id)
      return xp.leaderboard(db, params.id, url.searchParams.get('period_start'), url.searchParams.get('period_end'))
    }),
  ),
)
