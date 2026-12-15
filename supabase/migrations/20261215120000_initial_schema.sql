-- Scholara: the initial schema (backend step 1, D-053–D-056).
--
-- Rules for every table in `public` (see docs/ARCHITECTURE.md → "The Supabase layer"):
-- - Every row belongs to one student: `user_id uuid not null default auth.uid()`, deleted with the account.
-- - Row-level security is ON, with four policies (select, insert, update, delete) that only allow the
--   signed-in student's own rows. The policies are added for every table at the end of this file,
--   and tests/integration checks that no table is without them.
-- - A child row points at its parent with (parent_id, user_id), so it can only reference the same
--   student's rows, never another student's (even with a guessed id).
-- - Times are `timestamptz` (stored in UTC), date-only values are `date`, enums are check constraints.
-- - Deleting a course deletes everything that belongs to it (D-055); deleting an item a session or
--   notification points at only clears that link (`on delete set null`).
-- - Not stored here (later steps): file contents (step 2), AI (step 3), Moodle (step 5).

-- ── Shared value types ───────────────────────────────────────────────

create domain public.weekday as text
  check (value in ('monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday', 'sunday'));
create domain public.priority as text check (value in ('low', 'medium', 'high'));
create domain public.complexity as text check (value in ('low', 'medium', 'high'));
create domain public.task_status as text check (value in ('not_started', 'in_progress', 'submitted', 'graded'));
create domain public.item_source as text check (value in ('moodle', 'student'));

-- Helpers the API doesn't expose (the `private` schema isn't in the API's schema list)
create schema if not exists private;
grant usage on schema private to authenticated, service_role;

-- ── Profile and preferences (one row each per student, made by the signup trigger) ──

create table public.profiles (
  user_id uuid primary key default auth.uid() references auth.users (id) on delete cascade,
  first_name text not null default '',
  last_name text not null default '',
  preferred_name text,
  email text not null default '',
  student_number text not null default '',
  university text not null default '',
  faculty text not null default '',
  major text not null default '',
  academic_year text not null default '1'
    check (academic_year in ('1', '2', '3', '4', '5', '6', 'postgraduate')),
  semester text not null default '',
  -- Monday of teaching week 1: the current week is worked out from it (it was a stored number in the mock).
  -- Default: the week the student signs up. Time zones per student are backend step 2.
  teaching_week_one date not null default (date_trunc('week', now() at time zone 'Asia/Amman'))::date,
  -- A small data URL (256×256 JPEG, about 20 KB) until step 2 moves photos to storage
  avatar_url text check (avatar_url is null or length(avatar_url) <= 200000),
  created_at timestamptz not null default now()
);

create table public.preferences (
  user_id uuid primary key default auth.uid() references auth.users (id) on delete cascade,
  -- Study preferences (Student.preferences)
  daily_study_hours numeric(4, 2) not null default 2 check (daily_study_hours > 0 and daily_study_hours <= 24),
  preferred_study_times text[] not null default '{evening}'
    check (preferred_study_times <@ array['morning', 'afternoon', 'evening', 'night']),
  max_session_minutes integer not null default 60 check (max_session_minutes between 15 and 360),
  study_days public.weekday[] not null
    default '{monday,tuesday,wednesday,thursday,friday,saturday,sunday}',
  -- Notification settings (NotificationSettings)
  notification_types jsonb not null default
    '{"deadline_reminder": true, "overdue": true, "exam_reminder": true, "new_material": true, "grade_posted": true, "schedule_update": true, "study_tip": true}'
    check (jsonb_typeof(notification_types) = 'object'),
  reminder_lead_days jsonb not null default '{"low": 2, "medium": 4, "high": 7}'
    check (jsonb_typeof(reminder_lead_days) = 'object'),
  email_reminders boolean not null default false,
  -- The Overview setup checklist (Student.setup)
  preferences_checked boolean not null default false,
  plan_accepted boolean not null default false,
  checklist_hidden boolean not null default false
);

-- ── Courses ──────────────────────────────────────────────────────────

