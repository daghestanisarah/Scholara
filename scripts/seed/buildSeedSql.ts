/**
 * Builds supabase/seed.sql (the demo account) from the mock data (D-057).
 *
 * The mock dates are relative to "now" (src/data/mock/dateHelpers.ts), and the seed must be too, so
 * the demo looks current whenever the database is reset. The mock data is read at two frozen times,
 * a Wednesday and the Thursday after it (SNAPSHOT_TIMES), and each date is compared:
 * - moved by one day: relative to today (`daysFromNow`) → `pg_temp.day_at(days, 'HH:MM')`;
 * - didn't move: relative to this week (`weekDayAt`) → `pg_temp.week_at(daysFromMonday, 'HH:MM')`;
 * - not on a whole minute: relative to the moment (`hoursAgo`) → `pg_temp.ago(ms)`.
 * Local days and times are in Asia/Amman, like the mock data in the tests (time zones are backend step 2).
 *
 * Study sessions store only completion (D-054): a past session that wasn't skipped is completed when
 * the seed runs; planned and missed are worked out when a session is read.
 */
import type { RelatedItem } from '@/types'
import type { MockSnapshot } from './mockSnapshot.ts'

/** The two frozen times (Wednesday and Thursday 09:00 in Amman; odd seconds mark "moment" dates). */
export const SNAPSHOT_TIMES = ['2026-12-09T09:00:17.123+03:00', '2026-12-10T09:00:17.123+03:00'] as const

export const SEED_TIME_ZONE = 'Asia/Amman'

/** The demo account's password. LOCAL ONLY: the seed is never run on the hosted project. */
export const DEMO_PASSWORD = 'scholara-demo-local'

/** The mock student's id: every seeded row belongs to them. */
const STUDENT_KEY = 'student-001'

type SeedValue =
  | null
  | string
  | number
  | boolean
  | { id: string } // a mock id → a stable uuid
  | { time: string } // an ISO time from the mock data
  | { completedBy: string } // the session's end, if it is past when the seed runs
  | { json: unknown }
  | { texts: string[]; cast: string }
  | { sql: string } // fixed SQL (the same in both snapshots)

type SeedRow = Record<string, SeedValue>

export interface SeedTable {
  table: string
  /** Insert rows, or update the row the signup trigger made. */
  mode: 'insert' | 'update'
  rows: SeedRow[]
}

const id = (key: string): SeedValue => ({ id: key })
const time = (iso: string): SeedValue => ({ time: iso })
const optionalTime = (iso: string | undefined): SeedValue => (iso === undefined ? null : time(iso))
const texts = (values: readonly string[], cast = 'text[]'): SeedValue => ({ texts: [...values], cast })
const json = (value: unknown): SeedValue => (value === undefined ? null : { json: value })

const RELATED_COLUMNS = {
  assignment: 'assignment_id',
  project: 'project_id',
  exam: 'exam_id',
  material: 'material_id',
  task: 'task_id',
} as const

function related(item: RelatedItem | undefined): SeedRow {
  const row: SeedRow = {}
  for (const [type, column] of Object.entries(RELATED_COLUMNS)) row[column] = item?.type === type ? id(item.id) : null
  return row
}

