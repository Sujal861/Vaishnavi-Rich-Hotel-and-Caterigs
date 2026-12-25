-- Vaishnavi Rich Hotel and Caterings - digital stamp card schema.
-- Run this once in Supabase: SQL Editor -> New query -> paste -> Run.
-- It is safe to run again after updates.
--
-- No customer data is stored here. The stamp card lives on the customer's
-- phone only. This database keeps:
--   1. shop settings: opening hours, holidays, card size, secrets
--   2. stamp_days: one scrambled key per customer and their last stamp date
--      (no name, email, phone or stamp history)
--   3. redeemed_codes: one-way hashes of reward codes already given

-- ---------------------------------------------------------------------------
-- Tables
-- ---------------------------------------------------------------------------

create table if not exists public.stamp_settings (
  id smallint primary key default 1 check (id = 1),
  card_size smallint not null default 9 check (card_size between 1 and 30),
  qr_secret text not null default replace(gen_random_uuid()::text || gen_random_uuid()::text, '-', ''),
  qr_window_seconds smallint not null default 60 check (qr_window_seconds between 30 and 600),
  updated_at timestamptz not null default now()
);

insert into public.stamp_settings (id) values (1) on conflict (id) do nothing;

-- 0 = Sunday ... 6 = Saturday. Defaults match the hotel website hours.
create table if not exists public.business_hours (
  day_of_week smallint primary key check (day_of_week between 0 and 6),
  is_closed boolean not null default false,
  open_time time not null default '08:00',
  close_time time not null default '21:00',
  check (is_closed or close_time > open_time)
);

insert into public.business_hours (day_of_week, is_closed, open_time, close_time) values
  (0, false, '09:00', '11:00'),
  (1, false, '08:00', '21:00'),
  (2, false, '08:00', '21:00'),
  (3, false, '08:00', '21:00'),
  (4, false, '08:00', '21:00'),
  (5, false, '08:00', '21:00'),
  (6, false, '08:00', '21:00')
on conflict (day_of_week) do nothing;

-- Closed days or special hours for one date. IST date.
create table if not exists public.holidays (
  holiday_date date primary key,
  label text not null default 'Holiday',
  is_closed boolean not null default true,
  open_time time,
  close_time time,
  check (is_closed or (open_time is not null and close_time is not null and close_time > open_time))
);

-- One stamp per customer per India date, checked on the server.
-- user_key is an opaque HMAC of the sign-in account id. It cannot be read as
-- a name or email. Only the latest stamp date is kept, not the history.
create table if not exists public.stamp_days (
  user_key text primary key,
  last_stamp_date date not null
);

-- Rewards already given. Only a one-way hash of the code and the time.
-- This makes the "Redeemed" button work only once.
create table if not exists public.redeemed_codes (
  code_hash text primary key,
  redeemed_at timestamptz not null
);

-- Older versions stored customer cards in the database. Remove them.
drop function if exists public.app_redeem(uuid, text, timestamptz);
drop function if exists public.app_record_stamp(uuid, timestamptz);
drop function if exists public.app_state(uuid, timestamptz);
drop table if exists public.stamps;
drop table if exists public.stamp_cards;

-- ---------------------------------------------------------------------------
-- Helpers (server only). All times are checked in Asia/Kolkata (IST).
-- ---------------------------------------------------------------------------

-- Opening window for one IST date, as JSON:
-- { closed, open: "HH:MM" | null, close: "HH:MM" | null, label }
create or replace function public.app_day_window(p_date date)
returns jsonb
language plpgsql
stable
security definer
set search_path = public, pg_temp
as $$
declare
  v_holiday public.holidays%rowtype;
  v_hours public.business_hours%rowtype;
begin
  select * into v_holiday from public.holidays h where h.holiday_date = p_date;
  if found then
    if v_holiday.is_closed then
      return jsonb_build_object(
        'closed', true,
        'open', null,
        'close', null,
        'label', coalesce(nullif(btrim(v_holiday.label), ''), 'Holiday')
      );
    end if;
    return jsonb_build_object(
      'closed', false,
      'open', to_char(v_holiday.open_time, 'HH24:MI'),
      'close', to_char(v_holiday.close_time, 'HH24:MI'),
      'label', coalesce(nullif(btrim(v_holiday.label), ''), 'Special hours')
    );
  end if;

  select * into v_hours from public.business_hours b
  where b.day_of_week = extract(dow from p_date)::smallint;

  if not found or v_hours.is_closed then
    return jsonb_build_object('closed', true, 'open', null, 'close', null, 'label', null);
  end if;

  return jsonb_build_object(
    'closed', false,
    'open', to_char(v_hours.open_time, 'HH24:MI'),
    'close', to_char(v_hours.close_time, 'HH24:MI'),
    'label', null
  );
end;
$$;

