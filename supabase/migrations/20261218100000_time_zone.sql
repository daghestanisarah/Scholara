-- The student's time zone (D-068). Every "today", "this week", "overdue" and teaching week is worked
-- out in this zone by the app. Times stay `timestamptz` (points in time) and calendar dates stay `date`.

-- ── profiles.time_zone ───────────────────────────────────────────────

alter table public.profiles add column time_zone text not null default 'UTC';

-- A real IANA zone name from Postgres's own list. A check constraint can't look the list up, so a
-- trigger does, only when the value changes (reading pg_timezone_names isn't free).
create function private.check_time_zone() returns trigger
language plpgsql set search_path = '' as $$
begin
  if tg_op = 'UPDATE' and new.time_zone is not distinct from old.time_zone then
    return new;
  end if;
  if not exists (select 1 from pg_catalog.pg_timezone_names where name = new.time_zone) then
    raise exception 'Unknown time zone: %', left(new.time_zone, 64)
      using errcode = '22023', hint = 'Choose a time zone from the list.';
  end if;
  return new;
end;
$$;
revoke execute on function private.check_time_zone() from public, anon, authenticated;
create trigger profiles_check_time_zone before insert or update of time_zone on public.profiles
  for each row execute function private.check_time_zone();

-- The zones the database accepts, for the app's list (only zones both the browser and the database
-- know are offered, so a choice can never fail to save).
create function public.time_zone_names() returns text[]
language sql stable set search_path = '' as $$
  select coalesce(array_agg(name order by name), '{}') from pg_catalog.pg_timezone_names
$$;
revoke execute on function public.time_zone_names() from public, anon;
grant execute on function public.time_zone_names() to authenticated;

-- ── Sign-up takes the browser's zone ─────────────────────────────────

-- The sign-up form sends `time_zone` (Intl) in the metadata; an unknown or missing one becomes UTC,
-- so signing up never fails over it (the student sees a notice and can pick theirs in Settings).
-- Teaching week 1 defaults to the sign-up week in that zone (was always Asia/Amman).
create or replace function private.handle_new_user() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  v_zone text := btrim(coalesce(new.raw_user_meta_data ->> 'time_zone', ''));
begin
  if not exists (select 1 from pg_catalog.pg_timezone_names where name = v_zone) then
    v_zone := 'UTC';
  end if;
  insert into public.profiles (user_id, first_name, last_name, email, time_zone, teaching_week_one)
  values (
    new.id,
    left(btrim(coalesce(new.raw_user_meta_data ->> 'first_name', '')), 100),
    left(btrim(coalesce(new.raw_user_meta_data ->> 'last_name', '')), 100),
    coalesce(new.email, ''),
    v_zone,
    (date_trunc('week', now() at time zone v_zone))::date
  );
  insert into public.preferences (user_id) values (new.id);
  return new;
end;
$$;

-- Any other insert: the week in UTC, not in Amman
alter table public.profiles alter column teaching_week_one set default (date_trunc('week', now() at time zone 'UTC'))::date;
comment on column public.profiles.teaching_week_one is
  'Monday of teaching week 1, for students without a semester calendar. Set at sign-up from the week in the student''s zone.';
