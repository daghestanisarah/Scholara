/**
 * The student's profile, study preferences and checklist steps in Supabase (D-053). Row-level
 * security limits every query to the signed-in student's rows; the `user_id` filter on updates only
 * makes the intent explicit.
 */
import { onAccountChange } from '@/hooks/useAuth'
import { SETTINGS_ANCHOR, settingsPath } from '@/routes/paths'
import { avatarProblem, studyPreferencesProblem, timeZoneProblem } from '@/lib/student'
import { browserTimeZones, setTimeZone } from '@/lib/timeZone'
import { isWeekStart, setWeekStart } from '@/lib/weekStart'
import type { StudentService } from '@/services/studentService'
import type { Student } from '@/types'
import { toAuthFailure } from './authErrors'
import { appLink, requireUserId, rowsOrThrow, supabase } from './client'
import { semesterSetupToRow, studyPreferencesToRow, toStudent, type PreferencesUpdate, type ProfileUpdate } from './rows'
import { dataUrlToBlob, downloadFile, removeFiles, storagePath, uploadFile } from './storage'

/**
 * The profile photo's object URL, by its path in the avatars bucket (D-071): downloaded once per
 * photo (a new photo gets a new path), freed when the account changes.
 */
const photoUrls = new Map<string, Promise<string | undefined>>()
onAccountChange(() => {
  for (const url of photoUrls.values()) void url.then((value) => value && URL.revokeObjectURL(value))
  photoUrls.clear()
})

function photoUrl(path: string): Promise<string | undefined> {
  let url = photoUrls.get(path)
  if (!url) {
    // A photo that can't be loaded shows the initials instead
    url = downloadFile('avatars', path).then((blob) => URL.createObjectURL(blob), () => undefined)
    photoUrls.set(path, url)
  }
  return url
}

const PHOTO_EXTENSION: Record<string, string> = { 'image/webp': 'webp', 'image/jpeg': 'jpg', 'image/png': 'png' }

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
  const student = toStudent(rowsOrThrow(profile), rowsOrThrow(preferences), {
    courseIds: rowsOrThrow(courses).map((course) => course.id),
    semesterDates: rowsOrThrow(semesterDates),
    pendingEmail: user.data.user.new_email,
    now: new Date(),
  })
  // A stored photo (D-071) wins over a data URL from before step 3d
  const avatarPath = rowsOrThrow(profile).avatar_path
  if (avatarPath) {
    const url = await photoUrl(avatarPath)
    if (url) student.avatarUrl = url
    else delete student.avatarUrl
  }
  return student
}

async function currentAvatarPath(): Promise<string | null> {
  const { data, error } = await supabase().from('profiles').select('avatar_path').single()
  if (error) throw error
  return data.avatar_path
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
    const blob = dataUrlToBlob(dataUrl)
    const fileName = `avatar.${PHOTO_EXTENSION[blob.type] ?? 'jpg'}`
    // A new path for every photo, so no cached copy of the old one is ever shown
    const previous = await currentAvatarPath()
    const path = storagePath(await requireUserId(), `avatar-${crypto.randomUUID()}`, fileName)
    await uploadFile('avatars', path, blob, fileName)
    try {
      await updateProfile({ avatar_path: path, avatar_url: null })
    } catch (error) {
      await removeFiles('avatars', [path])
      throw error
    }
    await removeFiles('avatars', [previous])
    return loadStudent()
  },

  async removeStudentAvatar() {
    const previous = await currentAvatarPath()
    await updateProfile({ avatar_path: null, avatar_url: null })
    await removeFiles('avatars', [previous])
    return loadStudent()
  },
}
