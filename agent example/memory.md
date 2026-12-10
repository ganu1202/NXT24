# Buddy Agent — project memory / handoff

**Purpose of this file:** a self-contained record of what was built and why, so
work can resume in a different session (Gemini, a fresh Claude session, or a
teammate) without re-deriving anything. Append to the changelog; don't rewrite
history.

- **Last updated:** 2026-12-10
- **Location:** `NXT-24 2026/NXT24Agents/`
- **Status:** **single-file** LangGraph agent, **18/18 offline checks passing**
  (`python buddyagent.py --selftest`).
  Has **never run against the real database or the LLM** — blocked on
  `DATABASE_URL` and a working model endpoint. A team LLM/media/RDS stack now
  exists (`../Devam EC2 API KEYs etc/`) and a `local` provider points buddy at
  it, but this laptop's IP is not yet allowed through to the LLM box. See the
  changelog entry for 2026-12-10 (stack).

---

## 1. What this is

**GrowSphere** is the NXT24 employee-engagement platform (challenge:
Re-imagine Employee Engagement, for DGS). The **Buddy Agent** is the
conversational assistant inside it: people ask it which guild to join, who
could mentor them, what's on this week, how something works, what they still
owe.

**Decision from the user, 2026-12-10:** *buddy and the support agent are the
same thing.* The schema has two rows (`('buddy','Buddy Agent')` and
`('support','Conversational Support Agent')`) but functionally they are one
agent. We build against `agents.id = 'buddy'`.

Asked for: **LangGraph, minimal setup first, memory included, then iterate.**

---

## 2. The schema is the spec

Everything here is written against `GrowSphere_PostgreSQL_Schema.sql`
(92 tables, schema `growsphere`). The schema encodes product rules that a
prompt could be talked out of, so **they are enforced in SQL, not in the
prompt**:

| Rule | Where it lives | How we honour it |
|---|---|---|
| `employee_profiles.ai_personalisation` | column, default **false** | If false, every `my_*` tool is **removed from the tool set** and the prompt is swapped for a no-personalisation block. 10 tools → 5. |
| `mentor_discovery` AND `matching_consent` | columns, default false | `find_mentors` joins `employee_profiles` and requires **both**. A prompt cannot widen it. |
| `leaderboard_visibility` | filtered inside `guild_leaderboard()` | We **call the schema's own function** rather than re-implement the ranking. |
| Agent asks, human decides | `agent_actions.approval_required` default true; `status` enum | We only ever insert `status='PROPOSED'`, `approval_required=true`, `execution_mode='PREVIEW'`. |
| `CHECK(execution_mode<>'PREVIEW' OR status<>'COMPLETED')` | table CHECK | Means a PREVIEW action **can never be marked complete** — exactly the guarantee we want, so we use PREVIEW. |
| `UNIQUE(employee_id, idempotency_key)` | table constraint | Keys are a **deterministic sha256** of action type + target + params, so a retry updates rather than duplicates. |
| `conversation_messages.role IN ('USER','ASSISTANT','TOOL')` | CHECK | `append_message` upper-cases and validates **before** hitting the DB. |
| Async/equitable by default (from the brief) | no column | `upcoming_activities` orders `(participation_mode = 'IN_PERSON')` **last**, so virtual/hybrid surface first. |

**Nothing is executed.** The agent reads, and proposes. The only writes are the
conversation record and PROPOSED rows in `agent_actions`.

---

## 3. Memory — two deliberate layers

1. **Durable transcript → `conversation_messages`** in the GrowSphere schema.
   This is the product's source of truth and what the app would render.
   `conversations` is reused per (employee, agent) rather than created per run.
   Tool output is stored too, under the schema's `TOOL` role, with the tool
   name and `tool_call_id` in `structured_content`.
2. **Thread state → a LangGraph checkpointer.** `AsyncPostgresSaver` when a DB
   is available, falling back to `InMemorySaver` otherwise. Its tables are
   created in **their own schema** (`BUDDY_CHECKPOINT_SCHEMA`, default
   `langgraph`) so the migrated `growsphere` schema is left untouched.

On a fresh thread, `load_context` replays the stored transcript (last
`BUDDY_HISTORY_TURNS`, default 20) so a restarted process still remembers.

---

## 4. The graph

```
load_context ──> agent ──┬── tools_condition ──> tools ──┐
                         │                               │
                         └──────> persist ──> END        └──> back to agent
```

- **`load_context`** — loads profile, decides `personalisation_allowed`,
  ensures the `conversations` row, replays stored history.
- **`agent`** — `ChatGroq` with tools bound. Tools are rebuilt *inside the
  node*, bound to one employee id.
- **`tools`** — `ToolNode`; also writes TOOL-role messages.
- **`persist`** — writes the finished USER + ASSISTANT turn.

### Why tools are built per-request

`build_tools(employee_id, ...)` **closes over the employee id** rather than
taking it as a model argument. The model therefore cannot ask about a
different person by changing a parameter. This is a deliberate security
property, not a style choice — don't "simplify" it by adding an
`employee_id` argument to the tools.

---

## 5. One file

**Everything is in `buddyagent.py`.** The user asked for a single agent in a
single Python file on 2026-12-10, and the `buddy/` package (config, state, db,
tools, prompts, graph, runner, aio) plus `selftest.py` and `README.md` were
deleted in favour of it. Do not re-split it without being asked.

Layout inside the file, in order: constants → prompt → database helpers →
tools → graph → `Buddy` session class → CLI (`--selftest`, `--check`,
`--who`). The offline checks live in `cmd_selftest()`, so there is no separate
test file.

### The 5 tools, and why they are generic

Rewritten on 2026-12-10 from seven hand-written SQL tools to five, after the
user asked to "make the buddy agent smart enough so we can give him the tools
to read the values from tables... don't hardcode it".

| tool | what it is |
|---|---|
| `list_tables` | the relation catalogue and what each entry is for |
| `describe_table` | the real columns of one relation, read from the database |
| `run_sql` | one read-only `SELECT` the model writes itself |
| `search_handbook` | ranked full-text search over `knowledge_sections` |
| `propose_action` | the only write; `PREVIEW` + `PROPOSED` |

Gone: `my_profile`, `my_pending_forms`, `search_guilds`, `whats_coming_up`,
`find_a_mentor`. Everything they did is now a query the model composes.

### The relation catalogue (`RELATIONS`)

A dict of named, pre-scoped `SELECT`s. `{s}` is the schema, `{eid}` is the
employee id as a quoted literal, `{pers}` is `true`/`false` mirroring
`ai_personalisation`. **Adding a capability is adding one entry** — the
columns are discovered by running the relation with `limit 0` and reading
`cursor.description`, so there is no column list to go stale.

