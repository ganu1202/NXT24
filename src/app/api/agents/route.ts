import { array, route } from '../../../server/http'
import { read } from '../../../server/db'
import * as copilot from '../../../server/services/copilot'

/** GET /agents */
export const GET = route(({  }) => array(read((db) => copilot.listAgents(db))))
