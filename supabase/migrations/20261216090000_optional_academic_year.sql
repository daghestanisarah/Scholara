-- Settings → Profile: the year of study is optional (only the name and email are required), so a
-- new account starts without one instead of "Year 1".
alter table public.profiles alter column academic_year drop not null;
alter table public.profiles alter column academic_year drop default;