-- Is the hotel open at p_now? If not, when is the next opening?
-- { is_open, close_at, next_open_at, today_label }
create or replace function public.app_business_status(p_now timestamptz)
returns jsonb
language plpgsql
stable
security definer
set search_path = public, pg_temp
as $$
declare
  v_local timestamp := p_now at time zone 'Asia/Kolkata';
  v_date date := v_local::date;
  v_time time := v_local::time;
  v_window jsonb;
  v_open time;
  v_close time;
  v_close_at timestamptz;
  v_next timestamptz;
  v_offset integer;
  v_day date;
  v_candidate timestamptz;
begin
  v_window := public.app_day_window(v_date);
  if not (v_window->>'closed')::boolean then
    v_open := (v_window->>'open')::time;
    v_close := (v_window->>'close')::time;
    if v_time >= v_open and v_time < v_close then
      v_close_at := ((v_date + v_close) at time zone 'Asia/Kolkata');
      return jsonb_build_object(
        'is_open', true,
        'close_at', v_close_at,
        'next_open_at', null,
        'today_label', v_window->>'label'
      );
    end if;
  end if;

  for v_offset in 0..8 loop
    v_day := v_date + v_offset;
    v_window := public.app_day_window(v_day);
    if not (v_window->>'closed')::boolean then
      v_candidate := ((v_day + (v_window->>'open')::time) at time zone 'Asia/Kolkata');
      if v_candidate > p_now then
        v_next := v_candidate;
        exit;
      end if;
    end if;
  end loop;

  return jsonb_build_object(
    'is_open', false,
    'close_at', null,
    'next_open_at', v_next,
    'today_label', public.app_day_window(v_date)->>'label'
  );
end;
$$;

-- Counter page server config. Contains the QR secret, so service role only.
create or replace function public.app_get_counter_config()
returns jsonb
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select jsonb_build_object(
    'qr_secret', qr_secret,
    'qr_window_seconds', qr_window_seconds,
    'card_size', card_size
  )
  from public.stamp_settings where id = 1;
$$;

-- Claim one stamp date for a customer. Returns true only when no stamp was
-- given to this customer on this India date yet. This blocks a second stamp
-- from the same day, a restored old card, or a second phone.
create or replace function public.app_claim_stamp_day(p_user_key text, p_date date)
returns boolean
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_rows integer := 0;
begin
  if p_user_key is null or btrim(p_user_key) = '' or p_date is null then
    return false;
  end if;

  insert into public.stamp_days (user_key, last_stamp_date)
  values (left(p_user_key, 64), p_date)
  on conflict (user_key) do update
    set last_stamp_date = excluded.last_stamp_date
    where public.stamp_days.last_stamp_date < excluded.last_stamp_date;

  get diagnostics v_rows = row_count;
  return v_rows > 0;
end;
$$;

-- Last stamp date for a customer as text ('YYYY-MM-DD'), or '' if none.
create or replace function public.app_last_stamp_date(p_user_key text)
returns text
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select coalesce(
    (select to_char(d.last_stamp_date, 'YYYY-MM-DD')
     from public.stamp_days d
     where d.user_key = left(coalesce(p_user_key, ''), 64)),
    ''
  );
$$;

-- Mark a reward code as given. Returns true only the first time.
create or replace function public.app_claim_reward(p_code_hash text, p_now timestamptz)
returns boolean
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_rows integer := 0;
begin
  if p_code_hash is null or btrim(p_code_hash) = '' then
    return false;
  end if;

  insert into public.redeemed_codes (code_hash, redeemed_at)
  values (left(p_code_hash, 128), coalesce(p_now, now()))
  on conflict (code_hash) do nothing;

  get diagnostics v_rows = row_count;
  return v_rows > 0;
end;
$$;

-- ---------------------------------------------------------------------------
-- Owner settings (hours and holidays). Called by the owner page only.
-- ---------------------------------------------------------------------------

create or replace function public.app_owner_get_settings()
returns jsonb
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select jsonb_build_object(
    'timezone', 'Asia/Kolkata',
    'hours', coalesce((
      select jsonb_agg(jsonb_build_object(
        'day_of_week', day_of_week,
        'is_closed', is_closed,
        'open_time', to_char(open_time, 'HH24:MI'),
        'close_time', to_char(close_time, 'HH24:MI')
      ) order by day_of_week)
      from public.business_hours
    ), '[]'::jsonb),
    'holidays', coalesce((
      select jsonb_agg(jsonb_build_object(
        'holiday_date', to_char(holiday_date, 'YYYY-MM-DD'),
        'label', label,
        'is_closed', is_closed,
        'open_time', case when open_time is null then null else to_char(open_time, 'HH24:MI') end,
        'close_time', case when close_time is null then null else to_char(close_time, 'HH24:MI') end
      ) order by holiday_date)
      from public.holidays
    ), '[]'::jsonb)
  );
$$;

create or replace function public.app_owner_set_hours(
  p_day integer,
  p_closed boolean,
  p_open_time text,
  p_close_time text
)
returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_closed boolean := coalesce(p_closed, false);
  v_open text := nullif(btrim(coalesce(p_open_time, '')), '');
  v_close text := nullif(btrim(coalesce(p_close_time, '')), '');