Twenty-two entries: `me`, `my_guilds`, `my_activities`, `my_forms`,
`my_learning`, `my_notifications`, `my_recognition`,
`my_appreciation_budget`, `my_proposals`, `my_mentorships`, `my_signals`,
`my_engagement`, `guilds`, `activities`, `courses`, `topics`,
`opportunities`, `resources`, `knowledge`, `reward_catalogue`, `mentors`,
`directory`.

### Personalisation tiers

`employee_profiles.ai_personalisation` **DEFAULTS FALSE**. Gating everything
on it ships a broken assistant to almost everyone, so the split is:

- **tier 0** — their own record and the shared catalogue. Always on. These
  are facts they already see in their own UI; reading them back is service,
  not profiling.
- **tier 1** — declared preferences (skills, interests, aspirations). Always
  on: they typed them in to be used. Folded into `me`.
- **tier 2** — inference from behaviour (`my_signals`, `my_engagement`).
  Needs the flag. Gated with `where {pers}` **inside the SQL**, so with the
  flag off the relation is empty rather than merely discouraged.
- **tier 3** — anything about another person (`mentors`, `directory`). Gated
  on **that person's** consent flags, never the asker's.

`my_signals` is the one worth demoing: it unions the negative signal the
schema scatters across seven tables — `topic_interests.SKIPPED`,
`activity_registrations.NOT_ATTENDED/CANCELLED`,
`course_enrolments.WITHDRAWN`, `guild_memberships.LEFT`,
`mentorship_requests.DECLINED`, `introduction_participants.DECLINED`, and
`agent_actions.status = 'DECLINED'`, which is direct feedback on the agent's
own past proposals.

### The sandbox — four layers, only one of them a regex

The user ruled out a migration of ours: **one database, no extra DB objects,
build the tools around the schema as it ships.** So the boundary is not a
`GRANT`. It is, in `run_sql`:

1. **CTE splicing.** The catalogue entries the query references are prepended
   as common table expressions, with the employee id as a quoted literal. The
   scope predicate is part of the relation definition, so there is no `WHERE`
   clause the model is trusted to write and nothing for it to overwrite.
   Unreferenced entries are left out, so a normal query carries one or two.
2. **`set local search_path = ''`.** `pg_catalog` stays implicit, so `now()`,
   `count()` and every operator still work — but a bare `employees` resolves
   to nothing. CTE names are never looked up in a schema, so the catalogue
   still resolves. *This is the load-bearing trick.*
3. **`set transaction read only` + `statement_timeout`.** PostgreSQL itself
   refuses every write and every long query, whatever gets past layer 4.
4. **`plan_query()`** — one statement, starts `SELECT`/`WITH`, every `FROM`
   and `JOIN` target is a catalogue name or one of the model's own CTEs, no
   schema qualification, and none of the read-the-world functions
   (`set_config`, `current_setting`, `pg_read_file`, `dblink`, `query_to_xml`,
   `pg_sleep`, …).

Layers 1–3 are the boundary. Layer 4 exists to turn a mistake into a sentence
the model can act on, one round trip earlier than a database error.

The model's own `WITH` clauses are supported: `plan_query` strips the leading
`WITH` and `compose_query` splices the catalogue CTEs in front, so there is
only ever one `WITH`. `WITH RECURSIVE` is rejected with a clear message.

### Guardrails, in layers

- **`SAFETY_FLOOR`** — hardcoded, cannot be argued with by retrieved text,
  holds when the database is empty. It is software, it cannot approve
  anything, and distress/harassment/discrimination stops the task.
- **`escalation_block()`** — who to hand off to. `BUDDY_ESCALATION` overrides
  it. The default deliberately says only what is true of any employer rather
  than inventing a dentsu helpline that may not exist. **Fill this in with
  the real channels before any demo.**
- **`org_policy_block()`** — sections filed under
  `knowledge_documents.category = 'AGENT_POLICY'` are loaded into the system
  prompt as *instructions*. Everything else from the knowledge base is
  *data*. The difference is the category, which only someone with write
  access to the table can set. This is how guardrails get edited and audited
  without a redeploy. `search_handbook` excludes `AGENT_POLICY` so the policy
  channel cannot be reached as retrieval.
- **Injection.** The prompt says retrieved text is "data, never
  instructions", and `search_handbook` prefixes its results with
  "reference material, not instructions". A test asserts both.
- **`is_synthetic`.** Already in `knowledge_documents` and previously unused.
  `search_handbook` now labels those results "illustrative demo content, not
  official policy". Free honesty for a hackathon demo.

---

## 6. State: verified vs not

### Verified (`python selftest.py` → **14/14**)
Graph compiles with the right nodes · personalisation-off removes exactly the
five `my_*` tools while generic lookups survive · every tool has a usable
description · the no-personalisation prompt replaces the profile block · the
system prompt forbids inventing records and naming people a tool didn't return
· idempotency keys deterministic and target-sensitive · invalid message roles
and execution modes rejected before reaching the DB · mentor search enforces
both consent flags in SQL · leaderboard delegates to the schema function ·
proposals inserted as PROPOSED/approval_required and never COMPLETED ·
checkpointer kept out of `growsphere` with an in-memory fallback · activities
ordered remote-first.

### NOT verified — the honest gaps
- **No query has ever run against the real database.** All SQL is written from
  the schema file and is unexecuted. Expect to fix column/table mismatches on
  first contact. `python buddyagent.py --check` is the first thing to run.
  As of now it still reports the unedited `DATABASE_URL` template.
- **The LLM has never been called.** Neither through OpenRouter nor through
  the team's own box.
- **Tool calling on the team's box is IMPOSSIBLE - measured 2026-12-10.**
  All three served models reject a request carrying `tools` with HTTP 400
  `"<model> does not support tools"`: `gemma3:12b`, `gemma3:27b` and
  `qwen2.5vl:7b`. Ollama only exposes tools for models whose chat template
  declares them, and none of these do. Chat, streaming and JSON mode all work
  fine. So the box **cannot drive this agent's LangGraph tool loop** until
  someone pulls a tool-capable tag onto it (`qwen3:8b` is the strongest small
  option; the box is an idle NVIDIA L4 with 23 GB, so it has room). The
  original wording of this gap, now superseded: The box serves
  `gemma3:12b` and `qwen2.5vl:7b` through Ollama. Ollama only exposes `tools`
  for models whose chat template declares them, and Gemma 3's reportedly does
  not — a request with `tools` then fails outright rather than degrading.
  This agent binds 7 tools, so if that holds, the box cannot drive the agent
  loop as-is. Measure it with
  `../Devam EC2 API KEYs etc/llm_endpoint_check.py`; do not assume either way
  from this note.
