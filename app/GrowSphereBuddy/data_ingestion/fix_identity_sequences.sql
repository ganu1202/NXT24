-- fix_identity_sequences.sql
--
-- Repairs the one known trap in a database loaded from the GrowSphere
-- synthetic CSVs: growsphere.agent_action_transitions.id is
-- "bigint GENERATED ALWAYS AS IDENTITY", so Postgres keeps its own counter
-- for it. The CSV load supplies ids explicitly and COPY never asks that
-- counter for a number, so the counter is left at 1 while the table fills
-- with rows 1..N. The next INSERT asks the counter for a number, gets 1,
-- and fails with:
--   duplicate key value violates unique constraint "agent_action_transitions_pkey"
--
-- This script reads every identity/serial column in the current database
-- and moves its sequence to max(id) + 1 with setval(). It reads rows and
-- advances counters only -- nothing is inserted or removed -- and running
-- it twice does what running it once does. A column added to the schema
-- later is covered automatically, without editing this file.
--
-- Usage:
--   psql <conn> -v ON_ERROR_STOP=1 -f data_ingestion/fix_identity_sequences.sql

do $$
declare
  r record;
  seq text;
  next_value bigint;
begin
  for r in
    select c.table_schema, c.table_name, c.column_name
    from information_schema.columns c
    join information_schema.tables t
      on t.table_schema = c.table_schema and t.table_name = c.table_name
    where t.table_type = 'BASE TABLE'
      and c.table_schema not in ('pg_catalog', 'information_schema')
      and (c.column_default like 'nextval(%' or c.is_identity = 'YES')
  loop
    seq := pg_get_serial_sequence(format('%I.%I', r.table_schema, r.table_name), r.column_name);
    if seq is not null then
      execute format('select coalesce(max(%I), 0) + 1 from %I.%I', r.column_name, r.table_schema, r.table_name)
        into next_value;
      perform setval(seq, next_value, false);
      raise notice 'advanced % to %', seq, next_value;
    end if;
  end loop;
end $$;
