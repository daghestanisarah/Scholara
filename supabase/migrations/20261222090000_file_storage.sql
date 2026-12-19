-- Backend step 3d (D-071): files in Supabase Storage.
-- Three private buckets; every file lives under "<user id>/" and only its student reaches it.
-- A student's files together may take up private.storage_quota_bytes() (500 MB to start).

-- ── Buckets ───────────────────────────────────────────────────────────
-- Sizes per file: materials 25 MB, calendar files 10 MB, profile photos 512 KB. The app also
-- checks the type and the first bytes before uploading; the buckets refuse other content types.

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types) values
  ('materials', 'materials', false, 25 * 1024 * 1024, array[
    'application/pdf',
    'application/vnd.ms-powerpoint',
    'application/vnd.openxmlformats-officedocument.presentationml.presentation',
    'application/msword',
    'application/vnd.openxmlformats-officedocument.wordprocessingml.document'
  ]),
  ('calendars', 'calendars', false, 10 * 1024 * 1024, array[
    'application/pdf',
    'application/msword',
    'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    'text/calendar',
    'image/jpeg',
    'image/png',
    'image/webp'
  ]),
  ('avatars', 'avatars', false, 512 * 1024, array['image/jpeg', 'image/png', 'image/webp'])
on conflict (id) do update
  set public = excluded.public, file_size_limit = excluded.file_size_limit, allowed_mime_types = excluded.allowed_mime_types;

-- ── Who reaches which file ────────────────────────────────────────────
-- The first folder of the path is the owner's user id.

create policy "own files: read" on storage.objects for select to authenticated
  using (bucket_id in ('materials', 'calendars', 'avatars') and (storage.foldername(name))[1] = (select auth.uid())::text);

create policy "own files: upload" on storage.objects for insert to authenticated
  with check (bucket_id in ('materials', 'calendars', 'avatars') and (storage.foldername(name))[1] = (select auth.uid())::text);

create policy "own files: replace" on storage.objects for update to authenticated
  using (bucket_id in ('materials', 'calendars', 'avatars') and (storage.foldername(name))[1] = (select auth.uid())::text)
  with check (bucket_id in ('materials', 'calendars', 'avatars') and (storage.foldername(name))[1] = (select auth.uid())::text);

create policy "own files: delete" on storage.objects for delete to authenticated
  using (bucket_id in ('materials', 'calendars', 'avatars') and (storage.foldername(name))[1] = (select auth.uid())::text);

-- ── The quota ─────────────────────────────────────────────────────────
-- The one place it is set. Storage writes a file's row once its bytes are stored, with the exact
-- size in metadata.size (checked on the local stack: the upload rule itself only sees the request's
-- length), so a trigger on that row enforces the quota.

create function private.storage_quota_bytes() returns bigint
language sql immutable set search_path = '' as $$
  select 500::bigint * 1024 * 1024
$$;

comment on function private.storage_quota_bytes() is 'What one student''s files may take up in Storage, in bytes (D-071).';

-- Bytes the student's files take up, without the file at p_bucket/p_name (the one being replaced:
-- an upsert reaches the insert trigger before Postgres sees the conflict, so ids don't match)
create function private.storage_used_bytes(p_owner text, p_bucket text default null, p_name text default null) returns bigint
language sql stable security definer set search_path = '' as $$
  select coalesce(sum((metadata ->> 'size')::bigint), 0)
  from storage.objects
  where bucket_id in ('materials', 'calendars', 'avatars')
    and (storage.foldername(name))[1] = p_owner
    and not (bucket_id is not distinct from p_bucket and name is not distinct from p_name)
$$;

create function private.check_storage_quota() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  v_owner text := (storage.foldername(new.name))[1];
  v_size bigint := coalesce((new.metadata ->> 'size')::bigint, 0);