create table public.courses (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  code text not null check (length(btrim(code)) between 1 and 20),
  title text not null check (length(btrim(title)) between 1 and 200),
  description text not null default '',
  instructor text not null default '',
  credits integer not null default 3 check (credits between 0 and 12),
  color text not null default 'indigo' check (color in ('indigo', 'emerald', 'amber', 'sky', 'rose')),
  -- Set only for courses synced from Moodle (D-030: they can't be deleted here)
  moodle_course_id text,
  created_at timestamptz not null default now(),
  unique (id, user_id),
  unique (user_id, moodle_course_id)
);
create index courses_user_idx on public.courses (user_id);

create table public.class_meetings (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  course_id uuid not null,
  sort_order integer not null default 0,
  day public.weekday not null,
  start_time time not null,
  end_time time not null,
  location text not null default '',
  type text not null check (type in ('lecture', 'lab', 'tutorial')),
  check (end_time > start_time),
  foreign key (course_id, user_id) references public.courses (id, user_id) on delete cascade
);
create index class_meetings_course_idx on public.class_meetings (course_id, user_id);

-- ── Assessments ──────────────────────────────────────────────────────

create table public.assignments (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  course_id uuid not null,
  source public.item_source not null default 'student',
  title text not null check (length(btrim(title)) between 1 and 200),
  description text not null default '',
  type text not null check (type in ('homework', 'problem_set', 'lab', 'report', 'quiz')),
  assigned_date timestamptz not null default now(),
  due_date timestamptz not null,
  status public.task_status not null default 'not_started',
  complexity public.complexity not null default 'medium',
  priority public.priority not null default 'medium',
  estimated_hours numeric not null default 0 check (estimated_hours >= 0),
  weight numeric not null default 0 check (weight between 0 and 100),
  max_grade numeric not null default 100 check (max_grade > 0),
  grade numeric check (grade >= 0),
  submitted_at timestamptz,
  created_at timestamptz not null default now(),
  unique (id, user_id),
  foreign key (course_id, user_id) references public.courses (id, user_id) on delete cascade
);
create index assignments_course_idx on public.assignments (course_id, user_id);

create table public.projects (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  course_id uuid not null,
  source public.item_source not null default 'student',
  title text not null check (length(btrim(title)) between 1 and 200),
  description text not null default '',
  start_date timestamptz not null default now(),
  due_date timestamptz not null,
  status public.task_status not null default 'not_started',
  complexity public.complexity not null default 'medium',
  priority public.priority not null default 'medium',
  weight numeric not null default 0 check (weight between 0 and 100),
  estimated_hours numeric not null default 0 check (estimated_hours >= 0),
  team_members text[] not null default '{}',
  max_grade numeric not null default 100 check (max_grade > 0),
  grade numeric check (grade >= 0),
  created_at timestamptz not null default now(),
  unique (id, user_id),
  foreign key (course_id, user_id) references public.courses (id, user_id) on delete cascade
);
create index projects_course_idx on public.projects (course_id, user_id);

create table public.project_milestones (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  project_id uuid not null,
  sort_order integer not null default 0,
  title text not null check (length(btrim(title)) between 1 and 200),
  due_date timestamptz not null,
  completed boolean not null default false,
  foreign key (project_id, user_id) references public.projects (id, user_id) on delete cascade
);
create index project_milestones_project_idx on public.project_milestones (project_id, user_id);

create table public.exams (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  course_id uuid not null,
  source public.item_source not null default 'student',
  title text not null check (length(btrim(title)) between 1 and 200),
  type text not null check (type in ('quiz', 'midterm', 'final')),
  starts_at timestamptz not null,
  duration_minutes integer not null check (duration_minutes > 0),
  location text not null default '',
  weight numeric not null default 0 check (weight between 0 and 100),
  topics text[] not null default '{}',
  max_grade numeric not null default 100 check (max_grade > 0),
  grade numeric check (grade >= 0),
  -- The teaching weeks the exam covers (D-044); null = the default rule
  coverage_from_week integer check (coverage_from_week >= 1),
  coverage_to_week integer,
  created_at timestamptz not null default now(),
  check (coverage_to_week is null or (coverage_from_week is not null and coverage_to_week >= coverage_from_week)),
  unique (id, user_id),
  foreign key (course_id, user_id) references public.courses (id, user_id) on delete cascade
);
create index exams_course_idx on public.exams (course_id, user_id);

-- ── Academic calendar (one per student) ──────────────────────────────

create table public.academic_calendars (
  user_id uuid primary key default auth.uid() references auth.users (id) on delete cascade,
  semester text not null default '',
  uploaded_at timestamptz,
  file_name text
);

create table public.academic_events (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references public.academic_calendars (user_id) on delete cascade,
  title text not null check (length(btrim(title)) between 1 and 200),
  category text not null check (category in (
    'semester_start', 'semester_end', 'classes_start', 'classes_end', 'holiday', 'break', 'registration',
    'add_drop', 'withdrawal_deadline', 'midterm_period', 'final_period', 'exam_day', 'other')),
  start_date date not null,
  end_date date check (end_date >= start_date),
  date_precision text not null default 'day' check (date_precision in ('day', 'week', 'month', 'range')),
  -- A course-specific date is deleted with its course
  course_id uuid,
  note text,
  source text not null default 'student' check (source in ('calendar_upload', 'student')),
  confidence text check (confidence in ('high', 'medium', 'low')),
  original_text text,
  foreign key (course_id, user_id) references public.courses (id, user_id) on delete cascade
);
create index academic_events_user_idx on public.academic_events (user_id);

-- ── Course materials (metadata only: file contents are backend step 2) ──

create table public.materials (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  course_id uuid not null,
  kind text not null check (kind in ('file', 'link', 'note')),
  title text not null check (length(btrim(title)) between 1 and 200),
  type text not null check (type in ('slides', 'notes', 'reading', 'lab_sheet', 'past_exam')),
  week integer check (week >= 1),
  uploaded_at timestamptz not null default now(),
  source text not null default 'upload' check (source in ('moodle', 'upload')),
  -- Read and written whole, so they are JSON (the shapes are the TS types MaterialSummary, …)
  summary jsonb check (jsonb_typeof(summary) = 'object'),
  study_plan jsonb check (jsonb_typeof(study_plan) = 'object'),
  analysis jsonb check (jsonb_typeof(analysis) = 'object'),
  estimate_override jsonb check (jsonb_typeof(estimate_override) = 'object'),
  -- kind = 'file'
  file_name text,
  file_type text check (file_type in ('pdf', 'pptx', 'docx')),
  file_size_kb integer check (file_size_kb >= 0),
  -- kind = 'link'
  url text check (url ~* '^https?://'),
  -- kind = 'note'
  body text,
  check (
    (kind = 'file' and file_name is not null and file_type is not null and file_size_kb is not null)
    or (kind = 'link' and url is not null)
    or (kind = 'note' and body is not null)
  ),
  unique (id, user_id),
  foreign key (course_id, user_id) references public.courses (id, user_id) on delete cascade
);
create index materials_course_idx on public.materials (course_id, user_id);

-- ── Study planner ────────────────────────────────────────────────────

create table public.study_tasks (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  course_id uuid not null,
  title text not null check (length(btrim(title)) between 1 and 200),
  estimated_minutes integer check (estimated_minutes > 0),
  priority public.priority,
  created_at timestamptz not null default now(),
  unique (id, user_id),
  foreign key (course_id, user_id) references public.courses (id, user_id) on delete cascade
);
create index study_tasks_course_idx on public.study_tasks (course_id, user_id);

-- A repeating session's rule (D-048). The id ("series-N") is made in the browser by lib/sessionSeries,
-- so it is unique per student, not globally.
create table public.session_series (
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  id text not null check (length(id) between 1 and 64),
  interval_weeks integer not null check (interval_weeks in (1, 2)),
  weekdays public.weekday[] not null check (cardinality(weekdays) > 0),
  until_date date not null,
  skip_no_class_days boolean not null default true,
  primary key (user_id, id)
);

create table public.study_sessions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  course_id uuid not null,
  title text not null check (length(btrim(title)) between 1 and 200),
  type text not null check (type in ('lecture_review', 'assignment_work', 'project_work', 'exam_prep', 'reading', 'other')),
  starts_at timestamptz not null,
  ends_at timestamptz not null,
  -- Only completion is stored. Planned / missed are worked out when the session is read
  -- (no completion: missed once it has ended, planned before), like the mock (D-054).
  completed_at timestamptz,
  is_auto_generated boolean not null default false,
  notes text,
  reason text,
  detached boolean not null default false,
  -- The occurrence of a repeating session: its series and the day the rule gave it
  series_id text,
  series_slot date,
  -- What the session is for (RelatedItem): one nullable link per type, cleared when the item is deleted
  assignment_id uuid,
  project_id uuid,
  exam_id uuid,
  material_id uuid,
  task_id uuid,
  check (ends_at > starts_at),
  check ((series_id is null) = (series_slot is null)),
  check (num_nonnulls(assignment_id, project_id, exam_id, material_id, task_id) <= 1),
  foreign key (course_id, user_id) references public.courses (id, user_id) on delete cascade,
  foreign key (user_id, series_id) references public.session_series (user_id, id),
  foreign key (assignment_id, user_id) references public.assignments (id, user_id) on delete set null (assignment_id),
  foreign key (project_id, user_id) references public.projects (id, user_id) on delete set null (project_id),
  foreign key (exam_id, user_id) references public.exams (id, user_id) on delete set null (exam_id),
  foreign key (material_id, user_id) references public.materials (id, user_id) on delete set null (material_id),
  foreign key (task_id, user_id) references public.study_tasks (id, user_id) on delete set null (task_id)
);
create index study_sessions_user_start_idx on public.study_sessions (user_id, starts_at);
create index study_sessions_course_idx on public.study_sessions (course_id, user_id);
create index study_sessions_series_idx on public.study_sessions (user_id, series_id) where series_id is not null;
create index study_sessions_assignment_idx on public.study_sessions (assignment_id) where assignment_id is not null;
create index study_sessions_project_idx on public.study_sessions (project_id) where project_id is not null;
create index study_sessions_exam_idx on public.study_sessions (exam_id) where exam_id is not null;
create index study_sessions_material_idx on public.study_sessions (material_id) where material_id is not null;
create index study_sessions_task_idx on public.study_sessions (task_id) where task_id is not null;

