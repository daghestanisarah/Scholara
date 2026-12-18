-- Backend step 3b (D-069): the student's week start and credit system.
-- Only adds columns, widens `courses.credits` (whole numbers 0–12 → half steps 0–30) and replaces two
-- functions with versions that also accept the old input, so it can run before or after the code.

-- ── Week start ───────────────────────────────────────────────────────
-- "This week", weekly targets, the pace grace period and teaching weeks start on this day, at 00:00
-- in the student's time zone (D-068). The app works the weeks out; the database only stores it.
alter table public.preferences
  add column week_start text not null default 'monday'
    check (week_start in ('saturday', 'sunday', 'monday'));

-- ── Credit system ────────────────────────────────────────────────────
-- Labels, the form's limits and the suggested weekly target follow it. Switching never converts the
-- numbers already entered.
alter table public.profiles
  add column credit_system text not null default 'credit_hours'
    check (credit_system in ('credit_hours', 'ects', 'none'));

-- Credits in half steps, up to 30 (ECTS). The database allows the widest range for every system:
-- tying a course to the profile's system would need a trigger that also blocks switching systems.
alter table public.courses drop constraint courses_credits_check;
alter table public.courses alter column credits type numeric(3, 1) using credits::numeric;
alter table public.courses
  add constraint courses_credits_check check (credits >= 0 and credits <= 30 and mod(credits * 2, 1) = 0);

-- ── save_course: credits as a number, not an integer ──────────────────
-- Same as 20261217120000_save_course_weekly_target.sql, except `::numeric` for credits
-- (the old `::integer` refused 7.5). Signature and grants stay as they are.
create or replace function public.save_course(p_course jsonb, p_meetings jsonb, p_id uuid default null) returns uuid
language plpgsql security invoker set search_path = '' as $$
declare
  v_id uuid;
  -- Missing or null = leave the target as it is
  v_goal numeric := (p_course ->> 'weekly_goal_hours')::numeric;
begin
  if jsonb_typeof(p_meetings) is distinct from 'array' then
    raise exception 'p_meetings must be an array' using errcode = '22023';
  end if;
  if v_goal is not null and (v_goal < 0.5 or v_goal > 20 or mod(v_goal, 0.5) <> 0) then
    raise exception 'A weekly study target is 0.5 to 20 hours, in half hours' using errcode = '22023';
  end if;

  if p_id is null then
    insert into public.courses (code, title, description, instructor, credits, color)
    values (
      p_course ->> 'code', p_course ->> 'title', coalesce(p_course ->> 'description', ''),
      coalesce(p_course ->> 'instructor', ''), (p_course ->> 'credits')::numeric, p_course ->> 'color'
    )
    returning id into v_id;
  else
    update public.courses set
      code = p_course ->> 'code',
      title = p_course ->> 'title',
      description = coalesce(p_course ->> 'description', ''),
      instructor = coalesce(p_course ->> 'instructor', ''),
      credits = (p_course ->> 'credits')::numeric,
      color = p_course ->> 'color'
    where id = p_id
    returning id into v_id;
    if v_id is null then
      raise exception 'Course not found' using errcode = 'P0002';
    end if;
  end if;

  -- The class times are replaced as a whole, in the order given
  delete from public.class_meetings where course_id = v_id;
  insert into public.class_meetings (course_id, sort_order, day, start_time, end_time, location, type)
  select v_id, (t.ord - 1)::integer, (t.m ->> 'day')::public.weekday, (t.m ->> 'start_time')::time,
         (t.m ->> 'end_time')::time, coalesce(t.m ->> 'location', ''), t.m ->> 'type'
  from jsonb_array_elements(p_meetings) with ordinality as t(m, ord);

  -- The rest of the progress record (hours, topics, history) stays as it is
  if v_goal is not null then
    insert into public.study_progress (course_id, weekly_goal_hours) values (v_id, v_goal)
    on conflict (user_id, course_id) do update set weekly_goal_hours = excluded.weekly_goal_hours;
  end if;

  return v_id;
end;
$$;

-- ── Sign-up takes the browser's week start ───────────────────────────
-- Same as in 20261218100000_time_zone.sql, plus `week_start` from the metadata (the browser's
-- `Intl.Locale` week info); anything else becomes Monday, so signing up never fails over it.
create or replace function private.handle_new_user() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  v_zone text := btrim(coalesce(new.raw_user_meta_data ->> 'time_zone', ''));
  v_week_start text := coalesce(new.raw_user_meta_data ->> 'week_start', '');
begin
  if not exists (select 1 from pg_catalog.pg_timezone_names where name = v_zone) then
    v_zone := 'UTC';
  end if;
  if v_week_start not in ('saturday', 'sunday', 'monday') then
    v_week_start := 'monday';
  end if;
  insert into public.profiles (user_id, first_name, last_name, email, time_zone, teaching_week_one)
  values (
    new.id,
    left(btrim(coalesce(new.raw_user_meta_data ->> 'first_name', '')), 100),
    left(btrim(coalesce(new.raw_user_meta_data ->> 'last_name', '')), 100),
    coalesce(new.email, ''),
    v_zone,
    -- A Monday; the app counts teaching weeks from the start of the student's week containing it
    (date_trunc('week', now() at time zone v_zone))::date
  );
  insert into public.preferences (user_id, week_start) values (new.id, v_week_start);
  return new;
end;
$$;

comment on column public.profiles.teaching_week_one is
  'A day of teaching week 1 (a Monday), for students without a semester calendar. Set at sign-up from the week in the student''s zone; the app counts weeks from the start of the student''s week containing it.';
