/**
 * Helpers for the supabase-mode e2e tests: the local stack (accounts, the inbox) and a `test` that
 * fails on console errors and keeps every request on this machine. Like the integration tests, the
 * service-role key is only used here, to create and delete test accounts.
 */
import { test as base, expect, type Page } from '@playwright/test'
import { execFileSync } from 'node:child_process'
import { randomUUID } from 'node:crypto'
import { createClient } from '@supabase/supabase-js'
import { TIME_ZONE } from '../now'

interface Stack {
  API_URL: string
  PUBLISHABLE_KEY: string
  SERVICE_ROLE_KEY: string
  MAILPIT_URL: string
}

export const stack: Stack = JSON.parse(
  execFileSync('npx', ['supabase', 'status', '-o', 'json'], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] }),
)

const admin = createClient(stack.API_URL, stack.SERVICE_ROLE_KEY, {
  auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
})

export const uniqueEmail = (label: string) => `e2e-${label}-${randomUUID().slice(0, 8)}@example.com`
export const newPassword = () => `pw-${randomUUID().slice(0, 12)}`

const created: string[] = []

/** A confirmed account made through the admin API (deleted after the file with `deleteAccounts`). */
export async function createAccount(firstName: string) {
  const email = uniqueEmail(firstName.toLowerCase())
  const password = newPassword()
  const { data, error } = await admin.auth.admin.createUser({
    email,
    password,
    email_confirm: true,
    // The browser's zone, as the sign-up form sends it (D-068)
    user_metadata: { first_name: firstName, last_name: 'Tester', time_zone: TIME_ZONE },
  })
  if (error) throw error
  created.push(data.user.id)
  return { id: data.user.id, email, password, firstName }
}

/** The API signed in as `account` (the public key, like the browser): to set up its own rows quickly. */
export async function accountClient(account: { email: string; password: string }) {
  const client = createClient(stack.API_URL, stack.PUBLISHABLE_KEY, {
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
  })
  const { error } = await client.auth.signInWithPassword(account)
  if (error) throw error
  return client
}

/** A course of the account's own; returns its id. */
export async function addCourse(client: Awaited<ReturnType<typeof accountClient>>, code: string, title: string): Promise<string> {
  const { data, error } = await client.from('courses').insert({ code, title }).select('id').single()
  if (error) throw error
  return data.id as string
}

/**
 * Makes Supabase's per-address email limit refuse every new email to `email` (its "sent at" times
 * set an hour ahead), without waiting on timing: the real 429 path, on purpose.
 */
export function holdEmails(email: string) {
  execFileSync(
    'docker',
    ['exec', '-i', 'supabase_db_scholara', 'psql', '-U', 'postgres', '-v', 'ON_ERROR_STOP=1', '-qAt'],
    {
      input: `update auth.users set confirmation_sent_at = now() + interval '1 hour', recovery_sent_at = now() + interval '1 hour' where email = '${email.replace(/'/g, "''")}';`,
      stdio: ['pipe', 'ignore', 'pipe'],
    },
  )
}

/**
 * Deletes the accounts made by this file, also the ones made through the sign-up page, and their
 * stored files first (deleting an account doesn't remove them yet, D-071).
 */
export async function deleteAccounts(...emails: string[]) {
  const { data } = await admin.auth.admin.listUsers({ perPage: 1000 })
  const ids = new Set(created)
  for (const user of data.users) if (user.email && emails.includes(user.email)) ids.add(user.id)
  for (const id of ids) {
    for (const bucket of ['materials', 'calendars', 'avatars']) {
      const files = (await admin.storage.from(bucket).list(id)).data ?? []
      if (files.length) await admin.storage.from(bucket).remove(files.map((file) => `${id}/${file.name}`))
    }
    await admin.auth.admin.deleteUser(id)
  }
  created.length = 0
}

interface MailpitSummary {
  ID: string
  Subject: string
}

/** The newest emails to `to` (newest first), as plain text, once at least `count` have arrived. */
export async function emailsTo(to: string, count = 1): Promise<{ subject: string; text: string }[]> {
  let found: MailpitSummary[] = []
  await expect
    .poll(
      async () => {
        const response = await fetch(`${stack.MAILPIT_URL}/api/v1/search?query=${encodeURIComponent(`to:"${to}"`)}`)
        found = ((await response.json()) as { messages: MailpitSummary[] }).messages
        return found.length
      },
      { message: `${count} email(s) to ${to}`, timeout: 15_000 },
    )
    .toBeGreaterThanOrEqual(count)
  return Promise.all(
    found.map(async ({ ID, Subject }) => {
      const message = (await (await fetch(`${stack.MAILPIT_URL}/api/v1/message/${ID}`)).json()) as { Text: string }
      return { subject: Subject, text: message.Text }
    }),
  )
}