/** The rows the seed writes, from one snapshot of the mock data, in foreign-key order. */
export function seedTables(snapshot: MockSnapshot): SeedTable[] {
  const { student, notificationSettings: settings } = snapshot
  const owner = { user_id: id(STUDENT_KEY) }
  if (snapshot.academicCalendar) throw new Error('The seed has no academic calendar yet (the demo starts without one, D-037)')
  if (snapshot.sessions.some((session) => session.repeat)) throw new Error('The seed has no repeating sessions yet')

  return [
    {
      table: 'profiles',
      mode: 'update',
      rows: [
        {
          first_name: student.firstName,
          last_name: student.lastName,
          preferred_name: student.preferredName ?? null,
          student_number: student.studentNumber,
          university: student.university,
          faculty: student.faculty,
          major: student.major,
          academic_year: String(student.academicYear),
          semester: student.semester,
          // The mock's week number becomes the Monday of teaching week 1
          teaching_week_one: { sql: `pg_temp.monday() - ${(student.currentWeek - 1) * 7}` },
          avatar_url: student.avatarUrl ?? null,
        },
      ],
    },
    {
      table: 'preferences',
      mode: 'update',
      rows: [
        {
          daily_study_hours: student.preferences.dailyStudyHours,
          preferred_study_times: texts(student.preferences.preferredStudyTimes),
          max_session_minutes: student.preferences.maxSessionMinutes,
          study_days: texts(student.preferences.studyDays, 'public.weekday[]'),
          notification_types: json(settings.enabledTypes),
          reminder_lead_days: json(settings.reminderLeadDays),
          email_reminders: settings.emailEnabled,
          preferences_checked: student.setup?.preferencesChecked ?? false,
          plan_accepted: student.setup?.planAccepted ?? false,
          checklist_hidden: student.setup?.checklistHidden ?? false,
        },
      ],
    },
    {
      table: 'courses',
      mode: 'insert',
      rows: snapshot.courses.map((course, index) => ({
        id: id(course.id),
        ...owner,
        code: course.code,
        title: course.title,
        description: course.description,
        instructor: course.instructor,
        credits: course.credits,
        color: course.color,
        moodle_course_id: course.moodleCourseId ?? null,
        // Keeps the mock's order (My Courses lists courses in the order they were added)
        created_at: { sql: `pg_temp.seed_now() - interval '1 hour' + interval '${index} seconds'` },
      })),
    },
    {
      table: 'class_meetings',
      mode: 'insert',
      rows: snapshot.courses.flatMap((course) =>
        course.meetings.map((meeting, index) => ({
          id: id(`${course.id}/meeting-${index + 1}`),
          ...owner,
          course_id: id(course.id),
          sort_order: index,
          day: meeting.day,
          start_time: meeting.startTime,
          end_time: meeting.endTime,
          location: meeting.location,
          type: meeting.type,
        })),
      ),
    },
    {
      table: 'assignments',
      mode: 'insert',
      rows: snapshot.assignments.map((assignment, index) => ({
        id: id(assignment.id),
        ...owner,
        course_id: id(assignment.courseId),
        source: assignment.source,
        title: assignment.title,
        description: assignment.description,
        type: assignment.type,
        assigned_date: time(assignment.assignedDate),
        due_date: time(assignment.dueDate),
        status: assignment.status,
        complexity: assignment.complexity,
        priority: assignment.priority,
        estimated_hours: assignment.estimatedHours,
        weight: assignment.weight,
        max_grade: assignment.maxGrade,
        grade: assignment.grade ?? null,
        submitted_at: optionalTime(assignment.submittedAt),
        // Keeps the mock's order (the services list items in the order they were added)
        created_at: { sql: `pg_temp.seed_now() - interval '1 hour' + interval '${index} seconds'` },
      })),
    },
    {
      table: 'projects',
      mode: 'insert',
      rows: snapshot.projects.map((project, index) => ({
        id: id(project.id),
        ...owner,
        course_id: id(project.courseId),
        source: project.source,
        title: project.title,
        description: project.description,
        start_date: time(project.startDate),
        due_date: time(project.dueDate),
        status: project.status,
        complexity: project.complexity,
        priority: project.priority,
        weight: project.weight,
        estimated_hours: project.estimatedHours,
        team_members: texts(project.teamMembers),
        max_grade: project.maxGrade,
        grade: project.grade ?? null,
        // Keeps the mock's order (the services list items in the order they were added)
        created_at: { sql: `pg_temp.seed_now() - interval '1 hour' + interval '${index} seconds'` },
      })),
    },
    {
      table: 'project_milestones',
      mode: 'insert',
      rows: snapshot.projects.flatMap((project) =>
        project.milestones.map((milestone, index) => ({
          id: id(milestone.id),
          ...owner,
          project_id: id(project.id),
          sort_order: index,
          title: milestone.title,
          due_date: time(milestone.dueDate),
          completed: milestone.completed,
        })),
      ),
    },
    {
      table: 'exams',
      mode: 'insert',
      rows: snapshot.exams.map((exam, index) => ({
        id: id(exam.id),
        ...owner,
        course_id: id(exam.courseId),
        source: exam.source,
        title: exam.title,
        type: exam.type,
        starts_at: time(exam.date),
        duration_minutes: exam.durationMinutes,
        location: exam.location,
        weight: exam.weight,
        topics: texts(exam.topics),
        max_grade: exam.maxGrade,
        grade: exam.grade ?? null,
        coverage_from_week: exam.coverage?.fromWeek ?? null,
        coverage_to_week: exam.coverage?.toWeek ?? null,
        // Keeps the mock's order (the services list items in the order they were added)
        created_at: { sql: `pg_temp.seed_now() - interval '1 hour' + interval '${index} seconds'` },
      })),
    },
    {
      table: 'materials',
      mode: 'insert',
      rows: snapshot.materials.map((material) => ({
        id: id(material.id),
        ...owner,
        course_id: id(material.courseId),
        kind: material.kind,
        title: material.title,
        type: material.type,
        week: material.week ?? null,
        uploaded_at: time(material.uploadedAt),
        source: material.source,
        summary: json(material.summary),
        study_plan: json(material.studyPlan),
        analysis: json(material.analysis),
        estimate_override: json(material.estimateOverride),
        file_name: material.kind === 'file' ? material.fileName : null,
        file_type: material.kind === 'file' ? material.fileType : null,
        file_size_kb: material.kind === 'file' ? material.fileSizeKb : null,
        url: material.kind === 'link' ? material.url : null,
        body: material.kind === 'note' ? material.body : null,
      })),
    },
    {
      table: 'study_tasks',
      mode: 'insert',
      rows: snapshot.studyTasks.map((task) => ({
        id: id(task.id),
        ...owner,
        course_id: id(task.courseId),
        title: task.title,
        estimated_minutes: task.estimatedMinutes ?? null,
        priority: task.priority ?? null,
        created_at: time(task.createdAt),
      })),
    },
    {
      table: 'study_sessions',
      mode: 'insert',
      rows: snapshot.sessions.map((session) => ({
        id: id(session.id),
        ...owner,
        course_id: id(session.courseId),
        title: session.title,
        type: session.type,
        starts_at: time(session.start),
        ends_at: time(session.end),
        completed_at: session.skipped ? null : { completedBy: session.end },
        is_auto_generated: session.isAutoGenerated,
        notes: session.notes ?? null,
        reason: session.reason ?? null,
        detached: session.detached ?? false,
        ...related(session.relatedTo),
      })),
    },
    {
      table: 'study_progress',
      mode: 'insert',
      rows: snapshot.studyProgress.map((progress) => ({
        course_id: id(progress.courseId),
        ...owner,
        weekly_goal_hours: progress.weeklyGoalHours,
        total_hours_studied: progress.totalHoursStudied,
        topics_completed: progress.topicsCompleted,
        total_topics: progress.totalTopics,
        current_grade: progress.currentGrade,
        last_studied_at: optionalTime(progress.lastStudiedAt),
        weekly_history: json(progress.weeklyHistory),
      })),
    },
    {
      table: 'notifications',
      mode: 'insert',
      rows: snapshot.notifications.map((notification) => ({
        id: id(notification.id),
        ...owner,
        type: notification.type,
        title: notification.title,
        message: notification.message,
        created_at: time(notification.createdAt),
        read: notification.read,
        priority: notification.priority,
        course_id: notification.courseId ? id(notification.courseId) : null,
        ...related(notification.relatedTo),
      })),
    },
    {
      table: 'conversations',
      mode: 'insert',
      rows: snapshot.conversations.map((conversation) => ({
        id: id(conversation.id),
        ...owner,
        title: conversation.title,
        created_at: time(conversation.createdAt),
        updated_at: time(conversation.updatedAt),
        context_course_id: conversation.context ? id(conversation.context.courseId) : null,
        context_material_id: conversation.context?.materialId ? id(conversation.context.materialId) : null,
      })),
    },
    {
      table: 'messages',
      mode: 'insert',
      rows: snapshot.conversations.flatMap((conversation) =>
        conversation.messages.map((message) => ({
          id: id(message.id),
          ...owner,
          conversation_id: id(conversation.id),
          role: message.role,
          content: message.content,
          created_at: time(message.createdAt),
          action: message.role === 'user' ? message.action : null,
          style: message.role === 'user' ? message.style : null,
          context_course_id: message.role === 'user' && message.context ? id(message.context.courseId) : null,
          context_material_id: message.role === 'user' && message.context?.materialId ? id(message.context.materialId) : null,
          source: message.role === 'assistant' ? message.source : null,
        })),
      ),
    },
  ]
}