-- Per-course progress (StudyProgress, D-056). A new course has no row until there is progress.
create table public.study_progress (
  course_id uuid not null,
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  weekly_goal_hours numeric not null default 0 check (weekly_goal_hours >= 0),
  total_hours_studied numeric not null default 0 check (total_hours_studied >= 0),
  topics_completed integer not null default 0 check (topics_completed >= 0),
  total_topics integer not null default 0 check (total_topics >= 0),
  current_grade numeric not null default 0 check (current_grade >= 0),
  last_studied_at timestamptz,
  -- [{ "weekStart": ISO time, "hours": number }], oldest first
  weekly_history jsonb not null default '[]' check (jsonb_typeof(weekly_history) = 'array'),
  primary key (user_id, course_id),
  foreign key (course_id, user_id) references public.courses (id, user_id) on delete cascade
);

-- ── Notifications ────────────────────────────────────────────────────

create table public.notifications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  type text not null check (type in (
    'deadline_reminder', 'overdue', 'exam_reminder', 'new_material', 'grade_posted', 'schedule_update', 'study_tip')),
  title text not null,
  message text not null default '',
  created_at timestamptz not null default now(),
  read boolean not null default false,
  priority public.priority not null default 'medium',
  course_id uuid,
  assignment_id uuid,
  project_id uuid,
  exam_id uuid,
  material_id uuid,
  task_id uuid,
  check (num_nonnulls(assignment_id, project_id, exam_id, material_id, task_id) <= 1),
  foreign key (course_id, user_id) references public.courses (id, user_id) on delete cascade,
  foreign key (assignment_id, user_id) references public.assignments (id, user_id) on delete set null (assignment_id),
  foreign key (project_id, user_id) references public.projects (id, user_id) on delete set null (project_id),
  foreign key (exam_id, user_id) references public.exams (id, user_id) on delete set null (exam_id),
  foreign key (material_id, user_id) references public.materials (id, user_id) on delete set null (material_id),
  foreign key (task_id, user_id) references public.study_tasks (id, user_id) on delete set null (task_id)
);
create index notifications_user_created_idx on public.notifications (user_id, created_at desc);

