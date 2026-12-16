/** Sign-up (D-053): email confirmation is on, and the trigger makes the profile and default preferences. */
import { randomUUID } from 'node:crypto'
import { afterAll, expect, it } from 'vitest'
import { adminClient, anonClient, psql, uniqueEmail } from './support/stack'

const email = uniqueEmail('signup')
const password = `pw-${randomUUID()}`
let userId: string | undefined

afterAll(async () => {
  if (userId) await adminClient().auth.admin.deleteUser(userId)
})

it('signs up without a session until the email is confirmed', async () => {
  const { data, error } = await anonClient().auth.signUp({ email, password, options: { data: { first_name: ' Nour ', last_name: 'Saleh' } } })
  expect(error).toBeNull()
  expect(data.session).toBeNull()
  expect(data.user?.email).toBe(email)
  userId = data.user?.id
})

it('makes the profile from the sign-up form, and the default preferences', async () => {
  const profile = await adminClient().from('profiles').select().eq('user_id', userId).single()
  expect(profile.data).toMatchObject({ first_name: 'Nour', last_name: 'Saleh', email, academic_year: null, avatar_url: null })
  expect(profile.data?.teaching_week_one).toMatch(/^\d{4}-\d{2}-\d{2}$/)

  const preferences = await adminClient().from('preferences').select().eq('user_id', userId).single()
  expect(preferences.data).toMatchObject({
    daily_study_hours: 2,
    preferred_study_times: ['evening'],
    max_session_minutes: 60,
    study_days: ['monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday', 'sunday'],
    reminder_lead_days: { low: 2, medium: 4, high: 7 },
    email_reminders: false,
    preferences_checked: false,
    plan_accepted: false,
    checklist_hidden: false,
  })
  expect(Object.values(preferences.data?.notification_types ?? {})).toEqual(Array(7).fill(true))
})

it('refuses to sign in before the email is confirmed', async () => {
  const { error } = await anonClient().auth.signInWithPassword({ email, password })
  expect(error?.code).toBe('email_not_confirmed')
})

it('says "confirm your email" only after the right password (D-058)', async () => {
  const { error } = await anonClient().auth.signInWithPassword({ email, password: `${password}-wrong` })
  expect(error?.code).toBe('invalid_credentials')
  // An unknown email gets the same answer as a wrong password
  const unknown = await anonClient().auth.signInWithPassword({ email: uniqueEmail('nobody'), password })
  expect(unknown.error?.code).toBe('invalid_credentials')
})

it('signing up again with the same email reveals nothing (no error, no session)', async () => {
  // Outside the per-address email limit, whatever the stack's max_frequency and the timing
  psql(`update auth.users set confirmation_sent_at = now() - interval '1 hour' where id = '${userId}'`)
  const { data, error } = await anonClient().auth.signUp({ email, password: `pw-${randomUUID()}` })
  expect(error).toBeNull()
  expect(data.session).toBeNull()
})

it('signs in once confirmed, and the student reads only their own profile', async () => {
  await adminClient().auth.admin.updateUserById(userId ?? '', { email_confirm: true })
  const db = anonClient()
  const signIn = await db.auth.signInWithPassword({ email, password })
  expect(signIn.error).toBeNull()
  const profiles = await db.from('profiles').select('first_name')
  expect(profiles.data).toEqual([{ first_name: 'Nour' }])
})

it('keeps the profile email in step with the account', async () => {
  const newEmail = uniqueEmail('changed')
  await adminClient().auth.admin.updateUserById(userId ?? '', { email: newEmail, email_confirm: true })
  const profile = await adminClient().from('profiles').select('email').eq('user_id', userId).single()
  expect(profile.data?.email).toBe(newEmail)
})

it('deletes everything with the account', async () => {
  await adminClient().auth.admin.deleteUser(userId ?? '')
  const left = await adminClient().from('preferences').select().eq('user_id', userId)
  expect(left.data).toEqual([])
  userId = undefined
})
