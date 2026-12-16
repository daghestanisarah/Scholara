-- Backend step 1, part 5 (D-061): several study-session changes in one step (D-048): a repeating
-- session's "this / following / all" edit or delete, a new series, and the Undo of each.
-- All or nothing: any error rolls the whole call back. `security invoker`: it runs as the student, so
-- row-level security applies exactly as for direct requests (another student's session is "not found").
--
--   p_series  repeat rules to save: [{ id, interval_weeks, weekdays, until_date, skip_no_class_days }]
--   p_put     whole sessions to save under their own id (they come back if they were deleted):
--             study_sessions columns plus `completed`. `completed_at` is only sent by Undo, to bring
--             back the original time; otherwise a session that stays completed keeps its time.
--   p_remove  ids to delete
--   p_add     new sessions (study_sessions columns, always not completed)
--
-- Returns what the app shows and what Undo needs:
--   before / series_before  the rows of p_put and p_remove as they were, and their rules
--   after                   the saved p_put rows, and the other sessions of the rules that were saved
--   added                   the new rows, in the order of p_add
--   series                  the rules of `after` and `added`
create function public.apply_session_batch(p_series jsonb, p_put jsonb, p_remove uuid[], p_add jsonb) returns jsonb
language plpgsql security invoker set search_path = '' as $$
declare
  v_user uuid := auth.uid();
  v_item jsonb;
  v_row public.study_sessions;
  v_put_ids uuid[];
  v_touched uuid[];
  v_added_ids uuid[] := '{}';
  v_before jsonb;
  v_series_before jsonb;
  v_result jsonb;
begin
  if v_user is null then
    raise exception 'Sign in first' using errcode = '42501';
  end if;
  if jsonb_typeof(p_series) is distinct from 'array' or jsonb_typeof(p_put) is distinct from 'array'
     or jsonb_typeof(p_add) is distinct from 'array' or p_remove is null then
    raise exception 'p_series, p_put, p_remove and p_add must be lists' using errcode = '22023';
  end if;

  select coalesce(array_agg((t.item ->> 'id')::uuid), '{}') into v_put_ids from jsonb_array_elements(p_put) as t(item);
  v_touched := v_put_ids || p_remove;
  if array_position(v_touched, null) is not null
     or (select count(distinct t.id) from unnest(v_touched) as t(id)) <> cardinality(v_touched) then
    raise exception 'Each session can appear only once' using errcode = '22023';
  end if;

  -- Hold the sessions while they change (another tab may be saving too), then remember them for Undo
  perform 1 from public.study_sessions where id = any (v_touched) order by id for update;
  if exists (
    select 1 from unnest(p_remove) as t(id)
    where not exists (select 1 from public.study_sessions s where s.id = t.id)
  ) then
    raise exception 'Study session not found' using errcode = 'P0002';
  end if;
  select coalesce(jsonb_agg(to_jsonb(s) order by s.starts_at, s.id), '[]') into v_before
  from public.study_sessions s where s.id = any (v_touched);
  select coalesce(jsonb_agg(to_jsonb(r)), '[]') into v_series_before
  from public.session_series r
  where r.id in (select s.series_id from public.study_sessions s where s.id = any (v_touched));

  -- The rules first: the sessions point at them
  insert into public.session_series (user_id, id, interval_weeks, weekdays, until_date, skip_no_class_days)
  select v_user, r.id, r.interval_weeks, r.weekdays, r.until_date, r.skip_no_class_days
  from jsonb_populate_recordset(null::public.session_series, p_series) r
  on conflict (user_id, id) do update set
    interval_weeks = excluded.interval_weeks,
    weekdays = excluded.weekdays,
    until_date = excluded.until_date,
    skip_no_class_days = excluded.skip_no_class_days;

  for v_item in select t.item from jsonb_array_elements(p_put) as t(item) loop
    v_row := jsonb_populate_record(null::public.study_sessions, v_item);
    -- An item deleted in the meantime takes its link with it (D-030), so Undo still works
    v_row.assignment_id := (select i.id from public.assignments i where i.id = v_row.assignment_id);
    v_row.project_id := (select i.id from public.projects i where i.id = v_row.project_id);
    v_row.exam_id := (select i.id from public.exams i where i.id = v_row.exam_id);
    v_row.material_id := (select i.id from public.materials i where i.id = v_row.material_id);
    v_row.task_id := (select i.id from public.study_tasks i where i.id = v_row.task_id);
    if coalesce((v_item ->> 'completed')::boolean, false) then
      v_row.completed_at := coalesce(
        v_row.completed_at,
        (select s.completed_at from public.study_sessions s where s.id = v_row.id),
        now()
      );
    else
      v_row.completed_at := null;
    end if;

    update public.study_sessions set
      course_id = v_row.course_id,
      title = v_row.title,
      type = v_row.type,
      starts_at = v_row.starts_at,
      ends_at = v_row.ends_at,
      completed_at = v_row.completed_at,
      is_auto_generated = coalesce(v_row.is_auto_generated, false),
      notes = v_row.notes,
      reason = v_row.reason,
      detached = coalesce(v_row.detached, false),
      series_id = v_row.series_id,
      series_slot = v_row.series_slot,
      assignment_id = v_row.assignment_id,
      project_id = v_row.project_id,
      exam_id = v_row.exam_id,
      material_id = v_row.material_id,
      task_id = v_row.task_id
    where id = v_row.id;
    if not found then
      insert into public.study_sessions (
        id, user_id, course_id, title, type, starts_at, ends_at, completed_at, is_auto_generated, notes, reason,
        detached, series_id, series_slot, assignment_id, project_id, exam_id, material_id, task_id
      ) values (
        v_row.id, v_user, v_row.course_id, v_row.title, v_row.type, v_row.starts_at, v_row.ends_at, v_row.completed_at,
        coalesce(v_row.is_auto_generated, false), v_row.notes, v_row.reason, coalesce(v_row.detached, false),
        v_row.series_id, v_row.series_slot, v_row.assignment_id, v_row.project_id, v_row.exam_id, v_row.material_id, v_row.task_id
      );
    end if;
  end loop;

  delete from public.study_sessions where id = any (p_remove);

  for v_item in select t.item from jsonb_array_elements(p_add) with ordinality as t(item, ord) order by t.ord loop
    v_row := jsonb_populate_record(null::public.study_sessions, v_item);
    insert into public.study_sessions (
      user_id, course_id, title, type, starts_at, ends_at, is_auto_generated, notes, reason,
      detached, series_id, series_slot, assignment_id, project_id, exam_id, material_id, task_id
    ) values (
      v_user, v_row.course_id, v_row.title, v_row.type, v_row.starts_at, v_row.ends_at,
      coalesce(v_row.is_auto_generated, false), v_row.notes, v_row.reason, coalesce(v_row.detached, false),
      v_row.series_id, v_row.series_slot, v_row.assignment_id, v_row.project_id, v_row.exam_id, v_row.material_id, v_row.task_id
    )
    returning id into v_row.id;
    v_added_ids := v_added_ids || v_row.id;
  end loop;

  -- A rule no session uses any more goes away
  delete from public.session_series r
  where r.user_id = v_user
    and not exists (select 1 from public.study_sessions s where s.user_id = r.user_id and s.series_id = r.id);

  with shown as (
    select s.* from public.study_sessions s
    where s.id = any (v_put_ids)
       or s.id = any (v_added_ids)
       or s.series_id in (select t.item ->> 'id' from jsonb_array_elements(p_series) as t(item))
  )
  select jsonb_build_object(
    'before', v_before,
    'series_before', v_series_before,
    'after', coalesce((select jsonb_agg(to_jsonb(s) order by s.starts_at, s.id) from shown s where s.id <> all (v_added_ids)), '[]'),
    'added', coalesce((select jsonb_agg(to_jsonb(s) order by array_position(v_added_ids, s.id)) from shown s where s.id = any (v_added_ids)), '[]'),
    'series', coalesce((select jsonb_agg(to_jsonb(r)) from public.session_series r where r.id in (select s.series_id from shown s)), '[]')
  ) into v_result;
  return v_result;
end;
$$;

revoke execute on function public.apply_session_batch(jsonb, jsonb, uuid[], jsonb) from public, anon;
grant execute on function public.apply_session_batch(jsonb, jsonb, uuid[], jsonb) to authenticated;
