# GrowSphere Buddy Agent — how to run it

Self-contained. Everything it needs is in this folder.

```
buddyagent.py                      the agent — one file, no local imports
GrowSphere_PostgreSQL_Schema.sql   the schema it reads
synthetic_data/                    93 CSVs + README_GrowSphere_CSV.txt
data_ingestion/growsphere_load.py  applies the schema and loads the CSVs
requirements.txt
.env.example                       copy to .env.local and fill in
memory.md                          design decisions and changelog
```

## 1. Install

```powershell
python -m venv .venv
.\.venv\Scripts\python.exe -m pip install -r requirements.txt
```

## 2. Check it works, before any database

```powershell
.\.venv\Scripts\python.exe buddyagent.py --selftest
```

30 checks. No database, no API key, no network. If this fails, nothing else
will work.

## 3. Configure

```powershell
copy .env.example .env.local
```

Then edit `.env.local`:

- **`DATABASE_URL`** — the database you will apply the schema to.
- **model** — paste credentials for *either* provider and that is all.
  `AWS_ACCESS_KEY_ID` + `AWS_SECRET_ACCESS_KEY` for Bedrock, or
  `OPENROUTER_API_KEY` for OpenRouter. Whichever has credentials is used; if
  the one you named has none, the other is used with a warning. You do not
  need to name a provider or a model, and nothing needs exporting at the
  shell.

## 4. Create the database

```powershell
# schema only
psql <conn> -v ON_ERROR_STOP=1 -f GrowSphere_PostgreSQL_Schema.sql
```

Or use the loader, which also loads the synthetic dataset. Each step is a
separate flag so you can inspect between them:

```powershell
cd data_ingestion
..\.venv\Scripts\python.exe growsphere_load.py --check          # no DB
..\.venv\Scripts\python.exe growsphere_load.py --apply-schema
..\.venv\Scripts\python.exe growsphere_load.py --load
..\.venv\Scripts\python.exe growsphere_load.py --verify
cd ..
```

`--load` runs as one transaction and refuses to start if any target table
already has rows, so it cannot double-load. Nothing in it drops, deletes or
truncates.

The schema alone seeds no employees, guilds or activities — so without
step 4's `--load` the agent will truthfully find nothing.

## 5. Verify the wiring

```powershell
.\.venv\Scripts\python.exe buddyagent.py --check
```

Prints the provider, the model, the table counts, and runs **every one of
the 22 catalogue relations** against your database with `limit 0`. You want
`relations    22/22 readable`. Anything less names the relation and shows
Postgres's own error.

## 6. Talk to it

```powershell
# interactive — --who takes an id, an email or a partial name
.\.venv\Scripts\python.exe buddyagent.py --who <employee>

# one question and exit; -v shows the SQL the model writes
.\.venv\Scripts\python.exe buddyagent.py --who <employee> --ask "what guilds should I look at?" -v

# start a fresh conversation instead of continuing the last one
.\.venv\Scripts\python.exe buddyagent.py --who <employee> --new
```

With `-v` the line worth watching is:

```
INFO  run_sql ok, 2 rows, relations ['guilds', 'my_guilds']
```

That is the model having written its own SQL and been scoped by the sandbox.

## From your own code

```python
from buddyagent import Buddy

async with Buddy(employee_id) as buddy:
    out = await buddy.ask("what guilds should I look at?")
    # {"reply": str, "used_tools": [...], "proposed": [...],
    #  "personalised": bool}
```

`proposed` is what you would render as an approval card. The agent never
executes anything: proposals are written `PREVIEW` + `PROPOSED`, and the
schema's CHECK constraint makes it impossible for them to reach `COMPLETED`
without a human.

## Adding another agent

Copy `buddyagent.py` and rewrite the `AGENT` block near the top — six
values: `id`, `name`, `source`, `persona`, `relations`, `actions`. Three of
them are enforced, not documentation: `relations` limits what the agent can
read at all, `actions` limits what it can propose, and a self-test asserts
the shared prompt never names the agent. Everything below that block is
machinery every agent should share.

## Before you share this folder

**Delete `.env.local`.** It holds a live API key and database credentials.
`.gitignore` covers it, but a zip or a copied directory will not.

Also drop `.venv/` and `__pycache__/` — both are machine-specific and
rebuildable from `requirements.txt`.
