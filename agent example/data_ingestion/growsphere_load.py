#!/usr/bin/env python3
"""Apply the GrowSphere schema to hackdb and load the synthetic CSV dataset.

Four steps, each a separate flag so they can be run and inspected one at a
time. Default is --check, which touches no database at all.

    python growsphere_load.py --check          # offline validation, no DB
    <venv>/python.exe growsphere_load.py --apply-schema
    <venv>/python.exe growsphere_load.py --load
    <venv>/python.exe growsphere_load.py --verify

--apply-schema and --load need psycopg 3 and an open SSH tunnel on 15432;
--check needs neither. Use the buddy agent's venv for the DB steps:

    ..\\.venv\\Scripts\\python.exe growsphere_load.py --load

Paths default to inside NXT24Agents: synthetic_data/ for the dataset
and .env.local for DATABASE_URL -- the same connection setting the agent
itself uses. Override with --csv-dir, --env or --dsn.

Safety:
  * Nothing here drops, deletes or truncates. There is no such code path.
  * --apply-schema refuses to run if the growsphere schema already exists.
  * --load runs as ONE transaction: any failure rolls back the whole load,
    leaving the database exactly as it was.
  * --load refuses to start if any target table already holds rows, so it
    cannot double-load.

The CSV dataset is loaded with Postgres COPY ... FORMAT csv, which already
understands this data as written: empty field -> NULL, True/False -> boolean,
{a,b} -> text[], and CSV-escaped JSON -> jsonb. No value is rewritten in
Python, so what lands in the database is what the dataset says.
"""

from __future__ import annotations

import argparse
import csv
import os
import re
import socket
import sys
from pathlib import Path

HERE = Path(__file__).resolve().parent              # NXT24Agents/data_ingestion
AGENT_DIR = HERE.parent                             # NXT24Agents
DEFAULT_SCHEMA_SQL = AGENT_DIR / "GrowSphere_PostgreSQL_Schema.sql"
# Both of these used to point outside NXT24Agents, which made the folder
# unshareable. The dataset now lives inside it; the credentials file never
# will -- the recipient supplies their own .env.local from .env.example.
DEFAULT_CSV_DIR = AGENT_DIR / "synthetic_data"
DEFAULT_ENV = AGENT_DIR / ".env.local"
DEFAULT_README = "README_GrowSphere_CSV.txt"
SCHEMA_NAME = "growsphere"
TUNNEL_HOST, TUNNEL_PORT = "127.0.0.1", 15432

PASS, FAIL, WARN, INFO = "PASS", "FAIL", "WARN", "INFO"


def report(status: str, label: str, detail: str = "") -> None:
    print(f"  {status:<4} {label}" + (f" - {detail}" if detail else ""))


def load_env(path: Path) -> dict[str, str]:
    if not path.is_file():
        sys.exit(f"{FAIL} no env file at {path}")
    values: dict[str, str] = {}
    for line in path.read_text(encoding="utf-8-sig").splitlines():
        line = line.strip()
        if line and not line.startswith("#") and "=" in line:
            key, _, value = line.partition("=")
            values[key.strip()] = value.strip().strip('"').strip("'")
    return values


# ---------------------------------------------------------------------------
# Parsing the schema: table -> columns, and table -> tables it references
# ---------------------------------------------------------------------------
TABLE_CONSTRAINTS = ("primary", "foreign", "unique", "check", "constraint", "exclude")


def split_top_level(body: str) -> list[str]:
    """Split a CREATE TABLE body on commas that are not inside parentheses."""
    parts, depth, current = [], 0, []
    for char in body:
        if char == "(":
            depth += 1
        elif char == ")":
            depth -= 1
        if char == "," and depth == 0:
            parts.append("".join(current))
            current = []
        else:
            current.append(char)
    if current:
        parts.append("".join(current))
    return [p.strip() for p in parts if p.strip()]