// ── Relative times ───────────────────────────────────────────────────

const DAY_MS = 86_400_000

const localParts = new Intl.DateTimeFormat('en-CA', {
  timeZone: SEED_TIME_ZONE,
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
  hour: '2-digit',
  minute: '2-digit',
  hourCycle: 'h23',
})

/** The local day (days since 1970-01-01) and time of day of an instant, in SEED_TIME_ZONE. */
function local(date: Date): { day: number; time: string } {
  const parts = Object.fromEntries(localParts.formatToParts(date).map((part) => [part.type, part.value]))
  return {
    day: Date.UTC(Number(parts.year), Number(parts.month) - 1, Number(parts.day)) / DAY_MS,
    time: `${parts.hour}:${parts.minute}`,
  }
}

const [SNAPSHOT_0, SNAPSHOT_1] = SNAPSHOT_TIMES.map((iso) => new Date(iso))
const TODAY_0 = local(SNAPSHOT_0).day
// 1970-01-01 was a Thursday: (day + 3) % 7 is the days since Monday
const MONDAY_0 = TODAY_0 - ((TODAY_0 + 3) % 7)

/** SQL for a mock time, from its value in the two snapshots. */
export function timeSql(first: string, second: string): string {
  const a = new Date(first)
  const b = new Date(second)
  if (Number.isNaN(a.getTime()) || Number.isNaN(b.getTime())) throw new Error(`Not a time: ${first}`)
  if (a.getTime() % 60_000 !== 0) {
    const ago = SNAPSHOT_0.getTime() - a.getTime()
    if (ago !== SNAPSHOT_1.getTime() - b.getTime()) throw new Error(`${first} is not relative to the moment`)
    return `pg_temp.ago(${ago})`
  }
  const [p, q] = [local(a), local(b)]
  if (p.time !== q.time) throw new Error(`${first} changes its time of day between snapshots`)
  if (q.day - p.day === 1) return `pg_temp.day_at(${p.day - TODAY_0}, '${p.time}')`
  if (q.day === p.day) return `pg_temp.week_at(${p.day - MONDAY_0}, '${p.time}')`
  throw new Error(`${first} is neither relative to today nor to this week`)
}

