-- Backend step 1, part 3 (D-059): saving a course and its class times in one step.
-- `security invoker`: it runs as the student, so row-level security and the D-030 guard apply
-- exactly as for direct requests (a Moodle course only takes a new colour; its class times stay editable).

-- p_id null (or left out) = a new course
create function public.save_course(p_course jsonb, p_meetings jsonb, p_id uuid default null) returns uuid
language plpgsql security invoker set search_path = '' as $$
declare
  v_id uuid;
begin
  if jsonb_typeof(p_meetings) is distinct from 'array' then
    raise exception 'p_meetings must be an array' using errcode = '22023';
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

  return v_id;
end;
$$;

revoke execute on function public.save_course(jsonb, jsonb, uuid) from public, anon;
grant execute on function public.save_course(jsonb, jsonb, uuid) to authenticated;