begin
  if new.bucket_id not in ('materials', 'calendars', 'avatars') or v_size = 0 then
    return new;
  end if;
  -- Two uploads at once can't both slip under the quota
  perform pg_advisory_xact_lock(hashtext('storage quota ' || v_owner));
  if private.storage_used_bytes(v_owner, new.bucket_id, new.name) + v_size > private.storage_quota_bytes() then
    -- 53100 (disk_full): the app shows "Your storage is full"
    raise exception 'Storage quota of % bytes reached', private.storage_quota_bytes() using errcode = '53100';
  end if;
  return new;
end;
$$;

revoke execute on function private.storage_quota_bytes() from public, anon;
revoke execute on function private.storage_used_bytes(text, text, text) from public, anon, authenticated;
revoke execute on function private.check_storage_quota() from public, anon, authenticated;

create trigger objects_check_storage_quota before insert or update of metadata on storage.objects
  for each row execute function private.check_storage_quota();

-- What the signed-in student uses and may use, for the app's messages
create function public.storage_usage() returns table (used_bytes bigint, quota_bytes bigint)
language sql stable security definer set search_path = '' as $$
  select private.storage_used_bytes((select auth.uid())::text), private.storage_quota_bytes()
  where (select auth.uid()) is not null
$$;

revoke execute on function public.storage_usage() from public, anon;
grant execute on function public.storage_usage() to authenticated;

-- ── Where each file is ────────────────────────────────────────────────
-- A path is always in its owner's folder. Null: no stored file (a material from before step 3d, a
-- pasted calendar, no photo).

alter table public.materials add column file_path text
  check (file_path is null or (kind = 'file' and file_path like user_id::text || '/%'));
alter table public.academic_calendars add column file_path text
  check (file_path is null or file_path like user_id::text || '/%');
alter table public.profiles add column avatar_path text
  check (avatar_path is null or avatar_path like user_id::text || '/%');

comment on column public.materials.file_path is 'The file in the materials bucket ("<user id>/<material id>.<ext>"), or null if it was never stored.';
comment on column public.academic_calendars.file_path is 'The imported file in the calendars bucket, or null (pasted text, typed in, or from before step 3d).';
comment on column public.profiles.avatar_path is 'The photo in the avatars bucket. avatar_url (a data URL) is only read for photos from before step 3d.';

-- The calendar's file is saved with it; typed-in dates keep it like the rest of the upload
drop function public.save_academic_calendar(jsonb, text, text, boolean);

create function public.save_academic_calendar(
  p_events jsonb,
  p_file_name text default null,
  p_semester text default null,
  p_keep_upload boolean default false,
  p_file_path text default null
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

  insert into public.academic_calendars as c (user_id, semester, uploaded_at, file_name, file_path)
  values (
    v_user,
    coalesce((select semester from public.profiles where user_id = v_user), ''),
    case when p_keep_upload then null else now() end,
    case when p_keep_upload then null else p_file_name end,
    case when p_keep_upload then null else p_file_path end
  )
  on conflict (user_id) do update
    set semester = excluded.semester,
        uploaded_at = case when p_keep_upload then c.uploaded_at else excluded.uploaded_at end,
        file_name = case when p_keep_upload then c.file_name else excluded.file_name end,
        file_path = case when p_keep_upload then c.file_path else excluded.file_path end;

  delete from public.academic_events where user_id = v_user;
  insert into public.academic_events
  select e.* from jsonb_array_elements(p_events) as t(item), private.academic_event_from_json(t.item) as e;

  update public.academic_calendars set edited_at = case when p_keep_upload then now() end where user_id = v_user;
end;
$$;

comment on function public.save_academic_calendar(jsonb, text, text, boolean, text) is
  'Replaces the student''s semester calendar in one step. p_semester also renames the profile''s semester; p_keep_upload keeps the earlier upload''s time, file name and stored file (dates typed in by hand, D-070); p_file_path is the imported file in Storage (D-071).';

revoke execute on function public.save_academic_calendar(jsonb, text, text, boolean, text) from public, anon;
grant execute on function public.save_academic_calendar(jsonb, text, text, boolean, text) to authenticated;