begin
  if p_day is null or p_day < 0 or p_day > 6 then
    return jsonb_build_object('ok', false, 'reason', 'invalid_day');
  end if;

  if not v_closed then
    if v_open is null or v_close is null
      or v_open !~ '^([01][0-9]|2[0-3]):[0-5][0-9]$'
      or v_close !~ '^([01][0-9]|2[0-3]):[0-5][0-9]$' then
      return jsonb_build_object('ok', false, 'reason', 'invalid_hours');
    end if;
    if v_close::time <= v_open::time then
      return jsonb_build_object('ok', false, 'reason', 'close_before_open');
    end if;
  end if;

  insert into public.business_hours (day_of_week, is_closed, open_time, close_time)
  values (
    p_day::smallint,
    v_closed,
    coalesce(v_open::time, '08:00'),
    coalesce(v_close::time, '21:00')
  )
  on conflict (day_of_week) do update
    set is_closed = excluded.is_closed,
        open_time = excluded.open_time,
        close_time = excluded.close_time;

  return jsonb_build_object('ok', true, 'settings', public.app_owner_get_settings());
end;
$$;

create or replace function public.app_owner_set_holiday(
  p_date date,
  p_label text,
  p_closed boolean,
  p_open_time text,
  p_close_time text
)
returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_closed boolean := coalesce(p_closed, true);
  v_open text := nullif(btrim(coalesce(p_open_time, '')), '');
  v_close text := nullif(btrim(coalesce(p_close_time, '')), '');
  v_label text := left(coalesce(nullif(btrim(coalesce(p_label, '')), ''), 'Holiday'), 80);
begin
  if p_date is null then
    return jsonb_build_object('ok', false, 'reason', 'invalid_date');
  end if;

  if not v_closed then
    if v_open is null or v_close is null
      or v_open !~ '^([01][0-9]|2[0-3]):[0-5][0-9]$'
      or v_close !~ '^([01][0-9]|2[0-3]):[0-5][0-9]$' then
      return jsonb_build_object('ok', false, 'reason', 'invalid_hours');
    end if;
    if v_close::time <= v_open::time then
      return jsonb_build_object('ok', false, 'reason', 'close_before_open');
    end if;
  end if;

  insert into public.holidays (holiday_date, label, is_closed, open_time, close_time)
  values (
    p_date,
    v_label,
    v_closed,
    case when v_closed then null else v_open::time end,
    case when v_closed then null else v_close::time end
  )
  on conflict (holiday_date) do update
    set label = excluded.label,
        is_closed = excluded.is_closed,
        open_time = excluded.open_time,
        close_time = excluded.close_time;

  return jsonb_build_object('ok', true, 'settings', public.app_owner_get_settings());
end;
$$;

create or replace function public.app_owner_delete_holiday(p_date date)
returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $$
begin
  if p_date is not null then
    delete from public.holidays h where h.holiday_date = p_date;
  end if;
  return jsonb_build_object('ok', true, 'settings', public.app_owner_get_settings());
end;
$$;

-- ---------------------------------------------------------------------------
-- Access control: the site server uses the service role key. Nobody else
-- (anon or signed-in browser) can read or write these tables or functions.
-- ---------------------------------------------------------------------------

do $$
declare
  r text;
begin
  foreach r in array array['stamp_settings', 'business_hours', 'holidays', 'stamp_days', 'redeemed_codes'] loop
    execute format('alter table public.%I enable row level security', r);
    if exists (select 1 from pg_roles where rolname = 'anon') then
      execute format('revoke all on table public.%I from anon, authenticated', r);
    end if;
    if exists (select 1 from pg_roles where rolname = 'service_role') then
      execute format('grant all on table public.%I to service_role', r);
    end if;
  end loop;

  revoke all on function public.app_day_window(date) from public;
  revoke all on function public.app_business_status(timestamptz) from public;
  revoke all on function public.app_get_counter_config() from public;
  revoke all on function public.app_claim_stamp_day(text, date) from public;
  revoke all on function public.app_last_stamp_date(text) from public;
  revoke all on function public.app_claim_reward(text, timestamptz) from public;
  revoke all on function public.app_owner_get_settings() from public;
  revoke all on function public.app_owner_set_hours(integer, boolean, text, text) from public;
  revoke all on function public.app_owner_set_holiday(date, text, boolean, text, text) from public;
  revoke all on function public.app_owner_delete_holiday(date) from public;

  if exists (select 1 from pg_roles where rolname = 'service_role') then
    grant execute on function public.app_day_window(date) to service_role;
    grant execute on function public.app_business_status(timestamptz) to service_role;
    grant execute on function public.app_get_counter_config() to service_role;
    grant execute on function public.app_claim_stamp_day(text, date) to service_role;
    grant execute on function public.app_last_stamp_date(text) to service_role;
    grant execute on function public.app_claim_reward(text, timestamptz) to service_role;
    grant execute on function public.app_owner_get_settings() to service_role;
    grant execute on function public.app_owner_set_hours(integer, boolean, text, text) to service_role;
    grant execute on function public.app_owner_set_holiday(date, text, boolean, text, text) to service_role;
    grant execute on function public.app_owner_delete_holiday(date) to service_role;
  end if;
end;
$$;
