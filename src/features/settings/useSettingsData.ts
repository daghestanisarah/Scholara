import { useCallback, useEffect, useState } from 'react'
import { refreshCurrentStudent, setCurrentStudent } from '@/hooks/useCurrentStudent'
import { clearAcademicCalendar, getAcademicCalendar, getCalendarFileLink } from '@/services/academicCalendarService'
import { getStudyProgress } from '@/services/studyProgressService'
import {
  getCurrentStudent,
  getTimeZoneChoices,
  removeStudentAvatar,
  updateStudentAvatar,
  updateStudentProfile,
  updateStudentTimeZone,
  updateStudyPreferences,
  type StudentProfilePatch,
} from '@/services/studentService'
import type { AcademicCalendar, Student, StudyPreferences } from '@/types'

export interface SettingsData {
  student: Student
  /** The semester calendar (D-037), null when there is none. */
  calendar: AcademicCalendar | null
  /** All courses' weekly study targets together, in hours (D-064). */
  courseHours: number
  /** The time zones on offer (D-068); null if the list couldn't be read (the database still checks). */
  timeZones: string[] | null
}

/**
 * Loads Settings through the services and exposes its save actions.
 * Profile, study-preference and photo saves publish the saved student to `useCurrentStudent()`,
 * so the top bar and profile menu update at once. Failures are thrown for the caller's toast.
 * Notification settings are not here: they live in the shared notification store
 * (`useNotificationStore` / `saveNotificationSettings`), so the bell updates at once too.
 */
export function useSettingsData() {
  const [data, setData] = useState<SettingsData | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [attempt, setAttempt] = useState(0)

  useEffect(() => {
    let active = true
    Promise.all([getCurrentStudent(), getAcademicCalendar(), getStudyProgress(), getTimeZoneChoices().catch(() => null)])
      .then(([student, calendar, progress, timeZones]) => {
        const courseHours = progress.reduce((total, { weeklyGoalHours }) => total + weeklyGoalHours, 0)
        if (active) setData({ student, calendar, courseHours, timeZones })
      })
      .catch(() => {
        if (active) setError('Your settings could not be loaded.')
      })
    return () => {
      active = false
    }
  }, [attempt])

  const retry = useCallback(() => {
    setError(null)
    setData(null)
    setAttempt((value) => value + 1)
  }, [])

  /** Publishes the saved student and returns it (e.g. for the profile form's new saved values). */
  const saveStudent = useCallback((student: Student) => {
    setData((current) => current && { ...current, student })
    setCurrentStudent(student)
    return student
  }, [])

  const saveProfile = useCallback(
    async (patch: StudentProfilePatch) => saveStudent(await updateStudentProfile(patch)),
    [saveStudent],
  )

  const savePreferences = useCallback(
    async (preferences: StudyPreferences) => saveStudent(await updateStudyPreferences(preferences)),
    [saveStudent],
  )

  /** The device notice's "Use Berlin" (D-068): only the time zone. */
  const saveTimeZone = useCallback(async (zone: string) => saveStudent(await updateStudentTimeZone(zone)), [saveStudent])

  /** The photo applies on its own, not with the profile form's Save button (D-028). */
  const saveAvatar = useCallback(async (dataUrl: string) => saveStudent(await updateStudentAvatar(dataUrl)), [saveStudent])
  const removeAvatar = useCallback(async () => saveStudent(await removeStudentAvatar()), [saveStudent])

  /** Settings → Semester calendar → Remove. Throws on failure (for the caller's toast). */
  const removeCalendar = useCallback(async () => {
    await clearAcademicCalendar()
    refreshCurrentStudent()
    setData((current) => current && { ...current, calendar: null })
  }, [])

  /** Downloads the imported calendar file through a signed link (D-071). Throws if there is none or it fails. */
  const downloadCalendarFile = useCallback(async () => {
    const link = await getCalendarFileLink()
    if (!link) throw new Error('No stored calendar file')
    window.location.assign(link)
  }, [])

  return { data, error, retry, saveProfile, saveTimeZone, savePreferences, saveAvatar, removeAvatar, removeCalendar, downloadCalendarFile }
}