def parse_schema(sql_path: Path) -> dict[str, dict]:
    """Return {table: {"columns": [...], "required": [...], "refs": {...}}}.

    `required` is NOT NULL columns with no DEFAULT - those must be present in
    the CSV or the load will fail.
    """
    sql = sql_path.read_text(encoding="utf-8")
    tables: dict[str, dict] = {}
    pattern = re.compile(r"^CREATE TABLE (\w+)\s*\((.*?)\);\s*$",
                         re.DOTALL | re.MULTILINE)
    for match in pattern.finditer(sql):
        name, body = match.group(1), match.group(2)
        columns: list[str] = []
        required: list[str] = []
        refs: set[str] = set()
        for piece in split_top_level(body):
            # A table-level constraint may be written with no space before
            # its paren, e.g. CHECK((a)=(b)) - split on whitespace OR '(' so
            # it is recognised as a constraint and not mistaken for a column.
            first = re.split(r"[(\s]", piece, maxsplit=1)[0].strip('"').lower()
            for ref in re.findall(r"REFERENCES\s+(\w+)", piece, re.IGNORECASE):
                if ref.lower() != name.lower():
                    refs.add(ref.lower())
            if first in TABLE_CONSTRAINTS:
                continue
            columns.append(first)
            if re.search(r"\bNOT\s+NULL\b", piece, re.IGNORECASE) and \
               not re.search(r"\bDEFAULT\b", piece, re.IGNORECASE):
                required.append(first)
        tables[name.lower()] = {"columns": columns, "required": required, "refs": refs}
    return tables


def parse_readme_order(csv_dir: Path, readme: str) -> list[tuple[str, int]]:
    """The dataset README lists files in parent-before-child order; trust it."""
    path = csv_dir / readme
    if not path.is_file():
        return []
    order: list[tuple[str, int]] = []
    for line in path.read_text(encoding="utf-8").splitlines():
        match = re.match(r"^(\w+)\.csv:\s*(\d+)\s*rows?\s*$", line.strip())
        if match:
            order.append((match.group(1).lower(), int(match.group(2))))
    return order


def csv_header(path: Path) -> list[str]:
    with path.open(newline="", encoding="utf-8-sig") as handle:
        return next(csv.reader(handle), [])


def csv_row_count(path: Path) -> int:
    """Count data rows, honouring quoted newlines inside fields."""
    with path.open(newline="", encoding="utf-8-sig") as handle:
        return max(sum(1 for _ in csv.reader(handle)) - 1, 0)


