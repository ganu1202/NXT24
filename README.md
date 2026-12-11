# GrowSphere

Front-end prototype of the GrowSphere employee engagement app (Next.js 15, React 19, TypeScript, Tailwind v4). All data is mock data kept in the browser.

```
npm install
npm run dev     # http://localhost:3000
npm run typecheck
npm test        # Vitest
npm run lint
```

Pages: Home, Discover, My Guilds, AI Copilot, Join for Tea, Game Rooms, Communities, Events, Profile, Achievements, Rewards, Engagement Insights.

## API

Two sets of endpoints live in `src/app/api/`:

**Schema-shaped API (use this for integration).** 127 paths, 149 operations, covering all 92 tables of `GrowSphere_PostgreSQL_Schema.sql`. Field names are the SQL column names (snake_case), values are the SQL codes (`CAPTAIN`, `PENDING_APPROVAL`). Responses are `{ data }` or `{ data, meta: { total, limit, offset } }`; errors are `{ error: { code, message } }`.

- Contract: `docs/openapi.json` (regenerate with `node scripts/gen-openapi.mjs`, source of truth `src/server/contract.ts`).
- Data: `data/tables.json` (JSON tables with the schema's keys, unique rules, foreign keys and checks enforced). `POST /api/dev/reset-db` restores the seed. To move to PostgreSQL, replace `src/server/db/`; routes and response shapes stay.
- Caller: no login yet. The caller is Alex Morgan unless the header `x-employee-id` names another seeded employee (for example `emp-samir-gupta` is a platform admin, `emp-priya-sharma` is the AI guild captain).
- Code: `src/server/services/` (rules), `src/server/db/schema*.ts` (table rules), `src/server/db/seed*.ts` (sample data).

**Legacy state API.** `GET/PUT /api/state`, `POST /api/state/reset`, `/api/actions/<name>`, and the catalogue routes, stored in `data/db.json`. The pages do not call either API yet: they keep their state in the browser (`src/growsphere/store.ts`, local storage). Game Rooms shows the preview; the live Sketch & Guess rooms (`meeting-platform/`, `src/growsphere/meeting/`) are not wired in.