const ISO_TIME = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/

function containsTime(value: unknown): boolean {
  if (typeof value === 'string') return ISO_TIME.test(value)
  if (Array.isArray(value)) return value.some(containsTime)
  if (value && typeof value === 'object') return Object.values(value).some(containsTime)
  return false
}

// ── SQL ──────────────────────────────────────────────────────────────

const quote = (text: string) => `'${text.replaceAll("'", "''")}'`

function jsonSql(first: unknown, second: unknown): string {
  if (!containsTime(first)) {
    if (JSON.stringify(first) !== JSON.stringify(second)) throw new Error(`Value changes between snapshots: ${JSON.stringify(first)}`)
    return `${quote(JSON.stringify(first))}::jsonb`
  }
  if (typeof first === 'string') return `to_jsonb(pg_temp.iso(${timeSql(first, second as string)}))`
  if (Array.isArray(first)) return `jsonb_build_array(${first.map((item, index) => jsonSql(item, (second as unknown[])[index])).join(', ')})`
  const other = second as Record<string, unknown>
  const pairs = Object.entries(first as Record<string, unknown>).map(([key, value]) => `${quote(key)}, ${jsonSql(value, other[key])}`)
  return `jsonb_build_object(${pairs.join(', ')})`
}

function valueSql(first: SeedValue, second: SeedValue): string {
  const same = () => {
    if (JSON.stringify(first) !== JSON.stringify(second)) throw new Error(`Value changes between snapshots: ${JSON.stringify(first)}`)
  }
  if (first === null) return (same(), 'null')
  if (typeof first === 'string') return (same(), quote(first))
  if (typeof first === 'number' || typeof first === 'boolean') return (same(), String(first))
  if ('id' in first) return (same(), `pg_temp.id(${quote(first.id)})`)
  if ('sql' in first) return (same(), first.sql)
  if ('texts' in first) {
    same()
    return first.texts.length === 0 ? `'{}'::${first.cast}` : `array[${first.texts.map(quote).join(', ')}]::${first.cast}`
  }
  if ('json' in first) return jsonSql(first.json, (second as { json: unknown }).json)
  if ('time' in first) return timeSql(first.time, (second as { time: string }).time)
  return `pg_temp.done_by(${timeSql(first.completedBy, (second as { completedBy: string }).completedBy)})`
}

function tableSql(first: SeedTable, second: SeedTable): string {
  if (first.rows.length === 0) return `-- ${first.table}: none`
  const columns = Object.keys(first.rows[0])
  const rows = first.rows.map((row, index) => columns.map((column) => valueSql(row[column], second.rows[index][column])))
  if (first.mode === 'update') {
    const sets = columns.map((column, index) => `  ${column} = ${rows[0][index]}`)
    return `update public.${first.table} set\n${sets.join(',\n')}\nwhere user_id = pg_temp.id(${quote(STUDENT_KEY)});`
  }
  const values = rows.map((values) => `  (${values.join(', ')})`)
  return `insert into public.${first.table} (${columns.join(', ')}) values\n${values.join(',\n')};`
}

