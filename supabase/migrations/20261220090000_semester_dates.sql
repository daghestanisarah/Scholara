-- Backend step 3c (D-070): "Enter your semester dates".
-- save_academic_calendar can also save the semester's name to the profile, in the same transaction,
-- and keep the upload a calendar came from: dates typed in by hand are not an upload, so the time
-- and file name of the earlier upload stay (none for a new calendar).
-- The old two-argument calls still work: both new arguments have defaults.

drop function public.save_academic_calendar(jsonb, text);

create function public.save_academic_calendar(
  p_events jsonb,
  p_file_name text default null,
  p_semester text default null,
  p_keep_upload boolean default false
) returns void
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
  if p_semester is not null then
    if char_length(btrim(p_semester)) not between 1 and 30 then
      raise exception 'The semester''s name is 1 to 30 characters' using errcode = '22023';
    end if;
    update public.profiles set semester = btrim(p_semester) where user_id = v_user;
  end if;

  insert into public.academic_calendars as c (user_id, semester, uploaded_at, file_name)
  values (
    v_user,
    coalesce((select semester from public.profiles where user_id = v_user), ''),
    case when p_keep_upload then null else now() end,
    case when p_keep_upload then null else p_file_name end
  )
  on conflict (user_id) do update
    set semester = excluded.semester,
        uploaded_at = case when p_keep_upload then c.uploaded_at else excluded.uploaded_at end,
        file_name = case when p_keep_upload then c.file_name else excluded.file_name end;

  delete from public.academic_events where user_id = v_user;
  insert into public.academic_events
  select e.* from jsonb_array_elements(p_events) as t(item), private.academic_event_from_json(t.item) as e;
end;
$$;

comment on function public.save_academic_calendar(jsonb, text, text, boolean) is
  'Replaces the student''s semester calendar in one step. p_semester also renames the profile''s semester; p_keep_upload keeps the earlier upload''s time and file (dates typed in by hand, D-070).';

revoke execute on function public.save_academic_calendar(jsonb, text, text, boolean) from public, anon;
grant execute on function public.save_academic_calendar(jsonb, text, text, boolean) to authenticated;
