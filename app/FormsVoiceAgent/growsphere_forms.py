"""Postgres-backed forms store for the voice forms-filling agent.

Talks to the same growsphere schema (forms/form_assignments/form_responses/
agent_actions) that the text FormsFillingAgent uses, through a direct
psycopg connection -- a voice-filled form and a chat-filled form are the
same rows, not two separate systems. Replaces the old SQLite forms_store.py
mock, which seeded its own disposable copy of the data.

submit_form does not submit anything: it inserts a PROPOSED row into
agent_actions, exactly like the text agent's propose_action(SUBMIT_FORM) --
a human still has to approve it.
"""

from __future__ import annotations

import hashlib
import json
import os

import psycopg
from psycopg.rows import dict_row

DB_SCHEMA = "growsphere"
AGENT_ID = "forms"


def database_url() -> str:
    return (os.getenv("DATABASE_URL") or "").strip()


def _connect() -> psycopg.Connection:
    url = database_url()
    if not url:
        raise RuntimeError("DATABASE_URL is not set")
    return psycopg.connect(
        url, row_factory=dict_row, autocommit=True,
        options=f"-c search_path={DB_SCHEMA},public",
    )


def find_employee(name_or_email: str):
    """Fuzzy-match an employee by full name (case-insensitive substring) or exact email."""
    needle = name_or_email.strip().lower()
    if not needle:
        return None
    with _connect() as conn:
        row = conn.execute(
            "select id, full_name, job_title, team from employees "
            "where lower(email) = %s", (needle,),
        ).fetchone()
        if row:
            return row
        rows = conn.execute(
            "select id, full_name, job_title, team from employees "
            "where lower(full_name) like %s", (f"%{needle}%",),
        ).fetchall()
        if len(rows) == 1:
            return rows[0]
        if len(rows) > 1:
            for r in rows:
                fn = r["full_name"].lower()
                if fn == needle or fn.split()[0] == needle:
                    return r
            return {"ambiguous": rows}
        return None


def list_my_forms(employee_id: str):
    with _connect() as conn:
        return conn.execute(f"""
            select fa.id as assignment_id, f.id as form_id, f.title,
                   f.description, f.due_at, fa.status
            from {DB_SCHEMA}.form_assignments fa
            join {DB_SCHEMA}.forms f on f.id = fa.form_id
            where fa.employee_id = %s
            order by fa.assigned_at
        """, (employee_id,)).fetchall()


def start_form(employee_id: str, form_title: str):
    with _connect() as conn:
        row = conn.execute(f"""
            select fa.id as assignment_id, f.id as form_id, f.title,
                   f.description, f.schema_json, fa.status
            from {DB_SCHEMA}.form_assignments fa
            join {DB_SCHEMA}.forms f on f.id = fa.form_id
            where fa.employee_id = %s and lower(f.title) like %s
        """, (employee_id, f"%{form_title.strip().lower()}%")).fetchone()
        if not row:
            return {"error": f"No form matching '{form_title}' is assigned to this employee."}

        if row["status"] == "PENDING":
            conn.execute(f"""
                update {DB_SCHEMA}.form_assignments set status = 'IN_PROGRESS'
                where id = %s
            """, (row["assignment_id"],))

        draft_row = conn.execute(f"""
            select responses from {DB_SCHEMA}.form_responses
            where assignment_id = %s
        """, (row["assignment_id"],)).fetchone()
        draft = draft_row["responses"] if draft_row else {}
        schema = row["schema_json"]
        fields = schema["fields"] if isinstance(schema, dict) else schema
        remaining = [f for f in fields if f["name"] not in draft]
        return {
            "assignment_id": row["assignment_id"],
            "form_title": row["title"],
            "description": row["description"],
            "fields": fields,
            "already_answered": draft,
            "remaining_fields": remaining,
        }


def save_form_answer(assignment_id: str, employee_id: str, field_name: str, value):
    value_text = value if isinstance(value, str) else json.dumps(value)
    with _connect() as conn:
        owner = conn.execute(f"""
            select id from {DB_SCHEMA}.form_assignments
            where id = %s and employee_id = %s
        """, (assignment_id, employee_id)).fetchone()
        if not owner:
            return {"error": "That form isn't assigned to this employee."}

        conn.execute(f"""
            insert into {DB_SCHEMA}.form_responses (assignment_id, responses)
            values (%s, jsonb_build_object(%s::text, %s::text))
            on conflict (assignment_id) do update
                set responses = {DB_SCHEMA}.form_responses.responses
                                 || jsonb_build_object(%s::text, %s::text),
                    updated_at = now()
        """, (assignment_id, field_name, value_text, field_name, value_text))
        conn.execute(f"""
            update {DB_SCHEMA}.form_assignments
            set status = 'IN_PROGRESS' where id = %s and status = 'PENDING'
        """, (assignment_id,))
        row = conn.execute(f"""
            select responses from {DB_SCHEMA}.form_responses where assignment_id = %s
        """, (assignment_id,)).fetchone()
        return {"saved": {field_name: value}, "all_answers_so_far": row["responses"]}


def _idempotency_key(action_type, target_type, target_id, params):
    blob = json.dumps({"a": action_type, "tt": target_type, "ti": target_id, "p": params},
                       sort_keys=True, separators=(",", ":"))
    return f"{action_type.lower()}:{hashlib.sha256(blob.encode()).hexdigest()[:24]}"


def submit_form(assignment_id: str, employee_id: str):
    """Propose SUBMIT_FORM for approval. Never submits anything directly."""
    with _connect() as conn:
        row = conn.execute(f"""
            select fa.id, f.title, f.schema_json
            from {DB_SCHEMA}.form_assignments fa
            join {DB_SCHEMA}.forms f on f.id = fa.form_id
            where fa.id = %s and fa.employee_id = %s
        """, (assignment_id, employee_id)).fetchone()
        if not row:
            return {"error": "Unknown form assignment."}

        resp_row = conn.execute(f"""
            select responses from {DB_SCHEMA}.form_responses where assignment_id = %s
        """, (assignment_id,)).fetchone()
        responses = resp_row["responses"] if resp_row else {}

        schema = row["schema_json"]
        fields = schema["fields"] if isinstance(schema, dict) else schema
        missing_required = [f["name"] for f in fields
                             if f.get("required") and f["name"] not in responses]
        if missing_required:
            return {"error": "Missing required fields before submitting.",
                    "missing_fields": missing_required}

        params = {"summary": f"Submit {row['title']}", "assignment_id": assignment_id}
        key = _idempotency_key("SUBMIT_FORM", "form", assignment_id, params)
        proposal = conn.execute("""
            insert into agent_actions
                (employee_id, agent_id, action_type, source, target_entity_type,
                 target_entity_id, parameters, approval_required, execution_mode,
                 status, idempotency_key)
            values (%s, %s, 'SUBMIT_FORM', 'FORMS_VOICE', 'form', %s, %s,
                    true, 'PREVIEW', 'PROPOSED', %s)
            on conflict (employee_id, idempotency_key) do update
                set message = agent_actions.message
            returning id, status, (xmax = 0) as created
        """, (employee_id, AGENT_ID, assignment_id, json.dumps(params), key)).fetchone()

        if proposal and proposal.get("created"):
            conn.execute("""
                insert into agent_action_transitions
                    (action_id, from_status, to_status, detail)
                values (%s, null, 'PROPOSED', %s)
            """, (proposal["id"], "proposed by Forms Agent in voice chat"))

        return {
            "proposed": True,
            "form_title": row["title"],
            "status": (proposal or {}).get("status", "PROPOSED"),
            "responses": responses,
        }
