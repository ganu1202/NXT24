# GrowSphere — what's live vs. mock

Snapshot as of this session. "Live" = backed by the real GrowSphereDB Postgres
database and/or a real AgentCore agent. "Mock" = static data bundled in
`src/growsphere/*Data.ts` / `data.ts`, kept only in the browser (localStorage).

## Backend status (new this session)

`data/tables.json` — the file `src/server/db/index.ts` reads for the
schema-shaped API (`src/app/api/*`) — now holds a **real one-time export**
from the GrowSphereDB Postgres database (92 tables, e.g. 12 guilds, 24
courses, 49 recognitions, 80 employees — real UUIDs, not seed data). Exported
via `GrowSphereBuddy/app/GrowSphereBuddy/data_ingestion/export_tables_for_ui.py`
using the same `GrowSphereDB` vault credential the Python agents use.

This is a **one-time import, not a live connection** — the API routes still
read/write the JSON file, not Postgres directly, on every request. Re-run the
export script to refresh it. (A true live-on-every-request swap would mean
making all ~40 API route handlers async; scoped out this session as higher
risk/effort than the workshop needed right now — see
`src/server/db/index.ts`'s comment and `CLAUDE.md`'s "next phase" note.)

**Important caveat:** none of the pages below actually call these schema-shaped
`/api/*` endpoints yet. The real data is reachable (e.g. `curl /api/guilds`)
but no page fetches it — every page still renders from the bundled
`*Data.ts` mock files. Wiring pages to these endpoints is unstarted work,
listed per-page below.

## Page by page

| Page | Status | Notes |
|---|---|---|
| Home | Mock | Guilds/feed/recommendations from `data.ts`/`level2Data.ts`. Greeting name and sidebar identity are now the randomly prefilled persona (see below), not data-driven. |
| Discover | Mock | `directoryGuilds` from `level2Data.ts`. Swipe deck (new) operates on the same mock list. |
| My Guilds | Mock | Same mock guild list; stack/flip deck (new) is UI-only over mock data. |
| Guild workspace (overview, learning, Q&A, events, challenges, projects) | Mock | `level2Data.ts` / `level3Data.ts`. Real courses/challenges/projects exist in Postgres (`/api/courses`, `/api/challenges`, `/api/projects`) but aren't wired in. |
| Copilot / Nova (AI assistant) | **Live** | Routed through the real AgentCore runtime (buddy/activity/guild/forms/support/connection/recognition agents), which reads the real Postgres directly (not via the Next.js JSON file). Falls back to a scripted reply only if the agent call fails. |
| Meeting summaries | **Live** | Transcript summarization goes through the same AgentCore runtime (`meeting_summary` payload), with a direct-Bedrock fallback. |
| Join for Tea | Mock | Explicitly a local-only preview ("kept in this browser... doesn't send real invitations"). |
| Game Rooms | Partially live | Actual room creation/join goes through the real `meeting-platform` backend. The featured-rooms list shown on the page is still a hardcoded array. |
| Profile | Mock | `data.ts` / prototype store. |
| Achievements / Rewards / Recognition | Mock | Real data exists (`/api/achievements`, `/api/reward-catalogue`, `/api/recognitions` — 49 real recognitions in Postgres) but not wired in. |
| Forms | Mock | Real forms exist (`/api/forms`) but not wired in. |
| Notifications | Mock | Served by a legacy seed array, not the schema-shaped API at all (`/api/notifications` currently returns old-style seed IDs, not the Postgres rows) — flagging this as a small inconsistency to fix if this page gets wired up. |
| Communities / Events / Insights | Mock | `level2Data.ts` / prototype store. |
| Settings (demo personas) | Mock, now wider pool | See below. |

## Random persona pre-fill (this session)

- `data.ts`'s 6-employee dataset (Alex Morgan + Priya Sharma, Daniel Williams,
  Aisha Khan, Rohan Mehta, Emily Chen) is now the pool for a **random
  prefilled login per browser**, picked once and persisted via the existing
  `prototypeStore` (same mechanism as the Settings-page persona switcher).
- This changes the **identity shown** in the sidebar footer, header, and
  Home greeting to the randomly picked person.
- **Known limit:** it does *not* change which guilds/XP/profile data you see —
  there's only ever been one shared demo dataset (visually "Alex Morgan"
  flavoured), and building six independent per-person datasets was out of
  scope. So you might be prefilled in as "Daniel Williams" but still see
  Alex's guild memberships and XP history. Said plainly so it's not mistaken
  for a bug later.
- The Settings page's existing 3-persona demo switcher (Alex / Maya Patel /
  Priya Sharma — the Buddy Agent and consent/recognition scenarios) is
  unchanged; the other 4 dataset employees were added to that same selector
  as plain "prefilled demo login" options.

## Cleanup

Root-level scratch files from this session's work (`NXT24-main.zip`,
`last-commit-diff.md`, `full.patch`, `model_config.py`) moved to
`cleanup/` — see `cleanup/README.md`. `growsphere-ui/.git` (created only to
apply a patch programmatically, never committed) was removed.