-- ── AI assistant conversations (the AI itself is backend step 3) ─────

create table public.conversations (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  title text not null check (length(btrim(title)) between 1 and 200),
  created_at timestamptz not null default now(),
  -- Moved forward by each new message (trigger below)
  updated_at timestamptz not null default now(),
  -- The course (and material) the chat is about; a deleted course or material only clears it
  context_course_id uuid,
  context_material_id uuid,
  unique (id, user_id),
  foreign key (context_course_id, user_id) references public.courses (id, user_id) on delete set null (context_course_id),
  foreign key (context_material_id, user_id) references public.materials (id, user_id) on delete set null (context_material_id)
);
create index conversations_user_updated_idx on public.conversations (user_id, updated_at desc);

create table public.messages (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  conversation_id uuid not null,
  role text not null check (role in ('user', 'assistant')),
  content text not null,
  created_at timestamptz not null default now(),
  -- role = 'user'
  action text check (action in ('chat', 'explain', 'summarize', 'quiz', 'ask_material', 'exam_prep')),
  style text check (style in ('simple', 'detailed', 'exam')),
  context_course_id uuid,
  context_material_id uuid,
  -- role = 'assistant'
  source text check (source in ('demo', 'ai')),
  check (
    (role = 'user' and action is not null and style is not null and source is null)
    or (role = 'assistant' and source is not null and action is null and style is null)
  ),
  foreign key (conversation_id, user_id) references public.conversations (id, user_id) on delete cascade,
  foreign key (context_course_id, user_id) references public.courses (id, user_id) on delete set null (context_course_id),
  foreign key (context_material_id, user_id) references public.materials (id, user_id) on delete set null (context_material_id)
);
create index messages_conversation_idx on public.messages (conversation_id, created_at);

