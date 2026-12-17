-- The weekly study target per course (D-064): `save_course` also saves it, in the same step as the
-- course and its class times. It lives in study_progress.weekly_goal_hours, where the course pace
-- reads it. Still `security invoker`: row-level security applies, and a Moodle course can get a
-- target because the D-030 guard is on `courses`, not on the student's planning.
-- The signature (and so the grants) stay as they are.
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
      coalesce(p_course ->> 'instructor', ''), (p_course ->> 'credits')::integer, p_course ->> 'color'
    )
    returning id into v_id;
  else
    update public.courses set
      code = p_course ->> 'code',
      title = p_course ->> 'title',
      description = coalesce(p_course ->> 'description', ''),
      instructor = coalesce(p_course ->> 'instructor', ''),
      credits = (p_course ->> 'credits')::integer,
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