# ---------------------------------------------------------------------------
# --check : entirely offline
# ---------------------------------------------------------------------------
def cmd_check(schema_sql: Path, csv_dir: Path, readme: str) -> int:
    print(f"Schema  {schema_sql}")
    print(f"CSVs    {csv_dir}")
    if not schema_sql.is_file():
        report(FAIL, "schema file not found")
        return 2
    if not csv_dir.is_dir():
        report(FAIL, "CSV directory not found")
        return 2

    tables = parse_schema(schema_sql)
    print(f"\nSchema parse")
    report(PASS, f"{len(tables)} CREATE TABLE statements parsed")

    order = parse_readme_order(csv_dir, readme)
    present = {p.stem.lower(): p for p in sorted(csv_dir.glob("*.csv"))}
    print(f"\nDataset")
    report(PASS if order else WARN,
           f"{len(order)} file(s) listed in {readme}" if order
           else f"{readme} not found - will fall back to schema order")
    report(INFO, f"{len(present)} CSV file(s) on disk")

    problems = 0

    listed = [name for name, _ in order] or list(tables)
    missing_csv = [t for t in listed if t not in present]
    if missing_csv:
        report(FAIL, f"{len(missing_csv)} listed table(s) have no CSV",
               ", ".join(missing_csv[:6]))
        problems += 1
    unknown = [c for c in present if c not in tables]
    if unknown:
        report(WARN, f"{len(unknown)} CSV(s) match no table", ", ".join(unknown[:6]))

    # A CSV the README does not list is only safe to ignore if it has no data
    # rows; otherwise it would silently not be loaded.
    unlisted = [c for c in present if c not in listed and c in tables]
    for name in sorted(unlisted):
        rows = csv_row_count(present[name])
        if rows:
            report(FAIL, name, f"{rows} row(s) but not listed in {readme}; "
                               f"it would NOT be loaded")
            problems += 1
        else:
            report(INFO, name, "header only, 0 rows - correctly skipped")
    no_csv = [t for t in tables if t not in present]
    if no_csv:
        report(INFO, f"{len(no_csv)} table(s) will stay empty", ", ".join(sorted(no_csv)[:6]))

    print("\nColumn match (CSV header vs CREATE TABLE)")
    header_issues = []
    for name, _ in (order or [(t, -1) for t in tables]):
        path = present.get(name)
        if not path or name not in tables:
            continue
        header = [h.strip().lower() for h in csv_header(path)]
        columns = tables[name]["columns"]
        extra = [h for h in header if h not in columns]
        absent_required = [c for c in tables[name]["required"] if c not in header]
        if extra:
            header_issues.append((name, f"column(s) not in the table: {', '.join(extra)}"))
        if absent_required:
            header_issues.append(
                (name, f"NOT NULL without default missing from CSV: "
                       f"{', '.join(absent_required)}"))
    if header_issues:
        for name, detail in header_issues:
            report(FAIL, name, detail)
        problems += 1
    else:
        report(PASS, "every CSV header is a valid subset of its table's columns")

    print("\nRow counts (CSV vs README)")
    mismatches = []
    for name, expected in order:
        path = present.get(name)
        if not path:
            continue
        actual = csv_row_count(path)
        if expected >= 0 and actual != expected:
            mismatches.append((name, f"README says {expected}, file has {actual}"))
    if mismatches:
        for name, detail in mismatches:
            report(WARN, name, detail)
    else:
        report(PASS, f"all {len(order)} file(s) match their stated row count")

    print("\nLoad order (does each table's parents come first?)")
    if order:
        seen: set[str] = set()
        violations = []
        for name, _ in order:
            for ref in sorted(tables.get(name, {}).get("refs", set())):
                if ref not in seen and ref in tables:
                    violations.append((name, ref))
            seen.add(name)
        if violations:
            for child, parent in violations[:12]:
                report(FAIL, child, f"references {parent}, which loads later")
            problems += 1
        else:
            report(PASS, "README order satisfies every foreign key")
    else:
        report(WARN, "no README order to verify")

    print("\nVerdict")
    if problems:
        print("  NOT ready. Fix the FAIL lines above before loading.")
        return 1
    total = sum(count for _, count in order)
    print(f"  Ready. {len(order)} table(s), {total} row(s) to load.")
    print("  Nothing has touched the database. Next: --apply-schema, then --load.")
    return 0


# ---------------------------------------------------------------------------
# Database steps
# ---------------------------------------------------------------------------
def connect(env: dict[str, str], dsn: str | None = None):
    """Connect either to a given DSN, or through the SSH tunnel.

    A DSN makes this script host-agnostic: Supabase, an RDS instance reached
    directly, or anything else that speaks Postgres. Without one it falls
    back to the tunnel on 15432 described in the stack README.
    """
    try:
        import psycopg
    except ModuleNotFoundError:
        sys.exit(f"{FAIL} psycopg 3 required: run this with "
                 f"..\\.venv\\Scripts\\python.exe")
    if dsn:
        return psycopg.connect(dsn, connect_timeout=20,
                               application_name="growsphere_load")
    try:
        with socket.create_connection((TUNNEL_HOST, TUNNEL_PORT), timeout=5):
            pass
    except OSError:
        sys.exit(f"{FAIL} nothing listening on {TUNNEL_HOST}:{TUNNEL_PORT} - "
                 f"open the SSH tunnel first, or pass --dsn")
    return psycopg.connect(
        host=TUNNEL_HOST, port=TUNNEL_PORT, dbname=env["DB_NAME"],
        user=env["DB_USER"], password=env["DB_PASSWORD"], connect_timeout=15,
        application_name="growsphere_load",
    )


def target_label(env: dict[str, str], dsn: str | None) -> str:
    """A human-readable target that never reveals the password."""
    if not dsn:
        return f"{env.get('DB_NAME', '?')} (via tunnel)"
    from urllib.parse import urlparse
    parsed = urlparse(dsn)
    return f"{(parsed.path or '/?').lstrip('/')} at {parsed.hostname}"


def schema_exists(cur) -> bool:
    cur.execute("select exists(select 1 from information_schema.schemata "
                "where schema_name = %s)", (SCHEMA_NAME,))
    return cur.fetchone()[0]


