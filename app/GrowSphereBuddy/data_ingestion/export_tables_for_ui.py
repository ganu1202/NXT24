"""One-time export: real Postgres rows -> growsphere-ui/data/tables.json.

growsphere-ui's schema-shaped API (src/server/db) runs on an in-memory `Db`
backed by a JSON file (see src/server/db/index.ts). This script fills that
file from the real `growsphere` schema in Postgres (the same database the
agents use, via the GrowSphereDB vault credential) so the UI's CRUD pages
show real data today, without doing the larger live-Postgres-on-every-request
rewrite (tracked separately; see CLAUDE.md's "next phase" note).

Run with the GrowSphereBuddy venv (it already has psycopg + the AgentCore
identity SDK): .venv/bin/python data_ingestion/export_tables_for_ui.py
"""
from __future__ import annotations

import asyncio
import json
import os
import re
from datetime import date, datetime, time
from decimal import Decimal
from pathlib import Path
from typing import Any

import psycopg
from psycopg.rows import dict_row
from bedrock_agentcore.identity.auth import requires_api_key

OUT_PATH = (
    Path(__file__).resolve().parents[4] / "growsphere-ui" / "data" / "tables.json"
)


@requires_api_key(provider_name="GrowSphereDB")
async def _fetch_database_url(*, api_key: str) -> str:
    return api_key


def _json_default(value: Any) -> Any:
    if isinstance(value, (datetime, date, time)):
        return value.isoformat()
    if isinstance(value, Decimal):
        return float(value)
    if isinstance(value, (bytes, bytearray)):
        return value.decode("utf-8", "replace")
    raise TypeError(f"not JSON serialisable: {type(value)!r}")


async def main() -> None:
    url = (await _fetch_database_url()).strip()
    schema = os.getenv("GROWSPHERE_SCHEMA", "growsphere")
    if not re.fullmatch(r"[a-z_][a-z0-9_]*", schema):
        raise RuntimeError(f"GROWSPHERE_SCHEMA={schema!r} is not a plain identifier")

    conn = await psycopg.AsyncConnection.connect(
        url, row_factory=dict_row, autocommit=True, connect_timeout=8,
        options=f"-c search_path={schema},public",
    )
    try:
        tables_cur = await conn.execute(
            "select table_name from information_schema.tables"
            " where table_schema = %s and table_type = 'BASE TABLE'"
            " order by table_name",
            (schema,),
        )
        table_names = [r["table_name"] for r in await tables_cur.fetchall()]

        tables: dict[str, list[dict[str, Any]]] = {}
        for name in table_names:
            # table_name values come from information_schema, not user input,
            # but quote_ident keeps this safe even so.
            ident_cur = await conn.execute("select quote_ident(%s)", (name,))
            quoted = (await ident_cur.fetchone())["quote_ident"]
            rows_cur = await conn.execute(f"select * from {quoted}")
            rows = await rows_cur.fetchall()
            tables[name] = rows
            print(f"{name}: {len(rows)} rows")
    finally:
        await conn.close()

    OUT_PATH.parent.mkdir(parents=True, exist_ok=True)
    with OUT_PATH.open("w", encoding="utf-8") as f:
        json.dump(tables, f, default=_json_default)
    print(f"\nWrote {len(tables)} tables to {OUT_PATH}")


if __name__ == "__main__":
    asyncio.run(main())
