# GrowSphere: working agreement

Employee engagement front-end prototype, exported from Figma Make (`GrowSphere.make`) and run on Next.js 15.

- Stack: Next.js 15 App Router, React 19, TypeScript strict, Tailwind v4 (via `@tailwindcss/postcss`), Sass available. Carbon is not used.
- The pages still use mock data in `src/growsphere/*Data.ts` plus the employee's state in `data/db.json` (legacy API: `/api/state`, `src/server/legacy-db.ts`). Login is fixed as Alex Morgan.
- Schema-shaped API (the integration target): routes in `src/app/api/` follow `GrowSphere_PostgreSQL_Schema.sql` (snake_case columns, uppercase codes). Contract in `src/server/contract.ts`, generated spec in `docs/openapi.json` (`node scripts/gen-openapi.mjs`). Rules live in `src/server/services/`, table rules in `src/server/db/schema*.ts`, seed in `src/server/db/seed*.ts`, data in `data/tables.json` (reset: `POST /api/dev/reset-db`). Test as another person with the `x-employee-id` header (`emp-samir-gupta` admin, `emp-priya-sharma` AI captain).
- Next phase: move the pages from the bundled data and `/api/state` onto the schema-shaped endpoints, then swap `src/server/db/` for PostgreSQL.
- `src/app/[[...slug]]/page.tsx` is a single catch-all route. `src/growsphere/App.tsx` does its own routing (`/home`, `/guilds`, `/copilot`, ...). It is loaded with `ssr: false` in `src/app/ClientApp.tsx` because it reads `window` and `localStorage`.
- Styling lives in `src/growsphere/index.css` and `level3.css`. Keep the look matching the Figma design.
- Run `npm run typecheck`. Do not run `npm run build` while `npm run dev` is running (it corrupts `.next`).
- The earlier Engage Hub app was removed on purpose.
