-- REBORN cloud database. Paste this whole file into Supabase:
--   your project -> SQL Editor -> New query -> paste -> Run.
-- Safe to run more than once (every statement checks before creating).
--
-- What's here:
--   kv            one row per saved item per user (e.g. "p:Me:gym-data")
--   entitlements  who has paid (written only by the Stripe webhook)
--   app_config    one switch: does cloud sync require payment yet?
--   can_sync()    true if this user may upload
--   push_kv()     the ONLY way to write to kv. Enforces "newer wins" and
--                 the payment switch on the server, where users can't skip it.
--
-- Security model: Row-Level Security (RLS) is on for every table. The app
-- ships a public "anon" key; RLS is what stops user A reading user B's rows
-- even if they edit the app's code. auth.uid() is the signed-in user's id,
-- taken from their login token — it can't be faked from the browser.

-- ---------------------------------------------------------------- kv -------
create table if not exists public.kv (
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  key text not null check (char_length(key) between 1 and 200),
  value text check (value is null or octet_length(value) <= 2000000), -- null = deleted
  updated_at_ms bigint not null,              -- the device's clock at the edit
  server_updated_at timestamptz not null default now(),
  primary key (user_id, key)
);
alter table public.kv enable row level security;

drop policy if exists "kv: read own rows" on public.kv;
create policy "kv: read own rows" on public.kv
  for select to authenticated using (auth.uid() = user_id);
-- Deliberately NO insert/update/delete policies: direct writes are refused.
-- All writes go through push_kv() below.

-- ------------------------------------------------------- app_config -------
create table if not exists public.app_config (
  id int primary key default 1 check (id = 1),     -- exactly one row
  require_payment boolean not null default false   -- flip to true when Stripe is live
);
insert into public.app_config (id) values (1) on conflict (id) do nothing;
alter table public.app_config enable row level security;
drop policy if exists "app_config: signed-in users can read" on public.app_config;
create policy "app_config: signed-in users can read" on public.app_config
  for select to authenticated using (true);

-- ----------------------------------------------------- entitlements -------
create table if not exists public.entitlements (
  user_id uuid primary key references auth.users (id) on delete cascade,
  active boolean not null default false,
  status text,                                  -- Stripe's status: active, past_due, canceled...
  stripe_customer_id text unique,
  stripe_subscription_id text,
  current_period_end timestamptz,
  updated_at timestamptz not null default now()
);
alter table public.entitlements enable row level security;
drop policy if exists "entitlements: read own" on public.entitlements;
create policy "entitlements: read own" on public.entitlements
  for select to authenticated using (auth.uid() = user_id);
-- No write policies: only the server-side webhook (service role key, which
-- bypasses RLS) can mark someone as paid.

-- ------------------------------------------------------- functions --------
create or replace function public.can_sync()
returns boolean
language sql stable security definer set search_path = public
as $$
  select not coalesce((select require_payment from app_config where id = 1), false)
      or exists (select 1 from entitlements where user_id = auth.uid() and active);
$$;

-- rows: [{ "key": "...", "value": "..." | null, "t": 1732300000000 }, ...]
create or replace function public.push_kv(rows jsonb)
returns integer
language plpgsql security definer set search_path = public
as $$
declare
  n integer;
begin
  if auth.uid() is null then
    raise exception 'not signed in' using errcode = '28000';
  end if;
  if not can_sync() then
    raise exception 'cloud sync needs an active subscription' using errcode = 'P0001', hint = 'upgrade';
  end if;
  if jsonb_typeof(rows) <> 'array' or jsonb_array_length(rows) > 500 then
    raise exception 'rows must be an array of at most 500 items';
  end if;

  -- One upload at a time per person, so the size check below can't be raced.
  perform pg_advisory_xact_lock(hashtextextended(auth.uid()::text, 0));

  insert into kv (user_id, key, value, updated_at_ms)
  -- distinct on: if the same key appears twice in one upload, keep only its
  -- newest version (Postgres refuses to update one row twice in one insert).
  select distinct on (r ->> 'key') auth.uid(), r ->> 'key', r ->> 'value', (r ->> 't')::bigint
  from jsonb_array_elements(rows) as r
  order by r ->> 'key', (r ->> 't')::bigint desc
  on conflict (user_id, key) do update
    set value = excluded.value,
        updated_at_ms = excluded.updated_at_ms,
        server_updated_at = now()
    -- "newer wins": an older edit arriving late never overwrites a newer one.
    where kv.updated_at_ms < excluded.updated_at_ms;

  get diagnostics n = row_count;

  -- A ceiling per account (20 MB, 2,000 items; normal use is far below it), so
  -- one account can't fill the whole database. Going over undoes this upload.
  if (select count(*) > 2000 or coalesce(sum(octet_length(value)), 0) > 20000000 from kv where user_id = auth.uid()) then
    raise exception 'Your cloud storage is full (20 MB per account). Your data on this phone is safe.' using errcode = 'P0001', hint = 'full';
  end if;
  return n;