def cmd_apply_schema(env: dict[str, str], schema_sql: Path, force: bool,
                     dsn: str | None = None) -> int:
    print(f"Applying {schema_sql.name} to {target_label(env, dsn)}")
    sql = schema_sql.read_text(encoding="utf-8")
    with connect(env, dsn) as conn:
        with conn.cursor() as cur:
            if schema_exists(cur) and not force:
                report(FAIL, f"schema {SCHEMA_NAME!r} already exists")
                print("\n  Refusing to touch it. This script never drops anything.")
                print("  If it is empty and you want to proceed anyway, rerun with")
                print("  --force, or drop it yourself and rerun.")
                return 1
            # The file carries its own BEGIN/COMMIT.
            cur.execute(sql)
        conn.commit()
        with conn.cursor() as cur:
            cur.execute("""select count(*) from information_schema.tables
                            where table_schema = %s and table_type = 'BASE TABLE'""",
                        (SCHEMA_NAME,))
            report(PASS, "schema applied", f"{cur.fetchone()[0]} table(s) created")
            cur.execute("""select count(*) from information_schema.views
                            where table_schema = %s""", (SCHEMA_NAME,))
            report(INFO, "views", str(cur.fetchone()[0]))
    return 0


def cmd_load(env: dict[str, str], schema_sql: Path, csv_dir: Path,
             readme: str, dsn: str | None = None, resume: bool = False) -> int:
    tables = parse_schema(schema_sql)
    order = parse_readme_order(csv_dir, readme) or [(t, -1) for t in tables]
    present = {p.stem.lower(): p for p in csv_dir.glob("*.csv")}
    already_done: set[str] = set()

    print(f"Loading {len(order)} table(s) into {target_label(env, dsn)} / {SCHEMA_NAME}")
    with connect(env, dsn) as conn:
        with conn.cursor() as cur:
            if not schema_exists(cur):
                report(FAIL, f"schema {SCHEMA_NAME!r} does not exist",
                       "run --apply-schema first")
                return 1
            cur.execute(f'set search_path to "{SCHEMA_NAME}"')
            # Refuse to double-load. With --resume, a table that already holds
            # exactly its expected row count is treated as done and skipped;
            # any other non-zero count is unexplained, so we stop rather than
            # guess what a partial table means.
            occupied, mismatched = [], []
            for name, expected in order:
                if name not in tables:
                    continue
                cur.execute(f'select count(*) from "{SCHEMA_NAME}"."{name}"')
                count = cur.fetchone()[0]
                if not count:
                    continue
                if resume and expected >= 0 and count == expected:
                    already_done.add(name)
                elif resume:
                    mismatched.append(f"{name} (has {count}, expected {expected})")
                else:
                    occupied.append(f"{name} ({count})")
            if mismatched:
                report(FAIL, f"{len(mismatched)} table(s) partly filled",
                       ", ".join(mismatched[:6]))
                print("\n  Refusing to touch a partly-filled table. Nothing was"
                      " changed.")
                return 1
            if occupied:
                report(FAIL, f"{len(occupied)} table(s) already hold rows",
                       ", ".join(occupied[:6]))
                print("\n  Refusing to load on top of existing rows. Nothing was"
                      " changed.")
                print("  If an earlier load stopped part-way, rerun with --resume"
                      " to load only the empty tables.")
                return 1
            if already_done:
                report(INFO, f"{len(already_done)} table(s) already loaded",
                       "skipping them (--resume)")

        loaded = 0
        try:
            with conn.cursor() as cur:
                cur.execute(f'set search_path to "{SCHEMA_NAME}"')
                for name, expected in order:
                    path = present.get(name)
                    if not path or name not in tables or name in already_done:
                        continue
                    header = [h.strip().lower() for h in csv_header(path)]
                    if not header:
                        report(WARN, name, "empty file, skipped")
                        continue
                    columns = ", ".join(f'"{h}"' for h in header)
                    statement = (f'copy "{SCHEMA_NAME}"."{name}" ({columns}) '
                                 f"from stdin with (format csv, header true)")
                    with path.open("rb") as handle, cur.copy(statement) as copy:
                        while chunk := handle.read(65536):
                            copy.write(chunk)
                    cur.execute(f'select count(*) from "{SCHEMA_NAME}"."{name}"')
                    actual = cur.fetchone()[0]
                    status = PASS if expected < 0 or actual == expected else WARN
                    report(status, name, f"{actual} row(s)")
                    loaded += actual
            conn.commit()
        except Exception as exc:
            conn.rollback()
            report(FAIL, "load aborted", f"{exc.__class__.__name__}: "
                                         f"{str(exc).strip()[:300]}")
            print("\n  The whole load was rolled back as one transaction.")
            print("  The database is exactly as it was before this run.")
            return 1
    print(f"\n  Committed {loaded} row(s) across {len(order)} table(s).")
    return 0


