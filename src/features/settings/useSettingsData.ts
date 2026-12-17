import { useCallback, useEffect, useState } from 'react'
import { refreshCurrentStudent, setCurrentStudent } from '@/hooks/useCurrentStudent'
import { clearAcademicCalendar, getAcademicCalendar } from '@/services/academicCalendarService'
import { connectMoodle, disconnectMoodle, getMoodleConnection, syncMoodle, type ConnectMoodleInput } from '@/services/moodleService'
import { getStudyProgress } from '@/services/studyProgressService'
import {
  getCurrentStudent,
  removeStudentAvatar,
  updateStudentAvatar,
  updateStudentProfile,
  updateStudyPreferences,
  type StudentProfilePatch,
} from '@/services/studentService'
import type { AcademicCalendar, MoodleConnection, Student, StudyPreferences } from '@/types'

export interface SettingsData {
  student: Student
  moodle: MoodleConnection
  /** The semester calendar (D-037), null when there is none. */
  calendar: AcademicCalendar | null
  /** All courses' weekly study targets together, in hours (D-064). */
  courseHours: number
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
    Promise.all([getCurrentStudent(), getMoodleConnection(), getAcademicCalendar(), getStudyProgress()])
      .then(([student, moodle, calendar, progress]) => {
        const courseHours = progress.reduce((total, { weeklyGoalHours }) => total + weeklyGoalHours, 0)
        if (active) setData({ student, moodle, calendar, courseHours })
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

  /** The photo applies on its own, not with the profile form's Save button (D-028). */
  const saveAvatar = useCallback(async (dataUrl: string) => saveStudent(await updateStudentAvatar(dataUrl)), [saveStudent])
  const removeAvatar = useCallback(async () => saveStudent(await removeStudentAvatar()), [saveStudent])

  const setMoodle = useCallback((moodle: MoodleConnection) => {
    setData((current) => current && { ...current, moodle })
  }, [])

  const syncNow = useCallback(async () => setMoodle(await syncMoodle()), [setMoodle])
  const connect = useCallback(async (input: ConnectMoodleInput) => setMoodle(await connectMoodle(input)), [setMoodle])
  const disconnect = useCallback(async () => setMoodle(await disconnectMoodle()), [setMoodle])

  /** Settings → Semester calendar → Remove. Throws on failure (for the caller's toast). */
  const removeCalendar = useCallback(async () => {
    await clearAcademicCalendar()
    refreshCurrentStudent()
    setData((current) => current && { ...current, calendar: null })
  }, [])

  return { data, error, retry, saveProfile, savePreferences, saveAvatar, removeAvatar, syncNow, connect, disconnect, removeCalendar }
}
