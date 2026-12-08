import { useCallback, useEffect, useState } from 'react'
import { setCurrentStudent } from '@/hooks/useCurrentStudent'
import { connectMoodle, disconnectMoodle, getMoodleConnection, syncMoodle, type ConnectMoodleInput } from '@/services/moodleService'
import {
  getNotificationSettings,
  updateNotificationSettings,
  type NotificationSettingsPatch,
} from '@/services/notificationSettingsService'
import {
  getCurrentStudent,
  updateStudentProfile,
  updateStudyPreferences,
  type StudentProfilePatch,
} from '@/services/studentService'
import type { MoodleConnection, NotificationSettings, Student, StudyPreferences } from '@/types'

export interface SettingsData {
  student: Student
  notifications: NotificationSettings
  moodle: MoodleConnection
}

/**
 * Loads Settings through the services and exposes its save actions.
 * Profile and study-preference saves publish the saved student to `useCurrentStudent()`,
 * so the top bar and profile menu update at once. Failures are thrown for the caller's toast.
 */
export function useSettingsData() {
  const [data, setData] = useState<SettingsData | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [attempt, setAttempt] = useState(0)

  useEffect(() => {
    let active = true
    Promise.all([getCurrentStudent(), getNotificationSettings(), getMoodleConnection()])
      .then(([student, notifications, moodle]) => {
        if (active) setData({ student, notifications, moodle })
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

  const saveStudent = useCallback((student: Student) => {
    setData((current) => current && { ...current, student })
    setCurrentStudent(student)
  }, [])

  const saveProfile = useCallback(
    async (patch: StudentProfilePatch) => saveStudent(await updateStudentProfile(patch)),
    [saveStudent],
  )

  const savePreferences = useCallback(
    async (preferences: StudyPreferences) => saveStudent(await updateStudyPreferences(preferences)),
    [saveStudent],
  )

  /** Applies at once; reverts and re-throws if saving fails. */
  const saveNotifications = useCallback(
    async (patch: NotificationSettingsPatch) => {
      const previous = data?.notifications
      setData((current) => current && { ...current, notifications: { ...current.notifications, ...patch } })
      try {
        const saved = await updateNotificationSettings(patch)
        setData((current) => current && { ...current, notifications: saved })
      } catch (caught) {
        if (previous) setData((current) => current && { ...current, notifications: previous })
        throw caught
      }
    },
    [data],
  )

  const setMoodle = useCallback((moodle: MoodleConnection) => {
    setData((current) => current && { ...current, moodle })
  }, [])

  const syncNow = useCallback(async () => setMoodle(await syncMoodle()), [setMoodle])
  const connect = useCallback(async (input: ConnectMoodleInput) => setMoodle(await connectMoodle(input)), [setMoodle])
  const disconnect = useCallback(async () => setMoodle(await disconnectMoodle()), [setMoodle])

  return { data, error, retry, saveProfile, savePreferences, saveNotifications, syncNow, connect, disconnect }
}
