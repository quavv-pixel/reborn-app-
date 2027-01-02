-- Attack + behaviour tests for supabase/schema.sql. Run via test/db/run.sh.
-- Every check either passes silently or stops the script with FAIL: ...
\set ON_ERROR_STOP on
\set QUIET on

insert into auth.users values
  ('aaaaaaaa-0000-0000-0000-000000000001', 'a@example.com'),
  ('bbbbbbbb-0000-0000-0000-000000000002', 'b@example.com');

-- Helpers: act as a signed-in user / as a visitor who isn't signed in.
create function pg_temp.as_user(uid text) returns void language sql as $$
  select set_config('request.jwt.claim.sub', uid, false), set_config('role', 'authenticated', false);
$$;
create function pg_temp.as_anon() returns void language sql as $$
  select set_config('request.jwt.claim.sub', '', false), set_config('role', 'anon', false);
$$;
create function pg_temp.reset() returns void language sql as $$
  select set_config('role', 'postgres', false), set_config('request.jwt.claim.sub', '', false);
$$;
create function pg_temp.ok(cond boolean, label text) returns void language plpgsql as $$
begin
  if not cond then raise exception 'FAIL: %', label; end if;
  raise notice 'ok   %', label;
end $$;
-- Runs a statement and passes only if it raises an error.
create function pg_temp.refused(stmt text, label text) returns void language plpgsql as $$
begin
  begin
    execute stmt;
  exception when others then
    raise notice 'ok   % (refused: %)', label, sqlerrm;
    return;
  end;
  raise exception 'FAIL: % — expected an error, but it was allowed', label;
end $$;
grant execute on all functions in schema pg_temp to anon, authenticated;

\set QUIET off
\qecho '--- uploads ---'
\set QUIET on
select pg_temp.as_user('aaaaaaaa-0000-0000-0000-000000000001');
select pg_temp.ok(push_kv('[{"key":"p:Me:gym-data","value":"v1","t":100}]') = 1, 'a signed-in user can upload');
select pg_temp.ok((select value from kv where key = 'p:Me:gym-data') = 'v1', 'and read it back');
select pg_temp.ok(push_kv('[{"key":"p:Me:gym-data","value":"OLD","t":50}]') = 0, 'an older upload is ignored');
select pg_temp.ok((select value from kv where key = 'p:Me:gym-data') = 'v1', 'value unchanged after the older upload');
select pg_temp.ok(push_kv('[{"key":"p:Me:gym-data","value":"v2","t":200}]') = 1, 'a newer upload wins');
select pg_temp.ok(push_kv('[{"key":"gone","value":"x","t":1},{"key":"gone","value":null,"t":2}]') = 1, 'same key twice in one upload: newest copy kept');
select pg_temp.ok((select value is null from kv where key = 'gone'), 'tombstone stored as null');

\set QUIET off
\qecho '--- privacy between users ---'
\set QUIET on
select pg_temp.as_user('bbbbbbbb-0000-0000-0000-000000000002');
select pg_temp.ok((select count(*) from kv) = 0, 'user B cannot see any of user A''s rows');
select push_kv('[{"key":"p:Me:gym-data","value":"B-data","t":999}]');
select pg_temp.reset();
select pg_temp.ok((select count(*) from kv where key = 'p:Me:gym-data') = 2, 'same key name for two users = two separate rows');
select pg_temp.ok((select value from kv where key = 'p:Me:gym-data' and user_id = 'aaaaaaaa-0000-0000-0000-000000000001') = 'v2', 'B''s upload did not touch A''s row');

\set QUIET off
\qecho '--- writes that skip push_kv are refused ---'
\set QUIET on
select count(*) as rows_before from kv \gset
select pg_temp.as_user('aaaaaaaa-0000-0000-0000-000000000001');
select pg_temp.refused($$insert into kv (key, value, updated_at_ms) values ('sneaky', 'x', 1)$$, 'direct insert into kv');
select pg_temp.refused($$update kv set value = 'hacked' where true$$, 'direct update of kv is refused');
select pg_temp.refused($$delete from kv where true$$, 'direct delete of kv is refused');
select pg_temp.reset();
select pg_temp.ok((select count(*) from kv where value = 'hacked') = 0, '...and nothing was changed');
select pg_temp.ok((select count(*) from kv) = :rows_before, '...and nothing was removed');
select pg_temp.as_user('aaaaaaaa-0000-0000-0000-000000000001');
select pg_temp.refused($$insert into entitlements (user_id, active) values ('aaaaaaaa-0000-0000-0000-000000000001', true)$$, 'a user cannot mark themselves as paid');
select pg_temp.as_anon();
select pg_temp.refused($$select push_kv('[{"key":"k","value":"v","t":1}]')$$, 'a visitor who is not signed in cannot upload');
select pg_temp.refused($$select count(*) from kv$$, 'a visitor who is not signed in cannot even read kv');
select pg_temp.as_user('aaaaaaaa-0000-0000-0000-000000000001');
select pg_temp.refused($$select push_kv('"not an array"')$$, 'malformed upload is rejected');
select pg_temp.refused($$select push_kv(('[' || repeat('{"key":"k","value":"v","t":1},', 500) || '{"key":"k","value":"v","t":1}]')::jsonb)$$, 'more than 500 rows at once is rejected');

