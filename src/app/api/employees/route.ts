import { route, paged } from '../../../server/http'
import { read } from '../../../server/db'
import * as identity from '../../../server/services/identity'

/** GET /employees?q=&community_id= (public fields only) */
export const GET = route(({ url }) => {
  const text = url.searchParams.get('q')
  const community = url.searchParams.get('community_id')
  const rows = read((db) =>
    db
      .find('employees', (e) => e.is_active === true && (!community || e.community_id === community) && identity.includesText(`${e.full_name} ${e.job_title ?? ''} ${e.team ?? ''}`, text))
      .sort((a, b) => String(a.full_name).localeCompare(String(b.full_name)))
      .map(identity.publicEmployee),
  )
  return paged(rows, url)
})
