-- ============================================================================
--  REBORN / Trackrise: database security audit
--
--  READ-ONLY. Every query below only looks; none changes anything. It is safe to
--  run on the live project any time, in Supabase -> SQL Editor.
--
--  Run the whole file, then read each section. Every section says what GOOD
--  looks like. A section that shows rows is a finding to look at.
-- ============================================================================


-- ----------------------------------------------------------------------------
-- 1. Every table in "public" must have Row-Level Security switched ON.
--    Supabase exposes public tables to the internet through its API. With RLS
--    off, anyone holding the public anon key can read and write the whole table.
--    GOOD: zero rows.
-- ----------------------------------------------------------------------------
select '1. TABLE WITHOUT RLS' as check, c.relname as table_name
from pg_class c
join pg_namespace n on n.oid = c.relnamespace
where n.nspname = 'public' and c.relkind = 'r' and not c.relrowsecurity;


-- ----------------------------------------------------------------------------
-- 2. Every table that HAS RLS should have at least one policy, or it is locked
--    to everyone (which is safe, but usually means a mistake). Lists the rules
--    that are in force so you can read them.
--    GOOD: each table shows the policies you intended, nothing unexpected.
-- ----------------------------------------------------------------------------
select '2. POLICY IN FORCE' as check, tablename, policyname, cmd as operation, roles
from pg_policies
where schemaname = 'public'
order by tablename, cmd;


-- ----------------------------------------------------------------------------
-- 3. A table with RLS on and NO policy for an operation silently refuses that
--    operation. Those are fine on purpose (e.g. no direct writes), so this is
--    informational: it names the operations people can NOT do directly.
--    GOOD: writes that should only happen through a server function are listed.
-- ----------------------------------------------------------------------------
select '3. NO DIRECT WRITES' as check, c.relname as table_name, op.cmd as blocked_operation
from pg_class c
join pg_namespace n on n.oid = c.relnamespace
cross join (values ('INSERT'), ('UPDATE'), ('DELETE')) as op(cmd)
where n.nspname = 'public' and c.relkind = 'r' and c.relrowsecurity
  and not exists (
    select 1 from pg_policies p
    where p.schemaname = 'public' and p.tablename = c.relname
      and (p.cmd = op.cmd or p.cmd = 'ALL')
  );


-- ----------------------------------------------------------------------------
-- 4. A "SECURITY DEFINER" function runs with its OWNER's power, not the
--    caller's, so it bypasses RLS. Two things must be true of each one:
--      a) it pins its search_path (otherwise a caller can plant a fake function
--         with the same name in a schema they control and trick it), and
--      b) it can't be run by the public or anon roles unless it must be.
--    GOOD: every SECURITY DEFINER function has search_path set, and is not
--    executable by 'anon' unless that is intentional.
-- ----------------------------------------------------------------------------
select '4. DEFINER WITHOUT FIXED search_path' as check,
       p.oid::regprocedure as function_name
from pg_proc p
join pg_namespace n on n.oid = p.pronamespace
where n.nspname = 'public' and p.prosecdef
  and not exists (select 1 from unnest(coalesce(p.proconfig, '{}')) c where c like 'search_path=%');

select '4b. DEFINER CALLABLE BY ANON' as check,
       p.oid::regprocedure as function_name
from pg_proc p
join pg_namespace n on n.oid = p.pronamespace
where n.nspname = 'public' and p.prosecdef
  and has_function_privilege('anon', p.oid, 'EXECUTE');


-- ----------------------------------------------------------------------------
-- 5. Who can run each public function? "PUBLIC" means everyone, including
--    people with no account at all. Only the functions that must be open to
--    visitors should show it.
--    GOOD: functions that change data are granted to 'authenticated' only.
-- ----------------------------------------------------------------------------
select '5. FUNCTION OPEN TO EVERYONE' as check, p.oid::regprocedure as function_name
from pg_proc p
join pg_namespace n on n.oid = p.pronamespace
where n.nspname = 'public'
  and has_function_privilege('anon', p.oid, 'EXECUTE');


-- ----------------------------------------------------------------------------
-- 6. The 'anon' role is what the public key runs as. It should be able to read
--    almost nothing in "public". Lists every table privilege anon holds; with
--    RLS on, these grants are only the door, and RLS decides what is seen.
--    GOOD: nothing here that holds real user data. Flag any table you did not
--    expect to be reachable without signing in.
-- ----------------------------------------------------------------------------
select '6. ANON TABLE GRANTS' as check, table_name, privilege_type
from information_schema.role_table_grants
where grantee = 'anon' and table_schema = 'public'
order by table_name, privilege_type;


-- ----------------------------------------------------------------------------
-- 7. The database's own list of problems: row counts per table, so you can
--    tell at a glance whether a table is growing faster than expected.
--    GOOD: numbers that match what you expect from your user count.
-- ----------------------------------------------------------------------------
select '7. ROW COUNTS' as check, 'kv' as table_name, count(*) as rows from public.kv
union all select '7. ROW COUNTS', 'entitlements', count(*) from public.entitlements
union all select '7. ROW COUNTS', 'signed-up accounts', count(*) from auth.users;