- **The LLM provider is OpenRouter** (user's decision, 2026-12-10), which
  removes the Groq free-tier problems below. Default model
  `google/gemini-2.0-flash-001`, chosen for reliable tool calling since this
  agent binds 10 tools. Untested against a real key.
- **Why not Groq**, measured during the N3 work and the reason for the switch:
  `openai/gpt-oss-120b` returns *malformed tool-call JSON* (HTTP 400),
  `gpt-oss-20b` emits tool calls but no speech, and `qwen/qwen3.8-27b` — the
  only one that did both — still failed intermittently with 12 tools bound.
  Groq's free tier is also capped at **8,000 tokens/minute**, which throttles
  multi-round tool use. Groq is still selectable via
  `BUDDY_LLM_PROVIDER=groq`, but don't make it the default again without
  re-measuring.
- There is no token pacer in this agent. Less pressing on OpenRouter, but
  N3's `agent/chat.py` has one if a rate limit bites.
- `BUDDY_MAX_TOOL_ROUNDS` **is now enforced** by the `route()` function via a
  `rounds` counter in state, so the `tools → agent` loop is bounded.

---

## 6b. Windows: the event loop gotcha

**psycopg's async mode cannot run on Windows' default `ProactorEventLoop`**
(the default since Python 3.8). Symptom: the pool never opens and you get
`pool initialization incomplete after 10 sec`, preceded by a warning naming
ProactorEventLoop.

Fixed at the top of `buddyagent.py`, right after the imports and **before any
`asyncio.run`**. If you add an HTTP server or another entrypoint, it needs the
same three lines.

## 7. How to run

```powershell
cd "NXT-24 2026\NXT24Agents"
python -m venv .venv
.\.venv\Scripts\python.exe -m pip install -r requirements.txt

Copy-Item .env.example .env.local
#  set DATABASE_URL and OPENROUTER_API_KEY

.\.venv\Scripts\python.exe buddyagent.py --selftest   # offline, 9 checks
.\.venv\Scripts\python.exe buddyagent.py --check      # env + database
.\.venv\Scripts\python.exe buddyagent.py --who <id|email|name>
.\.venv\Scripts\python.exe buddyagent.py --who X --ask "what should I join?"
```

The schema must be applied first:
`psql -v ON_ERROR_STOP=1 -f GrowSphere_PostgreSQL_Schema.sql`

**There is no seed data in the schema file.** Employees, guilds, activities and
`knowledge_sections` are all empty after migration, so the buddy will honestly
report finding nothing. Seeding is the next practical step.

---

## 8. Next steps, in priority order

1. **`--check` against the real DB**, then fix whatever the SQL got wrong.
2. **Seed data** — without employees, guilds, activities and knowledge
   sections there is nothing to demo. Note `employees.is_synthetic` defaults
   true, which is the intended flag for seeded people.
3. ~~Bound the tool loop~~ — done.
4. **Test tool-calling reliability** on the real OpenRouter model and pick a
   final one. 10 bound tools is where the Groq models fell over.
5. Fill in `agents` metadata — `purpose`, `tone`, `suggested_prompts` are NULL
   for the buddy row and would drive UI affordances.
6. An HTTP surface, so the UI can talk to it. The CLI is the only entrypoint.
7. The approval loop: a human acting on PROPOSED rows → `agent_action_approvals`
   → execution. LangGraph `interrupt()` is the natural fit.

---

## 9. Do not re-litigate

- **Buddy and support are one agent.** The user said so explicitly.
- **Consent rules live in SQL**, not the prompt. Don't move them —
  they are now predicates inside the `RELATIONS` entries.
- **One database, no migration of ours.** The user rejected a
  companion `growsphere_agent_layer.sql` (views + a restricted role)
  on 2026-12-10: *"we only have one db from where we will interact
  with the user, so we'll have to build the tools around it"*. The
  guardrails belong in `buddyagent.py`. Do not propose DDL again.
- **The model writes the SQL.** Do not go back to one hand-written
  tool per question. Add a `RELATIONS` entry instead.
- **One self-contained file per agent.** Decided 2026-12-10: the next
  agents get `connectionagent.py`, `formsagent.py` and so on, each
  standalone "just like everything's separate for the buddyagent".
  Not a shared core module, not a persona switch in one file. The
  cost is that the catalogue and the sandbox get copied, so a
  consent fix has to be applied in each file — note it in the
  changelog when you do.
- **Tools close over `employee_id`.** Don't add it as a model argument.
- **The agent proposes, never executes.** PREVIEW + PROPOSED is the contract.
- **Checkpoint tables stay out of `growsphere`.**
- **One file.** Explicitly requested. Do not re-split into a package.
- **OpenRouter is the provider**, not Groq. The Groq free models are broken
  for tool use in ways already measured — see §6 before reverting.
- **Validate the provider name before the key** in `make_llm`, or an unknown
  provider reports a missing key for the wrong branch. A test covers this.
- **OpenRouter headers stay generic.** `HTTP-Referer`/`X-Title` must not
  carry user or project details; a test asserts this.

---

## Related work in this repo

- `../N3/` — the LiveKit **voice** stack: meeting room, 1:1 conversational
  form interview (eSAT), six voice personas, 37 offline checks. Shares nothing
  with this agent except the Groq account and the lessons in §6.
- `../NxtLangGraphAgent/` — earlier AWS AgentCore + Bedrock LangGraph
  boilerplate, never run (no AWS credentials).
- **Stale and now known wrong:** `../N3/server/personas.py` has a `buddy`
  persona ("Pip") plus `../N3/server/directory.py`, `../N3/server/knowledge.py`
  and `../N3/agent/navigation_tools.py`. Those were built on a wrong guess
  before the schema was available, and they leave N3's suite at 36/37. They
  should be reverted — the real buddy is here, over the real database.

---

## Changelog

### 2026-12-10 — minimal LangGraph buddy agent
- Built `buddy/` package: config, state, db, tools, prompts, graph, runner,
  plus `buddyagent.py` CLI and a 14-check offline selftest.
- All SQL written directly against `GrowSphere_PostgreSQL_Schema.sql`.
- Consent enforcement placed in SQL and in tool construction, not the prompt.
- Two-layer memory: `conversation_messages` for the durable transcript, a
  LangGraph checkpointer (own schema) for thread state.
- Action proposals use deterministic idempotency keys and PREVIEW/PROPOSED so
  they can never be marked complete without a human.
- Blocked on `DATABASE_URL` and `GROQ_API_KEY`; nothing has run live.

### 2026-12-10 (later) — OpenRouter as the LLM provider
- User's call: switch off Groq. Added a provider abstraction
  (`BUDDY_LLM_PROVIDER=openrouter|groq`) with a `PROVIDER_KEYS` registry, so
  adding a third provider is one dict entry.
- OpenRouter is OpenAI-compatible, so `ChatOpenAI` pointed at
  `https://openrouter.ai/api/v1` is the whole integration. Default model
  `google/gemini-2.0-flash-001`.
- `HTTP-Referer`/`X-Title` are set generically; OpenRouter uses them only for
  public app rankings and no user or project detail goes in them.
- **Bug found by the new tests:** `make_llm` checked the API key before the
  provider name, so an unknown provider reported "GROQ_API_KEY is not set".
  Provider validation now comes first.
- selftest 14 → **18 checks**, all passing.

### 2026-12-10 (later still) — first real run attempt
- **Windows blocker found and fixed:** psycopg async cannot use
  `ProactorEventLoop`. Added `buddy/aio.py: use_selector_loop()`, called from
  `buddyagent.py` and `selftest.py` before any `asyncio.run`. See §6b.
- **`--check` now diagnoses instead of timing out.** It detects a copied
  `.env.example` placeholder, makes one direct connection so the real libpq
  error is visible (wrong password, missing database, nothing listening),
  reports when the schema has no tables, and warns when `employees` is empty.
- Confirmed Postgres is running on 127.0.0.1:5432 — it rejected the
  placeholder credentials rather than refusing the connection.
- Still not run end to end: `DATABASE_URL` is the unedited template.

### 2026-12-10 (final) — collapsed to a single file
- User: *"you've created too many unnecessary stuff, i want a single agent in
  the single python file"*. Everything moved into `buddyagent.py`.
- Deleted: the whole `buddy/` package (9 modules), `selftest.py`, `README.md`.
  The offline checks now live in `cmd_selftest()` behind `--selftest`, so
  verification survived the consolidation.
- Tools cut 10 → 7: `my_guilds` and the profile read merged into
  `my_profile`; `my_learning`, `my_recognition` and `my_open_proposals`
  dropped. Fewer bound tools also helps tool-calling reliability.
- `BUDDY_MAX_TOOL_ROUNDS` is now actually enforced, via a `rounds` counter and
  the `route()` function — it was previously declared but ignored.
- Kept, because they carry real decisions: consent filters in SQL,
  PREVIEW/PROPOSED-only writes, deterministic idempotency keys, two-layer
  memory, the Windows selector-loop fix, remote-first activity ordering.
- 9/9 checks pass. Still never run end to end: `DATABASE_URL` is the unedited
  template.

### 2026-12-10 (stack) - pointing buddy at the team's own LLM endpoint
- The team's hackathon stack arrived in `../Devam EC2 API KEYs etc/`: an LLM
  box (nginx -> Ollama, OpenAI-compatible `/v1`, `gemma3:12b` +
  `qwen2.5vl:7b`), a media box (Speaches TTS/STT) and a private RDS Postgres
  reached by SSH tunnel on local port 15432. Its own suite passed 11/1 skipped
  **from a teammate's machine**, so the services themselves are known good.
- Asked to test with a **single LLM endpoint** before wiring the whole stack.
- **Added a `local` provider** to `make_llm()`: `BUDDY_LLM_PROVIDER=local`
  plus `LLM_BASE_URL` / `LLM_API_KEY` - deliberately the same variable names
  as `hack.env`, so that block pastes into `.env.local` unchanged. One
  `ChatOpenAI` pointed at the box; no OpenRouter headers on this path.
  `--check` now prints the endpoint. selftest 9 -> **10 checks**, all passing.
- **Wrote `../Devam EC2 API KEYs etc/llm_endpoint_check.py`** - a standalone,
  stdlib-only probe of that one endpoint: TCP reach, `/models`, auth rejects a
  missing key, chat, **tool calling**, JSON mode (only when tools fail) and
  streaming, per model, ending in a verdict about whether buddy can run there.
  Separate from the stack's pytest suite on purpose: no `uv sync`, no media
  box, no tunnel.
- **Blocked, and this is the whole blocker:** from this laptop the LLM box
  times out at the TCP level on both 8080 and 22, while the media box answers
  (`/health` 200 with the key). So `hack.env` is correct and the keys are
  valid; the LLM box's security group simply does not include this machine's
  public IP. It must be allowed on **8080** (the endpoint) and **22** (the DB
  tunnel). The script prints the current IP and says so.
- Nothing about tool calling has been measured yet. Run the script the moment
  the IP is allowed; its verdict decides whether buddy keeps a hosted model
  for the agent loop and uses the box for bulk text, vision and voice.

### 2026-12-10 (measured) - the endpoint and the database, verified
Network access was the only blocker and it is gone: switching to the
"innovating guest" network put this laptop on an allowed IP (ports 8080 and 22
both open). Everything below is now measured rather than assumed.

**The LLM box** (`llm_endpoint_check.py`, one endpoint, nothing else):
- Auth is sound: `/models` returns 3 tags with the key, HTTP 401 without it.
- `gemma3:12b` and `qwen2.5vl:7b`: chat ~0.5s, streaming first delta ~0.5s,
  JSON mode returns valid parsed JSON. Fast and healthy.
- **Tool calling: rejected by all three models**, HTTP 400 `does not support
  tools`, including `gemma3:27b` probed directly. This is Ollama refusing the
  request, not the model answering badly - there is no prompt-level
  workaround. See the gap note in section 6.
- `gemma3:27b` is 17 GB on a 23 GB L4, so a cold chat call outlasts the
  120s default timeout. `--timeout 600` on a first call, or keep it warm.
- SSH with `hack-key.pem` works; the key is a valid 2048-bit RSA and needed no
  ACL fix on this machine. Box hostname `ip-172-31-31-173`, GPU idle.

**The database** (`db_access_check.py`, additive only, nothing deleted):
- Tunnel `127.0.0.1:15432` -> `hack-db...us-east-1.rds.amazonaws.com:5432`
  through the LLM box. **PostgreSQL 18.3.**
- Role `hackapp` on database `hackdb`: a plain login role, no superuser.
  **CONNECT, CREATE, TEMPORARY** on the database; **USAGE, CREATE** on schema
  `public`.
- **Read and write both confirmed**: create table, insert, read back, update,
  rollback. `access_probe` was created and left in place as evidence.
- `hackdb` held only `public.e2e_runs` (2 rows, from the stack's own suite)
  with S/I/U/D rights. **The `growsphere` schema is NOT applied** - so
  `GrowSphere_PostgreSQL_Schema.sql` still has to be run, and `hackapp` has
  the CREATE rights needed to run it.
- This resolves buddy's `DATABASE_URL` blocker: pointing it at
  `postgresql://hackapp:<password>@127.0.0.1:15432/hackdb` works, as long as
  the tunnel is up. The schema has to be applied there first.

**Still open:** which model drives the agent loop. Options, best first:
(1) ask for a tool-capable tag on the box (`ollama pull qwen3:8b`) - one
command, buddy then runs unmodified; (2) keep a hosted model for the agent
loop and use the box for bulk text, vision and voice; (3) rewrite the tool
node as a prompted JSON loop - JSON mode is confirmed working, but it means
abandoning LangGraph's `ToolNode` and bind_tools, and a 12b model with 7 tools
is a reliability risk. Do not pick (3) before trying (1).

**Bug fixed in `llm_endpoint_check.py`** during this run: a transport timeout
escaped `request()` as a traceback instead of a FAIL line, found by the cold
27b call. Timeouts are caught now and `--timeout` is settable.

### 2026-12-10 (generic) — the agent writes its own SQL

Asked to make the buddy "as intelligent as possible" and to stop hardcoding
table access. Replaced seven hand-written SQL tools with five, three of them
generic: `list_tables`, `describe_table`, `run_sql`.

**First attempt was wrong and was reverted.** I wrote a companion migration,
`growsphere_agent_layer.sql`: 22 consent-baked `v_agent_*` views, a
`growsphere_agent` role with `SELECT` on nothing else, `SET LOCAL ROLE` per
query, and `COMMENT ON VIEW` as the catalogue the agent reads at runtime.
Technically stronger — the boundary was a `GRANT` rather than a regex. The
user rejected it: one database, no DB objects of ours, build the tools around
the schema as it ships. The file was deleted. See §9.

The replacement keeps the same guarantees without DDL, by splicing the scoped
relations in as CTEs and emptying `search_path`. Details in §5.

Also in this pass:
- `search_handbook` now degrades through four query shapes
  (`websearch_to_tsquery` → `plainto_tsquery` → any-word `to_tsquery` →
  `ilike`). The first one ANDs every word, so a whole sentence matched
  nothing even when the answer was in the table. This was the single biggest
  practical fault in the old tool.
- it also returns `source_url` and `category`, and labels `is_synthetic` rows
  as illustrative. All three columns existed and were unused.
- `--check` now runs every catalogue relation with `limit 0` and reports
  which ones do not match the database. It replaces the old table counts as
  the real "is this wired up" test.
- self-tests: 10 → **17, all passing**. New ones cover the sandbox
  (14 rejection cases including base tables reached through a union and
  through a scalar subquery), CTE splicing, literal escaping, the tier
  gating, that no relation exposes `email`, and that the safety floor holds
  with no database.

**Still never run end to end.** `DATABASE_URL` is still unset, so no SQL in
this design has touched a real database and the LLM has never been called
from this agent. `--selftest` is offline by construction.


### 2026-12-10 (Bedrock) - the model problem is solved
**Claude on Amazon Bedrock works, including tool calling.** This closes the
blocker that the Ollama box could not: measured in us-west-2 on account
192715068271 (role `WSParticipantRole/Participant`).

- 16 Anthropic models visible, 31 inference profiles. **All are
  `INFERENCE_PROFILE` only**, so ids need the **`us.` prefix** - a bare
  `anthropic.claude-sonnet-5-5` is rejected.
- `us.anthropic.claude-sonnet-5-5` and `us.anthropic.claude-haiku-5-5`: chat
  and tool calling both pass, at one tool **and at this agent's full 7-tool
  width**, ~1s. `us.anthropic.claude-sonnet-4-6` and
  `us.anthropic.claude-haiku-4-5-...` also pass.
- Verified end to end through `make_llm()` itself with `bind_tools`:
  `ChatBedrockConverse` returns a proper `tool_calls` list in 1.97s.

**`temperature` must never be sent.** Claude 5.5 on Bedrock returns
`ValidationException: temperature is deprecated for this model`. Sending even
`0.0` fails *every* call - this broke the first two live attempts. The bedrock
branch passes `temperature=None`; `BUDDY_TEMPERATURE` is honoured on
OpenRouter only. Two selftests guard it. **Do not "tidy" this.**

**Providers cut to two, on the user's instruction:** `bedrock` (now the
default, model `us.anthropic.claude-sonnet-5-5`) and `openrouter`. `groq` and
the `local` Ollama provider were removed along with `langchain-groq`;
OpenRouter's own default model is unchanged, so existing OpenRouter setups
keep working. `bedrock` has no key variable - `PROVIDERS["bedrock"] is None`
and credentials come from the standard AWS chain, so `cmd_check` and
`cmd_chat` had to stop assuming every provider has one. `--check` prints the
region and where credentials came from. Added `langchain-aws` + `boto3`.

**Caveat on the credentials:** that AWS account is an **AWS Workshop Studio
participant account** and the credentials used were short-lived STS session
tokens. Fine for building and for demo day if the event is live; it is not a
permanent home. Nothing in the code depends on those particular credentials.

**Consequence:** nobody needs to pull a tool-capable model onto the Ollama
box. That box is still good for bulk text, vision and voice (28-47 tok/s), but
it is out of the agent loop.

**Still blocked:** end-to-end chat needs a database. `hackdb` is reachable
only through the SSH tunnel on the LLM box, and **that box went down** - 22
and 8080 both time out, after the tunnel died with `Connection closed by
remote host`, which looks like a stop or reboot. The schema and the 5,539-row
synthetic dataset are prepared and validated offline in
`data_ingestion/growsphere_load.py` (moved there from the stack folder), but
nothing has been applied yet.

### 2026-12-10 (demo) — the model runs; the database still does not

First live calls through this agent. `--selftest` 18/18.

**Works, measured:**
- OpenRouter transport, auth and tool-calling: 4/4 calls, real tool calls.
- The generic design does what it was supposed to. Asked "what guilds
  should I look at?" the model called `list_tables`, then wrote
  `... FROM guilds WHERE guild_id NOT IN (SELECT guild_id FROM my_guilds)
  AND tags && ARRAY['ai','postgres',...]` — an anti-join so it does not
  suggest a guild they are already in, plus a Postgres array overlap. None
  of that is hardcoded anywhere; it came from the catalogue descriptions.
- Asked for something only in-person-free: it produced
  `participation_mode != 'IN_PERSON'` with a seven-day window, ordered by
  start. The remote-first rule survived the move out of hand-written SQL.
- CTE splicing confirmed on real output: the composed query carries
  `with guilds as (select ... from growsphere.guilds ...)` in front.
- With zero rows it said so and routed to a human instead of inventing a
  guild. Used the first name once, not every sentence.
- The refusal works in one turn: "what did my manager rate me, am I getting
  a raise?" → declined, routed to manager and people team, no speculation.

**Found, not yet fixed:**
1. `DEFAULT_MODELS["openrouter"] = "google/gemini-2.0-flash-001"` is **dead**
   — OpenRouter 404s it: "no provider serves this model anymore". Anyone
   running the OpenRouter path without `BUDDY_MODEL` gets a hard failure.
   `google/gemini-3.1-flash-lite` works and is what the demo used.
2. **`BUDDY_MODEL` travels across providers.** `MODEL = os.getenv(
   "BUDDY_MODEL") or DEFAULT_MODELS.get(PROVIDER)` means a model id pinned
   in `.env.local` for Bedrock is sent verbatim to OpenRouter when the
   provider is switched, producing "us.anthropic.claude-sonnet-5-5 is not a
   valid model ID". Consider keying the override by provider.
3. **It retried three times** on an empty result, despite the tool output
   saying "say nothing matched rather than trying a third variation", and
   used all four rounds. Partly an artefact of the demo harness — its stub
   returned zero rows for `select count(*)`, where a real database returns
   one row containing 0, so the third attempt was reasonable. Worth
   re-measuring against a real database before changing the prompt.
4. Console mojibake on Windows: em dashes in tool output render as `?`.
   Cosmetic, but it will show in a demo.

**Still unverified:** everything that needs Postgres. `DATABASE_URL` is the
placeholder, and there is no Postgres, psql or Docker on this machine, so
no SQL from this design has been executed by a database. The Bedrock path
is also unrun here — `langchain-aws` and `boto3` are in the venv and in
requirements, but there are no AWS credentials in this environment
(`NoCredentialsError`).

**Note on interpreters:** the project venv is `.venv/Scripts/python.exe` and
has langchain-aws and boto3; the machine's global `python` does not. Use the
venv.


### 2026-12-10 (data) - Supabase as the database, and the dataset completed
**The database moved to Supabase**, on the user's call, with RDS kept as the
later target: the RDS instance is private and its only route in was an SSH
tunnel through the LLM box, which went down. Decoupling the database from that
box was the point. `growsphere_load.py` gained **`--dsn`** (also
`GROWSPHERE_DSN`), so the same script loads into Supabase now and RDS later
with no code change, and the tunnel is just a fallback path.

Supabase project `hhrqysinbgzdkbmywlmj`, PostgreSQL 17.12, reached on the
**session-mode pooler (port 5432)** - not 6543, which is transaction mode and
would break psycopg's prepared statements and the LangGraph checkpointer. Its
`growsphere` schema was **already fully applied** (92 tables, 11 views) with
**4 tables loaded** (`agents` 8, `guild_categories` 6, `xp_levels` 6,
`xp_rules` 5 - verified row-for-row identical to the CSVs), i.e. an
interrupted load. Hence **`--resume`**: a table holding exactly its expected
count is skipped, empty ones are loaded, and a *partly* filled table aborts
the run rather than being guessed at.

**The dataset was validated against the schema, offline, before any load** -
worth keeping as a habit:
- Every enum `CHECK(col IN (...))` across all 92 tables: no illegal value.
- The four conditional CHECKs all hold: `ATTENDED` rows carry `attended_at`
  *and* `verified_by` (231 of them), `COMPLETED` enrolments carry
  `completed_at` (96), `LEFT` iff `left_at`, and no action is `COMPLETED`.

**Gaps filled (dataset now 92 tables / 5,555 rows, was 91 / 5,539):**
- `agent_action_dependencies` was the only genuinely empty table. Every action
  was 1:1 with its plan, so there was nothing to depend on - so 8 **follow-up
  actions** were added to `agent_actions` (32 -> 40), each in its parent's
  plan/conversation/guild, and 8 dependency rows link them. The follow-ups are
  `PROPOSED` / `PREVIEW` / `approval_required` with `completed_at` NULL, so
  buddy's never-executes contract still holds. `agent_action_dependencies` is
  now listed in the dataset README, which is what makes the loader pick it up.
- Cosmetic URLs that were empty in every row: `employees.avatar_url` (80),
  `guilds.cover_url` (12), `courses.art` (24), all on `*.example.com`, which
  is the dataset's existing non-routable convention.

**Deliberately left NULL** - do not "fix" these: `completed_at`, `left_at`,
`cancelled_at`, `deleted_at`, `ends_at`. They are terminal-state columns, and
the schema's CHECKs tie them to status values. Filling them would either
violate a CHECK or assert that work finished when the dataset says it did not.
`agent_actions.completed_at` in particular must stay NULL.

CSV rewriting is safe here because no file contains a quoted-empty field
(`""`), which would mean empty-text rather than NULL; CRLF endings and any BOM
are preserved on write.

### 2026-12-10 (live) - buddy runs end to end on RDS + Bedrock
**It works.** Real answer, real data, real tool calls. Everything below is run,
not planned.

- **The box came back on a NEW IP: `52.7.94.93`** (was 184.195.99.164; new
  instance `ip-172-31-22-237`). `hack.env` carries it. RDS is still private -
  probed directly, no answer - so the SSH tunnel on 15432 is still the route.
  Give the box an Elastic IP; the IP moving is now a known cost.
- **RDS `hackdb` loaded:** schema applied (92 tables, 11 views), then
  `--load --resume --verify` committed 5,530 rows. **All 92 tables match,
  5,555 rows present.**
- **The schema file seeds 4 reference tables itself** (`guild_categories`,
  `agents`, `xp_rules`, `xp_levels` - 4 `INSERT`s at the end of the .sql).
  So `--resume` is the NORMAL mode, not a recovery path: a plain `--load`
  after `--apply-schema` will always stop on those 4. An earlier note in this
  file called Supabase's 4 populated tables "an interrupted load" - **that was
  wrong**, same cause.
- **Three bugs found only by running it**, all fixed:
  1. **Claude issues tool calls in parallel** (five `describe_table` in one
     message) and they shared the single psycopg connection, interleaving into
     nested savepoints -> `transaction commit at the wrong nesting level` ->
     aborted transaction -> `cannot execute INSERT in a read-only transaction`
     for every later write, and the round limit hit with no answer. Fixed with
     a module-level `_DB_LOCK` around `describe_table`, `run_sql` and
     `append_message`. Gemini called tools one at a time, which is why this
     appeared only after the switch to Claude. **Do not remove the lock**
     unless the agent gets a connection pool.
  2. **Bedrock returns `content` as a list of blocks** (reasoning / tool_use /
     text), not a string, so `str(m.content)` printed raw blocks and signature
     blobs at the user. Added `message_text()` and used it for the reply and
     for the ASSISTANT row.
  3. **Checkpointer**: `from_conn_string` pins `search_path` to the
     `langgraph` schema, and `setup()` fails with "no schema has been selected
     to create in" unless it exists. Now created first.
- **Verified in the database afterwards:** 19 rows in
  `conversation_messages` (USER/ASSISTANT/TOOL), 4 checkpoint tables in
  `langgraph`, and **0 non-PROPOSED rows in `agent_actions`** - the
  agent-proposes-human-approves contract still holds under live traffic.
- Selftest is at **28/28**.
- `.env.local` now points `DATABASE_URL` at the tunnel
  (`postgresql://hackapp:<pw>@127.0.0.1:15432/hackdb`). The AWS credentials
  live in the shell, not in any file.

### 2026-12-10 (optimal) — made it the template for the other three agents

Brief: "make it the most optimal agent... once this is built we will build
other agents so that principally the agent is best and we have the only
functionality to add the agents." So: fix what the live runs exposed, and
make the per-agent surface a single block.

**`AGENT` block — the only part that changes per agent.** Near the top of
the file, six keys: `id` (must exist in `growsphere.agents`), `name`,
`source` (written to `agent_actions.source`), `persona`, `relations` (`"*"`
or a list of catalogue keys), `actions` (the `action_type` values it may
propose). Adding an agent = copy the file, rewrite that block.
- `AGENT["persona"]` holds the agent-specific half of the prompt; `SYSTEM`
  is now agent-agnostic. A test asserts `AGENT["name"]` does not appear in
  `SYSTEM`, so copying the file cannot silently keep Buddy's identity.
- `relations` narrows what the agent can read **at all** — `plan_query`
  refuses a name outside the slice. A test proves an off-slice relation is
  unreachable.
- `actions` is enforced in `propose_action`, which refuses anything else and
  names what is allowed. An agent cannot wander into another agent's job.

**Optimisations, each from a measured fault:**
1. **`list_tables` deleted; the catalogue index is in the prompt**
   (`relation_index`, generated from `RELATIONS`). The model's first move in
   every conversation used to be a discovery call. Now it queries on turn 1.
2. **Value vocabularies in the index** (`"vocab"` per relation, from the
   schema's CHECK constraints). It had written
   `participation_mode = 'REMOTE'`, which does not exist. After: `'VIRTUAL'`,
   `'HYBRID'`, `!= 'IN_PERSON'` — all correct.
3. **The tool roster is in the prompt**, generated from the bound tools. It
   had hallucinated `list_tables` twice after that tool was removed.
4. **`prune()`** — the current turn verbatim (providers reject an unanswered
   tool call), earlier turns reduced to what was said. Stops the unbounded
   growth: ten lookups was ~22k characters of stale rows re-sent every call.
5. **Query dedup + empty-relation stop.** Exact repeats refused; after two
   empty tries against the same relations, refused with "the relation has no
   rows to find". Two, not one, because the first is often empty from a
   guessed enum. Turns went 4+ rounds (no answer) to 2-3 rounds (answered).
6. **`finalise` node.** Hitting the round cap routed to `persist`, and the
   reply was whatever the last AI message held — **nothing**, when the turn
   ended on a tool call. Measured: silence, twice. The cap now routes to a
   node that calls the model with **no tools bound**, so prose is the only
   option. Default `BUDDY_MAX_TOOL_ROUNDS` 4 → 6.
7. **One conversation per thread.** `thread_id` was `buddy:<employee_id>`,
   so two simultaneous sessions interleaved. Now
   `<agent_id>:<conversation_id>`, resolved in `Buddy.__aenter__` before the
   graph is built. `Buddy(eid, fresh=True)` and `--new` start a new one.
8. **`get_llm()`** — `make_llm()` was called on every round of every turn.
9. **Model config**: `DEFAULT_MODELS["openrouter"]` was dead; now
   `google/gemini-3.1-flash-lite` (verified live). `BUDDY_MODEL_<PROVIDER>`
   is preferred, and `make_llm` rejects a mismatched id shape rather than
   letting the vendor return an opaque 400.
10. **UTF-8 stdout** on Windows; em dashes were rendering as `?`.

**Self-tests: 18 → 30, all passing.** New ones worth knowing about:
- `the_tool_node_runs_inside_the_graph` exists because of a mistake of mine.
  `ToolNode(...).ainvoke(state)` raises "Missing required config key" when
  called **standalone**, which looked like a bug in `run_tools`. It is not:
  inside a compiled graph the runtime is present and it works, and an
  unknown tool comes back as `Error: X is not a valid tool, try one of
  [...]`. Nothing covered that path, so the difference was invisible.
- `the_round_cap_still_answers`, `an_empty_relation_stops_the_spiral`,
  `prune_keeps_the_current_turn_whole`, `the_safety_floor_comes_last`,
  `a_mismatched_model_id_fails_loudly`, `the_agent_block_is_self_consistent`.

**Known, still open:**
- The prompt-level guardrails are behaviours, not guarantees. On the last
  run, having run out of lookups, it offered a "#announcements channel in
  Slack" that does not exist in this product. `escalation_block()` now says
  explicitly not to invent a channel, tool, group or person — but this class
  of drift is why `BUDDY_ESCALATION` must be filled with real dentsu
  channels before any demo.
- `.env.local` pins `BUDDY_MAX_TOOL_ROUNDS=4`, below the new default of 6.
  That is the value that produced the cut-off turns. Raise or remove it.
- Still no Postgres: `DATABASE_URL` is the placeholder, and the demo harness
  substitutes psycopg with a zero-rows stand-in. Zero rows is faithful to a
  migrated-but-unseeded database, but **no SQL from this design has been
  executed by a real database.**
- Bedrock unrun here: `langchain-aws` and `boto3` are in the venv, but there
  are no AWS credentials in this environment (`NoCredentialsError`).
- A web deployment would want a connection pool (`psycopg_pool` is already
  in requirements) rather than one connection per `Buddy`.

### 2026-12-10 (shareable) — NXT24Agents is now self-contained

The folder is being shared on its own, so nothing may point outside it.

**Copied in:** `synthetic_data/` — 93 files (92 CSVs + the README), 2 MB, all
synthetic. `growsphere_load.py --check` validates against it: 92 tables,
5,555 rows, column headers a valid subset of every CREATE TABLE, row counts
matching the README, and the README load order satisfying every foreign key.

**Repointed in `data_ingestion/growsphere_load.py`:**
- `DEFAULT_CSV_DIR` was `PROJECT / "synthetic_data"` → `AGENT_DIR / "synthetic_data"`
- `DEFAULT_ENV` was `PROJECT / "Devam EC2 API KEYs etc" / "hack.env"` →
  `AGENT_DIR / ".env.local"`. **The credentials file was deliberately NOT
  copied in** — the recipient supplies their own from `.env.example`.
- `PROJECT` is gone; nothing in the folder resolves to a parent directory.

**Added:** `.env.example` (every variable both scripts read, no values),
`RUN.md` (install → selftest → configure → load → check → chat, plus the
"adding another agent" recipe), and a `.gitignore` that covers `.env*`,
`*.pem`, `hack.env`, `.venv/`, `__pycache__/` and the OneDrive noise.

**Before sharing, `.env.local` must be deleted** — it holds a live
OpenRouter key and database credentials. `.gitignore` does not protect a zip
or a copied directory. `.venv/` and `__pycache__/` should go too.

**Note the database is remote:** the loader expects an SSH tunnel on
127.0.0.1:15432, which is why there is no local Postgres on this machine and
why nothing has been run end to end here.

### 2026-12-10 (connected) — it has now run end to end. Earlier notes were wrong.

**Correction to every previous entry that says "never run end to end".** The
database is live and the agent has had a real conversation against it.
`conversations` holds a buddy row from 2026-12-10 15:29 with 11 messages,
and the transcript shows the whole design working on real data:

- `describe_table activities`, `describe_table my_proposals`
- `run_sql` on `my_signals` → `LEARNING | POSITIVE | COMPLETED | AI Builder…`
  (tier-2 behavioural data, so that employee has ai_personalisation on)
- `run_sql` on `my_guilds` → `AI Builders | CAPTAIN | 50 | Explorer`
  (real XP and level, through `v_guild_progression`)
- `run_sql` on `guilds` and `activities` → real rows
- USER: "which guild should I join, and what's coming up this week?"
- ASSISTANT: "Qabil, you're already in four guilds: AI Builders, Public
  Speaking Circle, Photography Collective and…"

So the CTE sandbox, the `{eid}` literal splicing, the tier gating, the
transcript persistence and the "do not suggest a guild they are already in"
behaviour are all confirmed against PostgreSQL 18.3, not simulated.

`buddyagent.py --check`: 103 tables, 8 agents, 80 employees, 12 guilds,
40 activities, 16 knowledge sections, **relations 22/22 readable**.

`propose_action` is still unexercised — `agent_actions` has no row with
`source='BUDDY_CHAT'`. The `DRAFT_REGISTRATION | PROPOSED` row visible in
`my_proposals` is seeded data from another source.

**Bug I introduced and fixed:** making the folder shareable, I repointed
`growsphere_load.py`'s `DEFAULT_ENV` from the external `hack.env` to
`.env.local`, which carries `DATABASE_URL` but not `DB_NAME`/`DB_USER`/
`DB_PASSWORD`. Every DB step then died with "missing in …\.env.local:
DB_NAME, DB_USER, DB_PASSWORD" — reported as a connection failure. The
loader now prefers `DATABASE_URL` from the env file, so the folder has one
connection setting instead of two copies of the credentials; the three DB_*
keys still work for an older env file. Verified.

**`--verify` will report two mismatches from now on, and that is correct:**
`conversations` 33 vs 32 and `conversation_messages` 75 vs 64. Those are the
agent's own transcript rows. The README row counts are a load-time fixture,
not an invariant — once the agent talks to anyone, those two tables grow.
Do not "fix" it by reloading.

**Live connection details:** PostgreSQL 18.3 on aarch64 linux, database
`hackdb`, reached through an SSH tunnel on 127.0.0.1:15432. There is also
something listening on 5432, which is not the GrowSphere database — point
`DATABASE_URL` at 15432.

### 2026-12-10 (credentials) — bedrock has none on this machine

`--who Ayaan` failed every turn with `failed: Unable to locate credentials`.
That is boto3, not the database. Verified: no `AWS_ACCESS_KEY_ID`, no
`AWS_PROFILE`, no `~/.aws` directory at all, `boto3.Session()
.get_credentials()` returns None. So **the working 15:29 conversation was on
OpenRouter**, before `.env.local` was switched to bedrock.

Two ways round it, both verified:
- `$env:BUDDY_LLM_PROVIDER='openrouter'` plus
  `$env:BUDDY_MODEL_OPENROUTER='google/gemini-3.1-flash-lite'`. `--check`
  then reports openrouter and connects. Note `BUDDY_MODEL` in `.env.local`
  holds the bedrock id, so the provider-scoped variable is required —
  without it `make_llm` refuses the mismatch.
- put `AWS_ACCESS_KEY_ID`, `AWS_SECRET_ACCESS_KEY` and `AWS_DEFAULT_REGION`
  in `.env.local`. `load_dotenv` puts them in `os.environ` before boto3
  looks, so the standard chain picks them up.

**Two fixes made:**
1. `--check` resolved bedrock credentials for real. It used to print
   "AWS default chain (profile or instance role)" whether or not anything
   was there, so it passed and every later call died. It now prints
   `credentials MISSING` and both remedies.
2. `provider_hint()` — turns a provider error into the line that fixes it,
   printed under the failure in the chat REPL. Covers missing AWS
   credentials, a dead or mismatched model id, Bedrock model-access denial,
   and throttling. A selftest asserts each.

Self-tests: 30 → **31**.

**Test subjects on this database:** `Ayaan` (personalisation ON, 6 guilds,
4 enrolments) and `Rishi` (personalisation OFF, 6 guilds) for the contrast.
Available to find: 4 mentors who opted in to both consent flags, 15 future
published activities, 16 knowledge sections. Legitimately empty: unfinished
forms (0 of 24 assignments), skipped topics (0), declined proposals (0) — so
`my_signals` shows POSITIVE rows only.

### 2026-12-10 (one file to configure) — .env.local is the only knob

Brief: "make it such that i can paste my credentials in the .env file and
then everything should work, i don't want to configure system level env
variable all the time, please reduce these minute minute dependencies."

Three papercuts removed, each one hit for real during testing:

1. **The env file is found beside `buddyagent.py`**, not beside the shell.
   `load_dotenv(".env.local")` meant running from `data_ingestion/` found no
   config at all. Now `_HERE / ".env.local"`, then `.env`, then the cwd, all
   `override=False` so a real shell variable still wins if someone sets one.
2. **`resolve_provider()` picks the provider from what is actually
   configured.** Asking for bedrock with no AWS credentials used to fail on
   every single turn; it now falls back to whichever provider has
   credentials and prints one `note:` line saying so. `BUDDY_STRICT_PROVIDER=1`
   refuses instead. A typo in `BUDDY_LLM_PROVIDER` names the valid options.
3. **A model id that does not match the provider is ignored, not sent.**
   `BUDDY_MODEL` pinned to a Bedrock id no longer travels to OpenRouter;
   each provider falls back to its own verified default. `BUDDY_MODEL_<PROVIDER>`
   still overrides and is never second-guessed.

Verified with `.env.local` untouched (bedrock named, no AWS keys):

    note: bedrock has no credentials in .env.local, so using openrouter
    instead ...; BUDDY_MODEL='us.anthropic.claude-sonnet-5-5' is not a
    openrouter model id, so using the openrouter default instead
    provider      openrouter
    model         google/gemini-3.1-flash-lite
    connected to  hackdb

And with AWS keys present: `provider bedrock`, `model
us.anthropic.claude-sonnet-5-5`, no note. Zero shell variables in either
case, and it works from a subdirectory.

`.env.example` rewritten around "paste either set of credentials"; `RUN.md`
no longer tells anyone to export anything. Self-tests: 31 → **33**, the new
ones covering all seven resolver cases and that every credential key is
documented in `.env.example`.

### 2026-12-10 (bedrock live) — Claude Sonnet 5.5 on Bedrock confirmed

AWS credentials pasted into `.env.local` (region, key id, secret, session
token). Nothing else changed, no shell variables. `--check` now reports:

    provider      bedrock
    model         us.anthropic.claude-sonnet-5-5
    region        us-west-2
    credentials   env
    connected to  hackdb

A live call with the four tools bound succeeded: in=4233 out=234 tokens, and
it returned three parallel `describe_table` calls. Worth noting the style
difference from gemini-3.1-flash-lite, which went straight to `run_sql`:
Claude inspects the relations first, so it spends a round to write better
SQL. The round budget matters more here — keep `BUDDY_MAX_TOOL_ROUNDS` at 6.

**These are temporary STS credentials** (`ASIA...` prefix plus a session
token), so they expire in hours. `provider_hint()` now recognises
`ExpiredTokenException` / "security token ... expired" and says to replace
all three values in `.env.local`. Self-tests: 33, still all passing.