def cmd_verify(env: dict[str, str], csv_dir: Path, readme: str,
               dsn: str | None = None) -> int:
    order = parse_readme_order(csv_dir, readme)
    print(f"Verifying {target_label(env, dsn)} / {SCHEMA_NAME} against {readme}")
    with connect(env, dsn) as conn, conn.cursor() as cur:
        if not schema_exists(cur):
            report(FAIL, f"schema {SCHEMA_NAME!r} does not exist")
            return 1
        bad = 0
        total = 0
        for name, expected in order:
            try:
                cur.execute(f'select count(*) from "{SCHEMA_NAME}"."{name}"')
            except Exception:
                conn.rollback()
                report(FAIL, name, "table missing")
                bad += 1
                continue
            actual = cur.fetchone()[0]
            total += actual
            if actual != expected:
                report(FAIL, name, f"expected {expected}, found {actual}")
                bad += 1
        print("\nVerdict")
        if bad:
            print(f"  {bad} table(s) do not match the dataset.")
            return 1
        print(f"  All {len(order)} table(s) match. {total} row(s) present.")
    return 0


def main() -> int:
    parser = argparse.ArgumentParser(
        description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument("--env", default=str(DEFAULT_ENV))
    parser.add_argument("--schema-sql", default=str(DEFAULT_SCHEMA_SQL))
    parser.add_argument("--csv-dir", default=str(DEFAULT_CSV_DIR))
    parser.add_argument("--readme", default=DEFAULT_README)
    parser.add_argument("--check", action="store_true",
                        help="offline validation only, no database (default)")
    parser.add_argument("--apply-schema", action="store_true")
    parser.add_argument("--load", action="store_true")
    parser.add_argument("--verify", action="store_true")
    parser.add_argument("--dsn", default=os.getenv("GROWSPHERE_DSN") or None,
                        help="full Postgres URL; skips the SSH tunnel. "
                             "Also read from GROWSPHERE_DSN.")
    parser.add_argument("--resume", action="store_true",
                        help="with --load, skip tables that already hold their "
                             "full expected row count")
    parser.add_argument("--force", action="store_true",
                        help="with --apply-schema, proceed even if the schema exists")
    args = parser.parse_args()

    schema_sql = Path(args.schema_sql)
    csv_dir = Path(args.csv_dir)

    if not (args.apply_schema or args.load or args.verify):
        return cmd_check(schema_sql, csv_dir, args.readme)

    # A DSN carries everything. Otherwise take DATABASE_URL from the env
    # file -- the same one buddyagent.py already uses, so there is one
    # connection setting for the whole folder rather than a second copy of
    # the credentials under DB_NAME / DB_USER / DB_PASSWORD. Those three are
    # still honoured, for an env file that predates this.
    env: dict[str, str] = {}
    if not args.dsn:
        env = load_env(Path(args.env))
        args.dsn = env.get("DATABASE_URL") or os.getenv("DATABASE_URL") or None
        if not args.dsn:
            missing = [k for k in ("DB_NAME", "DB_USER", "DB_PASSWORD")
                       if not env.get(k)]
            if missing:
                sys.exit(
                    f"{FAIL} {args.env} needs either DATABASE_URL, or all of "
                    f"DB_NAME, DB_USER and DB_PASSWORD "
                    f"(missing: {', '.join(missing)}). "
                    f"Copy .env.example to .env.local and set DATABASE_URL.")

    if args.apply_schema:
        code = cmd_apply_schema(env, schema_sql, args.force, args.dsn)
        if code:
            return code
    if args.load:
        code = cmd_load(env, schema_sql, csv_dir, args.readme, args.dsn,
                        args.resume)
        if code:
            return code
    if args.verify:
        return cmd_verify(env, csv_dir, args.readme, args.dsn)
    return 0


if __name__ == "__main__":
    sys.exit(main())
