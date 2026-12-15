/**
 * The Supabase implementations of the student and notification-settings services (part 2, D-058),
 * called exactly as the app calls them: through the app's own client (`services/supabase/client.ts`)
 * with the public key, signed in as the student. They must return what the mock services return.
 */
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest'
import { mockNotificationSettings } from '@/data/mock/notificationSettings'
import { mockStudent } from '@/data/mock/student'
import { supabase } from '@/services/supabase/client'
import { supabaseNotificationSettingsService as settingsService } from '@/services/supabase/notificationSettingsService'
import { supabaseStudentService as studentService } from '@/services/supabase/studentService'
import type { StudyPreferences } from '@/types'
import { DEMO_PASSWORD as SEED_PASSWORD } from '../../scripts/seed/buildSeedSql'
import { adminClient, browserEnv, createStudent, deleteStudents, psql, type TestStudent } from './support/stack'

const SEED_EMAIL = mockStudent.email
let student: TestStudent | undefined

beforeAll(async () => {
  for (const [name, value] of Object.entries(browserEnv())) vi.stubEnv(name, value)
  student = await createStudent('Services')
})

afterAll(async () => {
  await supabase().auth.signOut({ scope: 'local' })
  await deleteStudents(student)
  vi.unstubAllEnvs()
  vi.unstubAllGlobals()
})

async function signInAs(email: string, password: string) {
  await supabase().auth.signOut({ scope: 'local' })
  const { error } = await supabase().auth.signInWithPassword({ email, password })
  if (error) throw error
}

describe('the demo student (seed) reads like the mock', () => {
  beforeAll(() => signInAs(SEED_EMAIL, SEED_PASSWORD))

  it('profile, study preferences and current week', async () => {
    const lina = await studentService.getCurrentStudent()
    const { id: _id, enrolledCourseIds: _courses, setup: _setup, ...expected } = mockStudent
    const { id, enrolledCourseIds, setup, ...actual } = lina
    expect(actual).toEqual(expected)
    expect(id).toMatch(/^[0-9a-f-]{36}$/)
    expect(enrolledCourseIds).toHaveLength(mockStudent.enrolledCourseIds.length)
    expect(setup).toEqual({ preferencesChecked: false, planAccepted: false, checklistHidden: false })
  })

  it('notification settings', async () => {
    expect(await settingsService.getNotificationSettings()).toEqual(mockNotificationSettings)
  })
})

describe('a new student saves their settings', () => {
  beforeAll(async () => {
    if (!student) throw new Error('no test student')
    await signInAs(student.email, student.password)
  })

  it('starts with the defaults and week 1', async () => {
    const fresh = await studentService.getCurrentStudent()
    expect(fresh).toMatchObject({
      id: student?.id,
      firstName: 'Services',
      lastName: 'Student',
      email: student?.email,
      academicYear: 1,
      currentWeek: 1,
      enrolledCourseIds: [],
      preferences: { dailyStudyHours: 2, preferredStudyTimes: ['evening'], maxSessionMinutes: 60 },
    })
    expect(fresh).not.toHaveProperty('preferredName')
    expect(fresh).not.toHaveProperty('avatarUrl')
    expect(fresh).not.toHaveProperty('pendingEmail')
  })

  it('profile: trimmed, preferred name optional, year as a number', async () => {
    const saved = await studentService.updateStudentProfile({
      firstName: ' Nour ',
      lastName: 'Saleh',
      preferredName: ' Noor ',
      email: student?.email ?? '',
      studentNumber: '2026-1',
      university: 'Example University',
      faculty: 'Engineering',
      major: 'Computer Engineering',
      academicYear: 'postgraduate',
      semester: 'Spring 2027',
    })
    expect(saved).toMatchObject({ firstName: 'Nour', preferredName: 'Noor', academicYear: 'postgraduate', semester: 'Spring 2027' })
    const cleared = await studentService.updateStudentProfile({
      firstName: 'Nour', lastName: 'Saleh', preferredName: '', email: student?.email ?? '', studentNumber: '', university: '',
      faculty: '', major: '', academicYear: 2, semester: '',
    })
    expect(cleared).not.toHaveProperty('preferredName')
    expect(cleared.academicYear).toBe(2)
  })

  it('study preferences tick the checklist step; the checklist steps save one at a time', async () => {
    const preferences: StudyPreferences = {
      dailyStudyHours: 3.5,
      preferredStudyTimes: ['morning', 'night'],
      maxSessionMinutes: 90,
      studyDays: ['monday', 'wednesday'],
    }
    const saved = await studentService.updateStudyPreferences(preferences)
    expect(saved.preferences).toEqual(preferences)
    expect(saved.setup).toEqual({ preferencesChecked: true, planAccepted: false, checklistHidden: false })
    await expect(studentService.updateStudyPreferences({ ...preferences, studyDays: [] })).rejects.toThrow('at least one')
    expect((await studentService.updateSemesterSetup({ checklistHidden: true })).setup).toEqual({
      preferencesChecked: true,
      planAccepted: false,
      checklistHidden: true,
    })
  })

  it('photo: saved and removed; other files refused', async () => {
    const photo = 'data:image/webp;base64,UklGRg=='
    expect((await studentService.updateStudentAvatar(photo)).avatarUrl).toBe(photo)
    expect(await studentService.removeStudentAvatar()).not.toHaveProperty('avatarUrl')
    await expect(studentService.updateStudentAvatar('data:text/html;base64,PGI+')).rejects.toThrow('WebP, JPEG or PNG')
  })

  it('notification settings: each part replaces the stored one; overdue stays on', async () => {
    const before = await settingsService.getNotificationSettings()
    const saved = await settingsService.updateNotificationSettings({
      enabledTypes: { ...before.enabledTypes, study_tip: false, overdue: false },
      emailEnabled: true,
    })
    expect(saved.enabledTypes).toMatchObject({ study_tip: false, overdue: true })
    expect(saved.emailEnabled).toBe(true)
    expect(saved.reminderLeadDays).toEqual({ low: 2, medium: 4, high: 7 })
    expect(await settingsService.getNotificationSettings()).toEqual(saved)
  })

  it('a new email waits for its confirmation links; the profile email can’t be written directly', async () => {
    const newEmail = `new-${student?.email}`
    // The confirmation links point back into the app (`appLink`); Node has no window of its own
    vi.stubGlobal('window', { location: { origin: 'http://localhost:5173' } })
    const current = await studentService.getCurrentStudent()
    const saved = await studentService.updateStudentProfile({
      firstName: current.firstName, lastName: current.lastName, preferredName: '', email: ` ${newEmail} `,
      studentNumber: current.studentNumber, university: current.university, faculty: current.faculty, major: current.major,
      academicYear: current.academicYear, semester: current.semester,
    })
    expect(saved.email).toBe(student?.email)
    expect(saved.pendingEmail).toBe(newEmail)

    const direct = await supabase().from('profiles').update({ email: 'someone@else.example' }).eq('user_id', student?.id ?? '').select()
    expect(direct.error?.code).toBe('42501')
    expect(psql(`select email from public.profiles where user_id = '${student?.id}'`)).toBe(student?.email)
  })

  it('every query only reaches the student’s own rows', async () => {
    // The seed's Lina is untouched by everything above
    const lina = await adminClient().from('profiles').select('first_name, avatar_url').eq('email', SEED_EMAIL).single()
    expect(lina.data).toEqual({ first_name: mockStudent.firstName, avatar_url: null })
  })
})
