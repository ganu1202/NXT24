import { route, item } from '../../../../server/http'
import { reseed } from '../../../../server/db'

/** POST /dev/reset-db: back to the seed data (demo only). */
export const POST = route(() => {
  reseed()
  return item({ ok: true })
})
