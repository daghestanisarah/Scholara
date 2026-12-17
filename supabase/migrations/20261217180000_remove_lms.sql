-- No LMS connection (D-066): Scholara never connects to Moodle or any other LMS. Everything in an
-- account belongs to its student, who can edit and delete all of it, graded work included.
-- Replaces the D-030 rules. Row-level security (own rows only) is unchanged.
--
-- Put the new version of the app online BEFORE running this: the older version still writes the
-- `source` columns dropped here. The new version works with and without them.

-- ── The read-only rules ──────────────────────────────────────────────────

drop trigger guard_synced_item on public.courses;
drop trigger guard_synced_item on public.assignments;
drop trigger guard_synced_item on public.projects;
drop trigger guard_synced_item on public.exams;
drop trigger guard_synced_item on public.materials;
drop trigger guard_milestone on public.project_milestones;

drop function private.guard_synced_item();
drop function private.guard_milestone();
drop function private.changed_except(jsonb, jsonb, text[]);
-- private.is_student_request() stays: the profile's email guard uses it.

-- ── Where an item came from: always the student now ──────────────────────
-- No row is converted or deleted: without the columns, every item is simply the student's own.

alter table public.assignments drop column source;
alter table public.projects drop column source;
alter table public.exams drop column source;
alter table public.materials drop column source; -- with its check
alter table public.courses drop column moodle_course_id; -- with its unique constraint

drop domain public.item_source;

-- ── Grades the student enters ────────────────────────────────────────────
-- Already there: grade >= 0 and max_grade > 0. New: a grade is at most "out of", and an assignment
-- or project has a grade exactly when its status is "graded" (exams have no status).

alter table public.assignments
  add constraint assignments_grade_within_max check (grade <= max_grade),
  add constraint assignments_grade_matches_status check ((grade is not null) = (status = 'graded'));
alter table public.projects
  add constraint projects_grade_within_max check (grade <= max_grade),
  add constraint projects_grade_matches_status check ((grade is not null) = (status = 'graded'));
alter table public.exams
  add constraint exams_grade_within_max check (grade <= max_grade);
