-- Backend step 1, part 2 (D-058): the profile's email is the account's email.
-- It changes only through Supabase Auth (the confirmation links), which updates the profile with the
-- `on_auth_user_email_changed` trigger; the student can't write it directly.

create function private.guard_profile_email() returns trigger
language plpgsql set search_path = '' as $$
begin
  if private.is_student_request() then
    if tg_op = 'INSERT' then
      new.email := coalesce(auth.jwt() ->> 'email', '');
    elsif new.email is distinct from old.email then
      raise exception 'The email changes through the confirmation links, not here'
        using errcode = '42501';
    end if;
  end if;
  return new;
end;
$$;

create trigger guard_profile_email before insert or update on public.profiles
  for each row execute function private.guard_profile_email();
