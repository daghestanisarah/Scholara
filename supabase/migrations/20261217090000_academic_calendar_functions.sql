-- Backend step 1, part 6 (D-062): saving the semester calendar in one step.
-- Both functions are `security invoker`: they run as the student, so row-level security applies
-- exactly as for direct requests. A course-specific date can only point at the student's own course.

-- The columns of one date, from the JSON the browser sends
create function private.academic_event_from_json(p_event jsonb) returns public.academic_events
language sql stable security invoker set search_path = '' as $$
  select jsonb_populate_record(null::public.academic_events, jsonb_build_object(
    'id', gen_random_uuid(),
    'user_id', auth.uid(),
    'title', p_event ->> 'title',
    'category', p_event ->> 'category',
    'start_date', p_event ->> 'start_date',
    'end_date', p_event ->> 'end_date',
    'date_precision', p_event ->> 'date_precision',
    'course_id', p_event ->> 'course_id',
    'note', p_event ->> 'note',
    'source', p_event ->> 'source',
    'confidence', p_event ->> 'confidence',
    'original_text', p_event ->> 'original_text'
  ))
$$;

-- Saves a checked calendar, replacing the current one (all or nothing: if a date is refused, the
-- calendar the student had stays as it was). The semester's name comes from the profile.
create function public.save_academic_calendar(p_events jsonb, p_file_name text default null) returns void
language plpgsql security invoker set search_path = '' as $$
declare
  v_user uuid := auth.uid();
begin
  if v_user is null then
    raise exception 'Not signed in' using errcode = '42501';
  end if;
  if jsonb_typeof(p_events) is distinct from 'array' then
    raise exception 'p_events must be an array' using errcode = '22023';
  end if;

  insert into public.academic_calendars (user_id, semester, uploaded_at, file_name)
  values (
    v_user,
    coalesce((select semester from public.profiles where user_id = v_user), ''),
    now(),
    p_file_name
  )
  on conflict (user_id) do update
    set semester = excluded.semester, uploaded_at = excluded.uploaded_at, file_name = excluded.file_name;

  delete from public.academic_events where user_id = v_user;
  insert into public.academic_events
  select e.* from jsonb_array_elements(p_events) as t(item), private.academic_event_from_json(t.item) as e;
end;
$$;

-- Adds one date the student entered, with a calendar to hold it if there is none yet
create function public.add_academic_event(p_event jsonb) returns public.academic_events
language plpgsql security invoker set search_path = '' as $$
declare
  v_user uuid := auth.uid();
  v_event public.academic_events;
begin
  if v_user is null then
    raise exception 'Not signed in' using errcode = '42501';
  end if;
  insert into public.academic_calendars (user_id, semester)
  values (v_user, coalesce((select semester from public.profiles where user_id = v_user), ''))
  on conflict (user_id) do nothing;

  insert into public.academic_events
  select e.* from private.academic_event_from_json(p_event) as e
  returning * into v_event;
  return v_event;
end;
$$;

revoke execute on function private.academic_event_from_json(jsonb) from public, anon;
grant execute on function private.academic_event_from_json(jsonb) to authenticated;
revoke execute on function public.save_academic_calendar(jsonb, text) from public, anon;
grant execute on function public.save_academic_calendar(jsonb, text) to authenticated;
revoke execute on function public.add_academic_event(jsonb) from public, anon;
grant execute on function public.add_academic_event(jsonb) to authenticated;
