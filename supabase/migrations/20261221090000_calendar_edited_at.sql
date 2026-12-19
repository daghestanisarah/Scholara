-- When the student last changed the semester calendar by hand (D-070): Settings says
-- "calendar.pdf, uploaded 12 Dec · edited 18 Dec", or "Entered by you, 18 Dec".
-- Set by every add, change or delete of a date the student makes, and by the dates form; cleared by an
-- import. A date removed along with its course or its calendar (a cascade) doesn't count.

alter table public.academic_calendars add column edited_at timestamptz;

comment on column public.academic_calendars.edited_at is
  'Last change by hand (a date added, changed or deleted, or the dates form saved); null after an import.';

-- Statement-level, for the signed-in student's own calendar (row-level security applies: invoker)
create function private.mark_calendar_edited() returns trigger
language plpgsql security invoker set search_path = '' as $$
begin
  update public.academic_calendars set edited_at = now() where user_id = auth.uid();
  return null;
end;
$$;

revoke execute on function private.mark_calendar_edited() from public, anon, authenticated;

-- Depth 0: the student's own statement. A cascade runs inside a foreign-key trigger (depth 1).
create trigger academic_events_mark_edited after insert or update or delete on public.academic_events
  for each statement when (pg_trigger_depth() = 0) execute function private.mark_calendar_edited();

-- Saving a whole calendar: an import is not an edit; the dates form is (its last step overrides the
-- trigger's mark from the delete and insert above it).
create or replace function public.save_academic_calendar(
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

  update public.academic_calendars set edited_at = case when p_keep_upload then now() end where user_id = v_user;
end;
$$;
