-- Vaishnavi Rich Hotel and Caterings - digital stamp card schema.
-- Run this once in Supabase: SQL Editor -> New query -> paste -> Run.
-- It is safe to run again after updates.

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

create table if not exists public.stamp_cards (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  card_no integer not null,
  stamps smallint not null default 0 check (stamps >= 0),
  status text not null default 'active' check (status in ('active', 'complete', 'redeemed')),
  completed_at timestamptz,
  redeemed_at timestamptz,
  redeem_code text unique,
  created_at timestamptz not null default now(),
  unique (user_id, card_no)
);

-- One open card per customer. A new card is created only after redemption.
create unique index if not exists stamp_cards_one_open_per_user
  on public.stamp_cards (user_id)
  where status in ('active', 'complete');

-- One stamp per customer per India date. Enforced by the database.
create table if not exists public.stamps (
  id bigint generated always as identity primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  card_id uuid not null references public.stamp_cards(id) on delete cascade,
  stamp_date date not null,
  stamped_at timestamptz not null,
  unique (user_id, stamp_date)
);

create index if not exists stamps_user_idx on public.stamps (user_id, stamped_at desc);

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

-- Full state for one customer at p_now.
create or replace function public.app_state(p_user_id uuid, p_now timestamptz)
returns jsonb
language plpgsql
stable
security definer
set search_path = public, pg_temp
as $$
declare
  v_size integer;
  v_card public.stamp_cards%rowtype;
  v_card_json jsonb;
  v_today date := (p_now at time zone 'Asia/Kolkata')::date;
  v_already boolean;