\set QUIET off
\qecho '--- payment switch ---'
\set QUIET on
select pg_temp.reset();
update app_config set require_payment = true;
select pg_temp.as_user('aaaaaaaa-0000-0000-0000-000000000001');
select pg_temp.refused($$select push_kv('[{"key":"k","value":"v","t":1}]')$$, 'with payment required, an unpaid user cannot upload');
select pg_temp.refused($$update app_config set require_payment = false where true$$, 'a user cannot switch the payment requirement off');
select pg_temp.reset();
select pg_temp.ok((select require_payment from app_config), '...and it is still on');
select pg_temp.as_user('aaaaaaaa-0000-0000-0000-000000000001');
select pg_temp.ok((select count(*) from kv) > 0, '...but can still download their existing data');
select pg_temp.reset();
-- What the Stripe webhook does, using the service role key:
set role service_role;
insert into entitlements (user_id, active, status) values ('aaaaaaaa-0000-0000-0000-000000000001', true, 'active');
select pg_temp.reset();
select pg_temp.as_user('aaaaaaaa-0000-0000-0000-000000000001');
select pg_temp.ok(push_kv('[{"key":"k","value":"v","t":1}]') = 1, 'once paid, uploads work again');
select pg_temp.ok((select active from entitlements) = true, 'a user can read their own plan');
select pg_temp.as_user('bbbbbbbb-0000-0000-0000-000000000002');
select pg_temp.ok((select count(*) from entitlements) = 0, 'user B cannot see user A''s plan');
select pg_temp.refused($$update entitlements set active = true where true$$, 'user B cannot edit a plan, even one they can see');
select pg_temp.refused($$insert into entitlements (user_id, active) values ('bbbbbbbb-0000-0000-0000-000000000002', true)$$, 'user B cannot add a paid plan for themselves');
select pg_temp.refused($$select push_kv('[{"key":"k","value":"v","t":1}]')$$, 'user B is still unpaid after trying to edit plans');
select pg_temp.reset();

\set QUIET off
\qecho '--- deleting an account removes its data ---'
\set QUIET on
delete from auth.users where id = 'aaaaaaaa-0000-0000-0000-000000000001';
select pg_temp.ok((select count(*) from kv where user_id = 'aaaaaaaa-0000-0000-0000-000000000001') = 0, 'kv rows removed with the account');
select pg_temp.ok((select count(*) from entitlements) = 0, 'plan row removed with the account');

\qecho '--- delete my account (from inside the app) ---'
\set QUIET on
update app_config set require_payment = false;
insert into auth.users values ('cccccccc-0000-0000-0000-000000000003', 'c@example.com');
select pg_temp.as_user('cccccccc-0000-0000-0000-000000000003');
select push_kv('[{"key":"p:Me:gym-data","value":"c-data","t":1}]');
select pg_temp.as_anon();
select pg_temp.refused($$select delete_my_account()$$, 'a visitor who is not signed in cannot delete anything');
select pg_temp.as_user('bbbbbbbb-0000-0000-0000-000000000002');
select delete_my_account();
select pg_temp.reset();
select pg_temp.ok((select count(*) from auth.users where id = 'bbbbbbbb-0000-0000-0000-000000000002') = 0, 'delete_my_account removes the caller''s account');
select pg_temp.ok((select count(*) from kv where user_id = 'bbbbbbbb-0000-0000-0000-000000000002') = 0, '...and all their synced data');
select pg_temp.ok((select count(*) from auth.users where id = 'cccccccc-0000-0000-0000-000000000003') = 1, 'other accounts are untouched');
select pg_temp.ok((select count(*) from kv where user_id = 'cccccccc-0000-0000-0000-000000000003') = 1, '...and so is their data');