const HEADER = `-- GENERATED by \`npm run db:seed\` from src/data/mock (scripts/seed, D-057). Do not edit by hand:
-- change the mock data and run \`npm run db:seed\` again (a unit test fails while this file is stale).
--
-- The demo student for the LOCAL database only. Never run it on the hosted project.
-- Sign in as EMAIL with the password ${DEMO_PASSWORD} (local only).
--
-- Every date is relative to when the seed runs (like the mock data), in ${SEED_TIME_ZONE}.
-- To seed another moment, run \`set scholara.seed_now = '<ISO time>';\` first, in the same session (tests/integration/seed.test.ts).

create function pg_temp.seed_now() returns timestamptz language sql stable as
  $$ select coalesce(nullif(current_setting('scholara.seed_now', true), '')::timestamptz, now()) $$;
create function pg_temp.today() returns date language sql stable as
  $$ select (pg_temp.seed_now() at time zone '${SEED_TIME_ZONE}')::date $$;
create function pg_temp.monday() returns date language sql stable as
  $$ select date_trunc('week', pg_temp.seed_now() at time zone '${SEED_TIME_ZONE}')::date $$;
-- \`days\` from today, at a local time
create function pg_temp.day_at(days integer, at time) returns timestamptz language sql stable as
  $$ select ((pg_temp.today() + days) + at) at time zone '${SEED_TIME_ZONE}' $$;
-- \`days\` from this week's Monday, at a local time
create function pg_temp.week_at(days integer, at time) returns timestamptz language sql stable as
  $$ select ((pg_temp.monday() + days) + at) at time zone '${SEED_TIME_ZONE}' $$;
-- \`ms\` milliseconds before now
create function pg_temp.ago(ms bigint) returns timestamptz language sql stable as
  $$ select pg_temp.seed_now() - make_interval(secs => ms / 1000.0) $$;
-- A session's completion: its end, if that is past when the seed runs
create function pg_temp.done_by(ends timestamptz) returns timestamptz language sql stable as
  $$ select case when ends <= pg_temp.seed_now() then ends end $$;
-- A time inside JSON, written like JavaScript's toISOString()
create function pg_temp.iso(t timestamptz) returns text language sql immutable as
  $$ select to_char(t at time zone 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.MS"Z"') $$;
-- A stable uuid for a mock id
create function pg_temp.id(key text) returns uuid language sql immutable as
  $$ select md5('scholara-seed:' || key)::uuid $$;
`

function accountSql(email: string, firstName: string, lastName: string): string {
  const student = `pg_temp.id(${quote(STUDENT_KEY)})`
  const meta = quote(JSON.stringify({ first_name: firstName, last_name: lastName }))
  return `-- The account (the signup trigger makes its profile and preferences)
insert into auth.users (
  instance_id, id, aud, role, email, encrypted_password, email_confirmed_at,
  raw_app_meta_data, raw_user_meta_data, created_at, updated_at,
  confirmation_token, recovery_token, email_change_token_new, email_change,
  email_change_token_current, phone_change, phone_change_token, reauthentication_token
) values (
  '00000000-0000-0000-0000-000000000000', ${student}, 'authenticated', 'authenticated', ${quote(email)},
  extensions.crypt(${quote(DEMO_PASSWORD)}, extensions.gen_salt('bf')), pg_temp.seed_now(),
  '{"provider": "email", "providers": ["email"]}', ${meta}, pg_temp.seed_now(), pg_temp.seed_now(),
  '', '', '', '', '', '', '', ''
);
insert into auth.identities (id, user_id, provider_id, identity_data, provider, last_sign_in_at, created_at, updated_at)
values (
  ${student}, ${student}, ${student}::text,
  jsonb_build_object('sub', ${student}::text, 'email', ${quote(email)}, 'email_verified', true),
  'email', pg_temp.seed_now(), pg_temp.seed_now(), pg_temp.seed_now()
);`
}

/** seed.sql, from the mock data read at SNAPSHOT_TIMES[0] and [1]. */
export function buildSeedSql(first: MockSnapshot, second: MockSnapshot): string {
  const [a, b] = [seedTables(first), seedTables(second)]
  const tables = a.map((table, index) => `-- ${table.table}\n${tableSql(table, b[index])}`)
  return [
    HEADER.replace('EMAIL', first.student.email),
    accountSql(first.student.email, first.student.firstName, first.student.lastName),
    ...tables,
  ].join('\n\n') + '\n'
}
