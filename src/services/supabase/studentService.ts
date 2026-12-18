/**
 * The student's profile, study preferences and checklist steps in Supabase (D-053). Row-level
 * security limits every query to the signed-in student's rows; the `user_id` filter on updates only
 * makes the intent explicit.
 */
import { SETTINGS_ANCHOR, settingsPath } from '@/routes/paths'
import { avatarProblem, studyPreferencesProblem, timeZoneProblem } from '@/lib/student'
import { browserTimeZones, setTimeZone } from '@/lib/timeZone'
import { isWeekStart, setWeekStart } from '@/lib/weekStart'
import type { StudentService } from '@/services/studentService'
import type { Student } from '@/types'
import { toAuthFailure } from './authErrors'
import { appLink, requireUserId, rowsOrThrow, supabase } from './client'
import { semesterSetupToRow, studyPreferencesToRow, toStudent, type PreferencesUpdate, type ProfileUpdate } from './rows'

async function loadStudent(): Promise<Student> {
  const client = supabase()
  const [profile, preferences, courses, semesterDates, user] = await Promise.all([
    client.from('profiles').select('*').single(),
    client.from('preferences').select('*').single(),
    client.from('courses').select('id').order('created_at').order('id'),
    client.from('academic_events').select('category, start_date').in('category', ['classes_start', 'semester_start']).order('start_date'),
    client.auth.getUser(),
  ])
  if (user.error) throw user.error
  // Before anything is worked out from dates (the current week): the student's zone (D-068) and
  // week start (D-069)
  setTimeZone(rowsOrThrow(profile).time_zone)
  const weekStart = rowsOrThrow(preferences).week_start
  if (isWeekStart(weekStart)) setWeekStart(weekStart)
  return toStudent(rowsOrThrow(profile), rowsOrThrow(preferences), {
    courseIds: rowsOrThrow(courses).map((course) => course.id),
    semesterDates: rowsOrThrow(semesterDates),
    pendingEmail: user.data.user.new_email,
    now: new Date(),
  })
}

async function updateProfile(changes: ProfileUpdate): Promise<void> {
  const userId = await requireUserId()
  rowsOrThrow(await supabase().from('profiles').update(changes).eq('user_id', userId).select('user_id').single())
}

async function updatePreferences(changes: PreferencesUpdate): Promise<void> {
  const userId = await requireUserId()
  rowsOrThrow(await supabase().from('preferences').update(changes).eq('user_id', userId).select('user_id').single())
}

/**
 * A new email goes through Supabase Auth, which emails confirmation links to the current and the new
 * address; the profile's email follows once both are opened (database trigger). Until then the
 * student sees it as `pendingEmail`.
 */
async function requestEmailChange(email: string): Promise<void> {
  const { data } = await supabase().auth.getSession()
  const current = data.session?.user.email ?? ''
  if (email.toLowerCase() === current.toLowerCase()) return
  const { error } = await supabase().auth.updateUser(
    { email },
    { emailRedirectTo: appLink(settingsPath(SETTINGS_ANCHOR.profile)) },
  )
  if (error) throw toAuthFailure(error, 'email_unavailable')
}

/** The zones the database accepts, read once per visit. */
let databaseZones: Promise<string[]> | null = null

export const supabaseStudentService: StudentService = {
  getCurrentStudent: loadStudent,

  async getTimeZoneChoices() {
    databaseZones ??= (async () => {
      const { data, error } = await supabase().rpc('time_zone_names')
      if (error) throw error
      return data
    })()
    databaseZones.catch(() => {
      databaseZones = null // try again next time
    })
    const accepted = new Set(await databaseZones)
    return browserTimeZones().filter((zone) => accepted.has(zone))
  },

  async updateStudentTimeZone(timeZone) {
    const problem = timeZoneProblem(timeZone)
    if (problem) throw problem
    await updateProfile({ time_zone: timeZone })
    return loadStudent()
  },

  async updateStudentProfile(patch) {
    await updateProfile({
      first_name: patch.firstName.trim(),
      last_name: patch.lastName.trim(),
      preferred_name: patch.preferredName.trim() || null,
      student_number: patch.studentNumber.trim(),
      university: patch.university.trim(),
      faculty: patch.faculty.trim(),
      major: patch.major.trim(),
      academic_year: patch.academicYear === undefined ? null : String(patch.academicYear),
      semester: patch.semester.trim(),
      time_zone: patch.timeZone.trim(),
      credit_system: patch.creditSystem,
    })
    await requestEmailChange(patch.email.trim())
    return loadStudent()
  },

  async updateStudyPreferences(preferences) {
    const problem = studyPreferencesProblem(preferences)
    if (problem) throw problem
    await updatePreferences({ ...studyPreferencesToRow(preferences), preferences_checked: true })
    return loadStudent()
  },

  async updateSemesterSetup(changes) {
    await updatePreferences(semesterSetupToRow(changes))
    return loadStudent()
  },

  async updateStudentAvatar(dataUrl) {
    const problem = avatarProblem(dataUrl)
    if (problem) throw problem
    await updateProfile({ avatar_url: dataUrl })
    return loadStudent()
  },

  async removeStudentAvatar() {
    await updateProfile({ avatar_url: null })
    return loadStudent()
  },
}
