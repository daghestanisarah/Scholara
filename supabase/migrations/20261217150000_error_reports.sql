-- Reliability basics (D-065): automatic error reports, in our own database.
-- The app adds a cleaned report when something crashes; only the project owner reads them, in the
-- dashboard (Table editor → error_reports). Unlike the student's own data, students can add reports
-- but never read, change or delete them.

create table public.error_reports (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  -- Reports stay when the account is deleted, without saying whose they were
  user_id uuid default auth.uid() references auth.users (id) on delete set null,
  kind text not null check (kind in ('render', 'chunk', 'unhandled', 'promise')),
  message text not null,
  stack text,
  -- The route's pattern (/courses/:courseId), never the address itself
  route text,
  app_version text,
  user_agent text
);

-- For the hourly limit below, and for the cleanup
create index error_reports_user_created_idx on public.error_reports (user_id, created_at);
create index error_reports_created_idx on public.error_reports (created_at);

alter table public.error_reports enable row level security;

create policy "Students add their own error reports" on public.error_reports
  for insert to authenticated with check (user_id = (select auth.uid()));

-- Only these columns: id, created_at and user_id always get their defaults (a false created_at
-- would get around the hourly limit)
revoke all on table public.error_reports from public, anon, authenticated;
grant insert (kind, message, stack, route, app_version, user_agent) on public.error_reports to authenticated;

-- Cuts long texts, and skips a student's report without an error when they already have 20 in the
-- last hour. `security definer`, because students can't read the table the count needs.
create function private.limit_error_report() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  -- One report of a student at a time, so reports sent together are counted too
  perform pg_advisory_xact_lock(hashtextextended(new.user_id::text, 0));
  if (
    select count(*) from public.error_reports
    where user_id = new.user_id and created_at > now() - interval '1 hour'
  ) >= 20 then
    return null;
  end if;
  new.message := left(new.message, 500);
  new.stack := left(new.stack, 4000);
  new.route := left(new.route, 200);
  new.app_version := left(new.app_version, 64);
  new.user_agent := left(new.user_agent, 300);
  return new;
end;
$$;
revoke execute on function private.limit_error_report() from public, anon, authenticated;

create trigger error_reports_limit before insert on public.error_reports
  for each row execute function private.limit_error_report();

-- Deletes reports older than 90 days and returns how many. Run by the project owner (SQL editor, or
-- a schedule later: ARCHITECTURE → "Errors and updates"); nothing runs it yet.
create function private.delete_old_error_reports() returns integer
language plpgsql security invoker set search_path = '' as $$
declare
  v_deleted integer;
begin
  delete from public.error_reports where created_at < now() - interval '90 days';
  get diagnostics v_deleted = row_count;
  return v_deleted;
end;
$$;
revoke execute on function private.delete_old_error_reports() from public, anon, authenticated;