-- ── Triggers ─────────────────────────────────────────────────────────

-- Sign-up: the profile (names from the sign-up form's metadata) and default preferences.
-- SECURITY DEFINER because it runs inside Supabase Auth's insert, before the student has a session.
create function private.handle_new_user() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  insert into public.profiles (user_id, first_name, last_name, email)
  values (
    new.id,
    left(btrim(coalesce(new.raw_user_meta_data ->> 'first_name', '')), 100),
    left(btrim(coalesce(new.raw_user_meta_data ->> 'last_name', '')), 100),
    coalesce(new.email, '')
  );
  insert into public.preferences (user_id) values (new.id);
  return new;
end;
$$;
create trigger on_auth_user_created after insert on auth.users
  for each row execute function private.handle_new_user();

-- The profile's email follows the account's (after a confirmed email change)
create function private.handle_user_email_change() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  update public.profiles set email = coalesce(new.email, '') where user_id = new.id;
  return new;
end;
$$;
create trigger on_auth_user_email_changed after update of email on auth.users
  for each row when (old.email is distinct from new.email)
  execute function private.handle_user_email_change();

-- A conversation's updated_at follows its newest message
create function private.touch_conversation() returns trigger
language plpgsql set search_path = '' as $$
begin
  update public.conversations set updated_at = greatest(updated_at, new.created_at)
  where id = new.conversation_id and user_id = new.user_id;
  return new;
end;
$$;
create trigger on_message_added after insert on public.messages
  for each row execute function private.touch_conversation();

-- ── D-030: items from Moodle, and graded work, are read-only for the student ──
-- The guards apply to the student's own requests (role `authenticated`). Server-side work (the
-- Moodle sync in step 5, account deletion) uses other roles. A delete that is the cascade of another
-- delete (e.g. deleting a course the student made) isn't a direct request, so it is allowed.

create function private.is_student_request() returns boolean
language sql stable set search_path = '' as $$
  select coalesce(auth.role(), '') = 'authenticated'
$$;

-- True when `new` differs from `old` in a column outside `allowed`
create function private.changed_except(old_row jsonb, new_row jsonb, allowed text[]) returns boolean
language sql immutable set search_path = '' as $$
  select (old_row - allowed) is distinct from (new_row - allowed)
$$;

create function private.guard_synced_item() returns trigger
language plpgsql set search_path = '' as $$
declare
  -- What the student may still change on an item from Moodle: their own status (assignments,
  -- projects), an exam's coverage, a material's estimate and study plan, a course's colour.
  allowed text[] := case tg_table_name
    when 'assignments' then array['status', 'submitted_at']
    when 'projects' then array['status']
    when 'exams' then array['coverage_from_week', 'coverage_to_week']
    when 'materials' then array['study_plan', 'analysis', 'estimate_override']
    when 'courses' then array['color']
    else array[]::text[]
  end;
  what text := case tg_table_name
    when 'assignments' then 'assignment' when 'projects' then 'project' when 'exams' then 'exam'
    when 'materials' then 'material' else 'course'
  end;
  from_moodle boolean;
  graded boolean;
  row_data jsonb;