begin
  select card_size into v_size from public.stamp_settings where id = 1;
  v_size := coalesce(v_size, 9);

  select * into v_card from public.stamp_cards c
  where c.user_id = p_user_id and c.status in ('active', 'complete')
  order by c.card_no desc
  limit 1;

  if found then
    v_card_json := jsonb_build_object(
      'card_no', v_card.card_no,
      'stamps', v_card.stamps,
      'status', v_card.status,
      'completed_at', v_card.completed_at,
      'redeemed_at', v_card.redeemed_at,
      'redeem_code', case when v_card.status = 'complete' then v_card.redeem_code else null end
    );
  else
    v_card_json := jsonb_build_object(
      'card_no', 0,
      'stamps', 0,
      'status', 'none',
      'completed_at', null,
      'redeemed_at', null,
      'redeem_code', null
    );
  end if;

  select exists(
    select 1 from public.stamps s
    where s.user_id = p_user_id and s.stamp_date = v_today
  ) into v_already;

  return jsonb_build_object(
    'business', public.app_business_status(p_now),
    'card', v_card_json,
    'card_size', v_size,
    'already_stamped_today', v_already,
    'server_time', p_now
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

-- ---------------------------------------------------------------------------
-- Stamp and redeem. These are the only ways a stamp or redemption is written.
-- ---------------------------------------------------------------------------

create or replace function public.app_record_stamp(p_user_id uuid, p_now timestamptz)
returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_date date := (p_now at time zone 'Asia/Kolkata')::date;
  v_biz jsonb;
  v_size integer;
  v_card public.stamp_cards%rowtype;
  v_next_no integer;
  v_code text;
  v_completed boolean := false;
begin
  perform pg_advisory_xact_lock(hashtext('vr_stamp:' || p_user_id::text)::bigint);

  v_biz := public.app_business_status(p_now);
  if not (v_biz->>'is_open')::boolean then
    return jsonb_build_object('ok', false, 'reason', 'closed', 'state', public.app_state(p_user_id, p_now));
  end if;

  select card_size into v_size from public.stamp_settings where id = 1;
  v_size := coalesce(v_size, 9);

  select * into v_card from public.stamp_cards c
  where c.user_id = p_user_id and c.status in ('active', 'complete')
  order by c.card_no desc
  limit 1
  for update;

  if exists(
    select 1 from public.stamps s
    where s.user_id = p_user_id and s.stamp_date = v_date
  ) then
    return jsonb_build_object('ok', false, 'reason', 'already_stamped', 'state', public.app_state(p_user_id, p_now));
  end if;

  if v_card.id is not null and v_card.status = 'complete' then
    return jsonb_build_object('ok', false, 'reason', 'pending_redemption', 'state', public.app_state(p_user_id, p_now));
  end if;

  if v_card.id is null then
    select coalesce(max(c.card_no), 0) + 1 into v_next_no
    from public.stamp_cards c where c.user_id = p_user_id;

    insert into public.stamp_cards (user_id, card_no, stamps, status)
    values (p_user_id, v_next_no, 1, 'active')
    returning * into v_card;
  else
    update public.stamp_cards c
    set stamps = c.stamps + 1
    where c.id = v_card.id
    returning * into v_card;
  end if;

  insert into public.stamps (user_id, card_id, stamp_date, stamped_at)
  values (p_user_id, v_card.id, v_date, p_now);

  if v_card.stamps >= v_size then
    loop
      v_code := 'VR' || translate(
        substr(md5(gen_random_uuid()::text), 1, 6),
        '0123456789abcdef',
        'ABCDEFGHJKLMNPQR'
      );
      begin
        update public.stamp_cards c
        set status = 'complete', completed_at = p_now, redeem_code = v_code
        where c.id = v_card.id;
        exit;
      exception when unique_violation then
        -- Code already used. Try another one.
      end;
    end loop;
    v_completed := true;
  end if;

  return jsonb_build_object(
    'ok', true,
    'reason', case when v_completed then 'completed' else 'stamped' end,
    'state', public.app_state(p_user_id, p_now)
  );
end;
$$;

create or replace function public.app_redeem(p_user_id uuid, p_code text, p_now timestamptz)
returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_card public.stamp_cards%rowtype;
  v_next_no integer;
  v_code text := nullif(upper(btrim(coalesce(p_code, ''))), '');
begin
  perform pg_advisory_xact_lock(hashtext('vr_stamp:' || p_user_id::text)::bigint);

  select * into v_card from public.stamp_cards c
  where c.user_id = p_user_id and c.status = 'complete'
  order by c.card_no desc
  limit 1
  for update;

  if v_card.id is not null then
    if v_code is not null and v_code <> upper(v_card.redeem_code) then
      return jsonb_build_object('ok', false, 'reason', 'invalid_code', 'state', public.app_state(p_user_id, p_now));
    end if;

    update public.stamp_cards c
    set status = 'redeemed', redeemed_at = p_now
    where c.id = v_card.id;

    select coalesce(max(c.card_no), 0) + 1 into v_next_no
    from public.stamp_cards c where c.user_id = p_user_id;

    insert into public.stamp_cards (user_id, card_no, stamps, status)
    values (p_user_id, v_next_no, 0, 'active');

    return jsonb_build_object(
      'ok', true,
      'reason', 'redeemed',
      'redeemed_code', v_card.redeem_code,
      'state', public.app_state(p_user_id, p_now)
    );
  end if;

  if exists(
    select 1 from public.stamp_cards c
    where c.user_id = p_user_id and c.status = 'redeemed'
  ) then
    return jsonb_build_object('ok', false, 'reason', 'already_redeemed', 'state', public.app_state(p_user_id, p_now));
  end if;

  return jsonb_build_object('ok', false, 'reason', 'not_found', 'state', public.app_state(p_user_id, p_now));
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
  foreach r in array array['stamp_settings', 'business_hours', 'holidays', 'stamp_cards', 'stamps'] loop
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
  revoke all on function public.app_state(uuid, timestamptz) from public;
  revoke all on function public.app_get_counter_config() from public;
  revoke all on function public.app_record_stamp(uuid, timestamptz) from public;
  revoke all on function public.app_redeem(uuid, text, timestamptz) from public;
  revoke all on function public.app_owner_get_settings() from public;
  revoke all on function public.app_owner_set_hours(integer, boolean, text, text) from public;
  revoke all on function public.app_owner_set_holiday(date, text, boolean, text, text) from public;
  revoke all on function public.app_owner_delete_holiday(date) from public;

  if exists (select 1 from pg_roles where rolname = 'service_role') then
    grant execute on function public.app_day_window(date) to service_role;
    grant execute on function public.app_business_status(timestamptz) to service_role;
    grant execute on function public.app_state(uuid, timestamptz) to service_role;
    grant execute on function public.app_get_counter_config() to service_role;
    grant execute on function public.app_record_stamp(uuid, timestamptz) to service_role;
    grant execute on function public.app_redeem(uuid, text, timestamptz) to service_role;
    grant execute on function public.app_owner_get_settings() to service_role;
    grant execute on function public.app_owner_set_hours(integer, boolean, text, text) to service_role;
    grant execute on function public.app_owner_set_holiday(date, text, boolean, text, text) to service_role;
    grant execute on function public.app_owner_delete_holiday(date) to service_role;
  end if;
end;
$$;