\qecho '--- one account cannot fill the database ---'
\set QUIET on
insert into auth.users values ('dddddddd-0000-0000-0000-000000000004', 'd@example.com'), ('eeeeeeee-0000-0000-0000-000000000005', 'e@example.com');
select pg_temp.as_user('dddddddd-0000-0000-0000-000000000004');
select pg_temp.ok(push_kv((select jsonb_agg(jsonb_build_object('key', 'big' || i, 'value', repeat('x', 1900000), 't', 1)) from generate_series(1, 10) i)) = 10, '19 MB fits');
select pg_temp.refused($$select push_kv(jsonb_build_array(jsonb_build_object('key', 'big11', 'value', repeat('x', 1900000), 't', 1)))$$, 'going over 20 MB is refused');
select pg_temp.ok((select count(*) from kv) = 10, '...and what was already saved is untouched');
select pg_temp.ok(push_kv('[{"key":"big1","value":null,"t":2}]') = 1, 'deleting something still works and makes room');
select pg_temp.ok(push_kv(jsonb_build_array(jsonb_build_object('key', 'big11', 'value', repeat('x', 1900000), 't', 1))) = 1, '...so the next upload fits');
select pg_temp.as_user('eeeeeeee-0000-0000-0000-000000000005');
select pg_temp.ok((select sum(push_kv((select jsonb_agg(jsonb_build_object('key', 'k' || b || '-' || i, 'value', 'v', 't', 1)) from generate_series(1, 500) i))) from generate_series(1, 4) b) = 2000, '2,000 saved items fit');
select pg_temp.refused($$select push_kv('[{"key":"one-more","value":"v","t":1}]')$$, 'item 2,001 is refused');
select pg_temp.reset();

\qecho '--- the public roles cannot wipe or rewrite the tables ---'
\set QUIET on
-- TRUNCATE ignores row-level security, so these must be refused by PERMISSION
-- (the role may not run it at all), not left to RLS to filter out.
select pg_temp.ok((select count(*) from kv) > 0, 'there is data to protect');
select pg_temp.as_anon();
select pg_temp.refused($$truncate kv$$, 'a visitor with only the public key cannot TRUNCATE kv');
select pg_temp.as_user('eeeeeeee-0000-0000-0000-000000000005');
select pg_temp.refused($$truncate kv$$, 'a signed-in user cannot TRUNCATE kv');
select pg_temp.refused($$truncate entitlements$$, 'a signed-in user cannot TRUNCATE entitlements');
select pg_temp.refused($$truncate app_config$$, 'a signed-in user cannot TRUNCATE app_config');
select pg_temp.refused($$delete from kv$$, 'a signed-in user has no direct DELETE, even on their own rows');
select pg_temp.refused($$update kv set value = 'x'$$, 'a signed-in user has no direct UPDATE');
select pg_temp.as_anon();
select pg_temp.refused($$select count(*) from kv$$, 'a visitor has no read access to kv at all');
select pg_temp.reset();
select pg_temp.ok((select count(*) from kv) > 0, '...and every user''s data is still there');
select pg_temp.ok((select count(*) from auth.users) > 0, '...and the accounts are still there');

\qecho '--- crash reports: only our server can write or read them ---'
\set QUIET on
select pg_temp.as_anon();
select pg_temp.refused($$select log_crash('x','','','','')$$, 'a visitor cannot write a crash report directly');
select pg_temp.refused($$select * from crash_reports$$, 'a visitor cannot read crash reports');
select pg_temp.as_user('eeeeeeee-0000-0000-0000-000000000005');
select pg_temp.refused($$select log_crash('x','','','','')$$, 'a signed-in user cannot write one either');
select pg_temp.refused($$select * from crash_reports$$, 'a signed-in user cannot read them');
select pg_temp.refused($$select forget_old_crashes()$$, '...or clear them');
select pg_temp.reset();
set role service_role;
select log_crash('boom', 'at a:1:1', 'gym', '1.0', 'iPhone'); select log_crash('boom', 'at a:1:1', 'gym', '1.0', 'Android');
reset role;
select pg_temp.ok((select count(*) = 1 and max(times) = 2 from crash_reports), 'the same crash twice is one row counted twice');
update crash_reports set last_seen = now() - interval '91 days';
set role service_role; select forget_old_crashes(); reset role;
select pg_temp.ok((select count(*) from crash_reports) = 0, 'reports older than 90 days are deleted');
set role service_role; select log_crash('m' || i, '', '', '', '') from generate_series(1, 320) i; reset role;
select pg_temp.ok((select count(*) from crash_reports) = 300, 'a flood stops at 300 kinds');

\qecho 'all database checks passed'