begin
  if not private.is_student_request() then
    return coalesce(new, old);
  end if;

  if tg_op = 'INSERT' then
    row_data := to_jsonb(new);
    if coalesce(row_data ->> 'source', '') = 'moodle' or row_data ->> 'moodle_course_id' is not null then
      raise exception 'Items from Moodle are added by the Moodle sync' using errcode = '42501';
    end if;
    if coalesce(row_data ->> 'status', '') = 'graded' or row_data ->> 'grade' is not null then
      raise exception 'Grades come from the university' using errcode = '42501';
    end if;
    return new;
  end if;

  row_data := to_jsonb(old);
  from_moodle := coalesce(row_data ->> 'source', '') = 'moodle' or row_data ->> 'moodle_course_id' is not null;
  graded := coalesce(row_data ->> 'status', '') = 'graded'
    or (tg_table_name = 'exams' and row_data ->> 'grade' is not null);

  if tg_op = 'DELETE' then
    if pg_trigger_depth() > 1 then
      return old;
    end if;
    if from_moodle then
      raise exception 'This % comes from Moodle, so it can’t be deleted here', what using errcode = '42501';
    end if;
    if graded then
      raise exception 'This % has been graded, so it can’t be deleted', what using errcode = '42501';
    end if;
    return old;
  end if;

  -- UPDATE
  if coalesce(to_jsonb(new) ->> 'status', '') = 'graded' and not graded then
    raise exception 'Grades come from the university' using errcode = '42501';
  end if;
  if to_jsonb(new) ->> 'grade' is distinct from row_data ->> 'grade' then
    raise exception 'Grades come from the university' using errcode = '42501';
  end if;
  if graded and tg_table_name in ('assignments', 'projects') then
    raise exception 'This % has been graded, so it can’t be changed', what using errcode = '42501';
  end if;
  if (from_moodle or graded) and private.changed_except(row_data, to_jsonb(new), allowed) then
    raise exception 'This % comes from Moodle or has been graded, so it can’t be edited here', what using errcode = '42501';
  end if;
  return new;
end;
$$;

create trigger guard_synced_item before insert or update or delete on public.courses
  for each row execute function private.guard_synced_item();
create trigger guard_synced_item before insert or update or delete on public.assignments
  for each row execute function private.guard_synced_item();
create trigger guard_synced_item before insert or update or delete on public.projects
  for each row execute function private.guard_synced_item();
create trigger guard_synced_item before insert or update or delete on public.exams
  for each row execute function private.guard_synced_item();
create trigger guard_synced_item before insert or update or delete on public.materials
  for each row execute function private.guard_synced_item();

-- Milestones belong to their project: read-only when it comes from Moodle or is graded
create function private.guard_milestone() returns trigger
language plpgsql set search_path = '' as $$
declare
  locked boolean;
begin
  if not private.is_student_request() or (tg_op = 'DELETE' and pg_trigger_depth() > 1) then
    return coalesce(new, old);
  end if;
  select p.source = 'moodle' or p.status = 'graded' into locked
  from public.projects p
  where p.id = coalesce(new.project_id, old.project_id);
  if coalesce(locked, false) then
    raise exception 'This project comes from Moodle or has been graded, so its milestones can’t be changed here'
      using errcode = '42501';
  end if;
  return coalesce(new, old);
end;
$$;
create trigger guard_milestone before insert or update or delete on public.project_milestones
  for each row execute function private.guard_milestone();

-- ── Row-level security: on for EVERY table, own rows only (D-054) ────

do $$
declare
  t text;
begin
  for t in select tablename from pg_tables where schemaname = 'public' loop
    execute format('alter table public.%I enable row level security', t);
    execute format(
      'create policy "Students read their own rows" on public.%I for select to authenticated using (user_id = (select auth.uid()))', t);
    execute format(
      'create policy "Students add their own rows" on public.%I for insert to authenticated with check (user_id = (select auth.uid()))', t);
    execute format(
      'create policy "Students change their own rows" on public.%I for update to authenticated using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()))', t);
    execute format(
      'create policy "Students delete their own rows" on public.%I for delete to authenticated using (user_id = (select auth.uid()))', t);
  end loop;
end;
$$;

-- The browser's anonymous role gets nothing; signed-in students get the table rights RLS then narrows
revoke all on all tables in schema public from anon;
grant select, insert, update, delete on all tables in schema public to authenticated;