/** The Supabase Auth link in an email (it leads back into the app). */
export function authLink(text: string): string {
  const link = /https?:\/\/\S+\/auth\/v1\/verify\?\S+/.exec(text)?.[0]
  if (!link) throw new Error(`No auth link in:\n${text}`)
  return link.replace(/[)\]>.,]+$/, '')
}

/** Every page of the app, with its main heading (`courseId`: one of the account's courses, if it has any). */
export function appPages(courseId?: string): { path: string; heading: string | RegExp }[] {
  return [
    { path: '/', heading: /^Good (morning|afternoon|evening)/ },
    { path: '/courses', heading: 'My Courses' },
    ...(courseId ? [{ path: `/courses/${courseId}`, heading: /./ }] : []),
    { path: '/planner', heading: 'Study Planner' },
    { path: '/calendar', heading: 'Semester calendar' },
    { path: '/calendar/import', heading: 'Import your semester calendar' },
    { path: '/calendar/dates', heading: 'Enter your semester dates' },
    { path: '/assignments', heading: 'Assignments' },
    { path: '/assistant', heading: 'AI Assistant' },
    { path: '/materials', heading: 'Study Materials' },
    { path: '/settings', heading: 'Settings' },
  ]
}

/** Opens a page and waits until its data has loaded without an error. */
export async function openAppPage(page: Page, path: string, heading: string | RegExp) {
  await page.goto(path)
  const main = page.getByRole('main')
  await expect(main.getByRole('heading', { level: 1 }), path).toHaveText(heading)
  await page.waitForLoadState('networkidle')
  await expect(main.getByText('Something went wrong'), path).toHaveCount(0)
  return main
}

/** Expected failed requests (a wrong password answers 400): Chrome logs them as console errors. */
function expectedFailure(text: string, url: string): boolean {
  return text.startsWith('Failed to load resource') && url.startsWith(`${stack.API_URL}/auth/v1/`)
}

export const test = base.extend<{ consoleErrors: string[]; _consoleCheck: void }>({
  consoleErrors: async ({ page }, provide) => {
    const errors: string[] = []
    page.on('pageerror', (error) => errors.push(`pageerror: ${error.message}`))
    page.on('console', (message) => {
      if (message.type() !== 'error' && message.type() !== 'warning') return
      if (expectedFailure(message.text(), message.location().url)) return
      errors.push(`console.${message.type()}: ${message.text()}`)
    })
    await provide(errors)
  },

  page: async ({ page, baseURL }, provide) => {
    // Only the app and the local Supabase stack
    await page.context().route(
      (url) => !url.href.startsWith(baseURL ?? 'http://127.0.0.1') && !url.href.startsWith(stack.API_URL),
      (route) => route.abort(),
    )
    await page.addInitScript(() => {
      if (!localStorage.getItem('scholara-theme')) localStorage.setItem('scholara-theme', 'light')
    })
    await provide(page)
  },

  _consoleCheck: [
    async ({ consoleErrors }, provide) => {
      await provide()
      expect(consoleErrors, 'console errors or uncaught exceptions').toEqual([])
    },
    { auto: true },
  ],
})

export { expect, type Page }

export async function signIn(page: Page, email: string, password: string) {
  await page.goto('/login')
  await page.getByLabel('Email').fill(email)
  await page.getByLabel('Password', { exact: true }).fill(password)
  await page.getByRole('button', { name: 'Sign in' }).click()
}

export async function signOut(page: Page) {
  await page.getByRole('button', { name: /^Account menu for/ }).click()
  await page.getByRole('button', { name: 'Sign out' }).click()
  await expect(page).toHaveURL(/\/login$/)
}

/**
 * Waits until a change to a row of `table` is saved. For controls that show the new value at once
 * (statuses, switches): call it before the click and await it before a reload, which would cancel
 * a save that is still on its way.
 */
export async function rowSaved(page: Page, table: string): Promise<void> {
  const response = await page.waitForResponse((r) => r.request().method() === 'PATCH' && r.url().includes(`/rest/v1/${table}?`))
  expect(response.ok(), `saving ${table}`).toBe(true)
}

/** One Settings section, by its heading. */
export function section(page: Page, name: string) {
  return page.getByRole('region', { name })
}