end;
$$;

revoke all on function public.push_kv(jsonb) from public, anon;
grant execute on function public.push_kv(jsonb) to authenticated;
revoke all on function public.can_sync() from public, anon;
grant execute on function public.can_sync() to authenticated;

-- ------------------------------------------------- delete my account -------
-- "Delete my account" in the app calls this. It removes the signed-in user
-- from auth.users; their kv rows and entitlements row go with it (on delete
-- cascade above). Only ever acts on the caller's own account (auth.uid()).
-- Apple requires apps with accounts to offer this, and the privacy policy
-- promises it.
create or replace function public.delete_my_account()
returns void
language plpgsql security definer set search_path = public
as $$
begin
  if auth.uid() is null then
    raise exception 'not signed in' using errcode = '28000';
  end if;
  delete from auth.users where id = auth.uid();
end;
$$;
revoke all on function public.delete_my_account() from public, anon;
grant execute on function public.delete_my_account() to authenticated;

-- ------------------------------------------------ least privilege -------
-- Supabase gives the public roles broad rights on every table in "public" by
-- default: 'anon' is the public key that ships inside the app, 'authenticated'
-- is anyone signed in. Row-level security limits which ROWS they see, but
-- TRUNCATE ignores row-level security completely, so left alone a visitor
-- could wipe every user's data in one statement.
--
-- The app only ever READS these three tables and calls two functions
-- (push_kv, delete_my_account). Everything else is taken away. Writes go
-- through those functions, which run with the owner's rights, so they keep
-- working. The payment webhook uses the service role, which is not affected.
revoke all on table public.kv, public.app_config, public.entitlements from anon;
revoke all on table public.kv, public.app_config, public.entitlements from authenticated;
grant select on table public.kv, public.app_config, public.entitlements to authenticated;

-- ------------------------------------------------ crash reports ---------
-- One row per kind of crash, with a counter. Written only by our own server
-- (api/report-crash.js, with the service role); nobody else can read or write it.
-- It holds error text and device type, never anything a person typed.
create table if not exists public.crash_reports (
  id         text primary key,
  message    text not null,
  stack      text not null default '',
  place      text not null default '',
  version    text not null default '',
  device     text not null default '',
  times      integer not null default 1,
  first_seen timestamptz not null default now(),
  last_seen  timestamptz not null default now()
);
alter table public.crash_reports enable row level security;   -- no policies: closed to everyone
revoke all on table public.crash_reports from public, anon, authenticated;

-- The privacy policy says 90 days. Runs on every new report and once a day (api/keep-alive.js).
create or replace function public.forget_old_crashes()
returns void language sql security definer set search_path = public
as $$ delete from crash_reports where last_seen < now() - interval '90 days'; $$;

create or replace function public.log_crash(p_message text, p_stack text, p_place text, p_version text, p_device text)
returns void
language plpgsql security definer set search_path = public
as $$
declare
  k text := md5(coalesce(p_message, '') || '|' || split_part(coalesce(p_stack, ''), E'\n', 1) || '|' || coalesce(p_version, ''));
begin
  perform forget_old_crashes();
  update crash_reports set times = least(times + 1, 1000000), last_seen = now(), device = left(coalesce(p_device, ''), 40) where id = k;
  if found then return; end if;
  if (select count(*) from crash_reports) >= 300 then return; end if;   -- a flood can't fill the database
  insert into crash_reports (id, message, stack, place, version, device)
  values (k, left(coalesce(p_message, ''), 300), left(coalesce(p_stack, ''), 1800), left(coalesce(p_place, ''), 40), left(coalesce(p_version, ''), 20), left(coalesce(p_device, ''), 40))
  on conflict (id) do nothing;
end;
$$;
revoke all on function public.log_crash(text, text, text, text, text), public.forget_old_crashes() from public, anon, authenticated;
grant execute on function public.log_crash(text, text, text, text, text), public.forget_old_crashes() to service_role;
