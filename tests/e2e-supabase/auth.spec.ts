/**
 * Supabase mode (D-058): sign-up with email confirmation, "Confirm your email first." with Resend,
 * the password reset, sign-out clearing every shared store, and settings that survive a reload.
 */
import type { Page } from '@playwright/test'
import {
  accountClient,
  authLink,
  createAccount,
  deleteAccounts,
  emailsTo,
  expect,
  holdEmails,
  newPassword,
  section,
  rowSaved,
  signIn,
  signOut,
  test,
  uniqueEmail,
} from './support'

const signUpEmail = uniqueEmail('signup')
const limitedEmail = uniqueEmail('limited')
const usEmail = uniqueEmail('us')

test.afterAll(async () => {
  await deleteAccounts(signUpEmail, limitedEmail, usEmail)
})

async function fillSignUp(page: Page, email: string, password: string) {
  await page.goto('/signup')
  await page.getByLabel('First name').fill('Nour')
  await page.getByLabel('Last name').fill('Saleh')
  await page.getByLabel('Email').fill(email)
  await page.getByLabel('Password', { exact: true }).fill(password)
  await page.getByLabel('Confirm password').fill(password)
  await page.getByLabel('I agree to the Terms and Privacy Policy').check()
  await page.getByRole('button', { name: 'Create account' }).click()
}

test('sign up, confirm the email, and only then sign in', async ({ page }) => {
  const password = newPassword()
  await fillSignUp(page, signUpEmail, password)

  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Check your email')
  await expect(page.getByRole('status').filter({ hasText: signUpEmail })).toBeVisible()
  await expect(page).toHaveTitle('Check your email · Scholara')

  // Before confirming: a wrong password stays generic; the right one asks to confirm, with Resend
  await signIn(page, signUpEmail, `${password}-wrong`)
  await expect(page.getByRole('alert').filter({ hasText: 'Email or password is incorrect.' })).toBeVisible()
  await expect(page.getByRole('button', { name: 'Resend confirmation email' })).toHaveCount(0)

  await page.getByLabel('Password', { exact: true }).fill(password)
  await page.getByRole('button', { name: 'Sign in' }).click()
  await expect(page.getByRole('alert').filter({ hasText: 'Confirm your email first.' })).toBeFocused()
  await page.getByRole('button', { name: 'Resend confirmation email' }).click()
  await expect(page.getByText('Sent. Check your inbox and spam folder.')).toBeVisible()

  const emails = await emailsTo(signUpEmail, 2) // the sign-up email and the resent one
  expect(emails.every((email) => email.subject === 'Confirm your email address')).toBe(true)

  // The link confirms the account and signs in (the tokens leave the address bar at once)
  await page.goto(authLink(emails[0].text))
  await expect(page).toHaveURL((url) => url.pathname === '/' && url.hash === '')
  await expect(page.getByRole('button', { name: 'Account menu for Nour Saleh' })).toBeVisible()

  // The session is supabase-js's; no password or mock flag is stored anywhere
  const storage = await page.evaluate(() => ({ ...localStorage, ...sessionStorage }) as Record<string, string>)
  expect(Object.keys(storage)).toContain('scholara-auth')
  expect(storage).not.toHaveProperty('scholara-session')
  expect(JSON.stringify(storage)).not.toContain(password)

  await signOut(page)
  // /login opens first, then the session goes
  await expect.poll(() => page.evaluate(() => localStorage.getItem('scholara-auth') !== null)).toBe(false)
  await page.goto('/planner')
  await expect(page).toHaveURL(/\/login\?redirect=%2Fplanner$/)
})

test.describe('a sign-up from a US browser in New York', () => {
  test.use({ locale: 'en-US', timezoneId: 'America/New_York' })

  test('the new profile gets the browser’s zone (D-068) and first day of the week (D-069)', async ({ page }) => {
    const password = newPassword()
    await fillSignUp(page, usEmail, password)
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Check your email')
    const [email] = await emailsTo(usEmail)
    await page.goto(authLink(email.text))
    await expect(page.getByRole('button', { name: 'Account menu for Nour Saleh' })).toBeVisible()

    // Stored by the sign-up trigger from the form's metadata
    const client = await accountClient({ email: usEmail, password })
    expect((await client.from('profiles').select('time_zone').single()).data).toEqual({ time_zone: 'America/New_York' })
    expect((await client.from('preferences').select('week_start').single()).data).toEqual({ week_start: 'sunday' })

    // And the app uses them: no device notice, Settings shows both
    await expect(page.getByRole('status').filter({ hasText: 'Your device is set to' })).toHaveCount(0)
    await page.goto('/settings')
    await expect(section(page, 'Profile').getByRole('combobox', { name: 'Time zone' })).toHaveValue('America/New_York')
    await expect(section(page, 'Study preferences').getByRole('combobox', { name: 'Week starts on' })).toHaveValue('sunday')
  })
})

test('an email limit (429) shows no error and reveals nothing; Resend waits calmly', async ({ page }) => {
  const password = newPassword()
  await fillSignUp(page, limitedEmail, password)
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Check your email')
  holdEmails(limitedEmail) // from now on Supabase answers 429 for this address

  // Signing up again: the same screen, no error
  await fillSignUp(page, limitedEmail, password)
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Check your email')
  await expect(page.getByRole('alert')).toHaveCount(0)

  // Resend: a calm wait, the button disabled (for a minute), no error
  await page.getByRole('button', { name: 'Resend confirmation email' }).click()
  await expect(page.getByRole('status').filter({ hasText: 'Please wait a minute before asking for another email.' })).toBeVisible()
  await expect(page.getByRole('button', { name: 'Resend confirmation email' })).toBeDisabled()
  await expect(page.getByRole('alert')).toHaveCount(0)

  // Password reset: the usual confirmation
  await page.goto('/forgot-password')
  await page.getByLabel('Email').fill(limitedEmail)
  await page.getByRole('button', { name: 'Send reset link' }).click()
  await expect(page.getByText('If an account exists for that email, we’ve sent a reset link.')).toBeVisible()
  await expect(page.getByRole('alert')).toHaveCount(0)
})

test('an expired or used confirmation link says so on the sign-in page', async ({ page }) => {
  await page.goto('/login#error=access_denied&error_code=otp_expired&error_description=Email+link+is+invalid+or+has+expired')
  await expect(page.getByText('That email link has expired or was already used. Sign in to get a new one.')).toBeVisible()
})

test('reset the password with the emailed link; the link works once', async ({ page }) => {
  const account = await createAccount('Reset')
  await page.goto('/forgot-password')
  await page.getByLabel('Email').fill(account.email)
  await page.getByRole('button', { name: 'Send reset link' }).click()
  await expect(page.getByText('If an account exists for that email, we’ve sent a reset link.')).toBeVisible()
  await expect(page.getByText('The link works once and expires after an hour.')).toBeVisible()

  const [email] = await emailsTo(account.email)
  expect(email.subject).toBe('Reset your password')
  const link = authLink(email.text)
  await page.goto(link)
  await expect(page).toHaveURL((url) => url.pathname === '/reset-password' && url.hash === '')
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Choose a new password')

  const changed = newPassword()
  await page.getByLabel('New password', { exact: true }).fill(changed)
  await page.getByLabel('Confirm new password').fill(changed)
  await page.getByRole('button', { name: 'Save new password' }).click()
  await expect(page).toHaveURL((url) => url.pathname === '/')
  await expect(page.getByText('Your password has been changed.')).toBeVisible()

  await signOut(page)
  await signIn(page, account.email, account.password)
  await expect(page.getByRole('alert').filter({ hasText: 'Email or password is incorrect.' })).toBeVisible()
  await page.getByLabel('Password', { exact: true }).fill(changed)
  await page.getByRole('button', { name: 'Sign in' }).click()
  await expect(page).toHaveURL((url) => url.pathname === '/')
  await signOut(page)

  // The same link again: used up
  await page.goto(link)
  await expect(page).toHaveURL(/\/reset-password/)
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('This link can’t be used')
  await expect(page.getByRole('link', { name: 'Request a new link' })).toBeVisible()
})

test('a password reset for an unknown email looks the same', async ({ page }) => {
  await page.goto('/forgot-password')
  await page.getByLabel('Email').fill(uniqueEmail('nobody'))
  await page.getByRole('button', { name: 'Send reset link' }).click()
  await expect(page.getByText('If an account exists for that email, we’ve sent a reset link.')).toBeVisible()
})

test('signing out clears the shared stores: the next account never sees the last one’s profile', async ({ page }) => {
  const first = await createAccount('Rania')
  const second = await createAccount('Omar')

  await signIn(page, first.email, first.password)
  await expect(page.getByRole('button', { name: 'Account menu for Rania Tester' })).toBeVisible()
  await page.goto('/settings')
  await expect(section(page, 'Profile').getByRole('textbox', { name: 'First name' })).toHaveValue('Rania')
  await signOut(page)

  // Same tab, no reload: the top bar and Settings show only the new account
  await page.getByLabel('Email').fill(second.email)
  await page.getByLabel('Password', { exact: true }).fill(second.password)
  await page.getByRole('button', { name: 'Sign in' }).click()
  await expect(page.getByRole('button', { name: 'Account menu for Omar Tester' })).toBeVisible()
  await expect(page.getByText('Rania')).toHaveCount(0)
})

test('settings are saved to the database and survive a reload', async ({ page }) => {
  const account = await createAccount('Lama')
  await signIn(page, account.email, account.password)
  await expect(page).toHaveURL((url) => url.pathname === '/')
  await page.goto('/settings')

  const profile = section(page, 'Profile')
  // A new account (no university, major or year yet) can save a preferred name at once
  await expect(profile.getByRole('textbox', { name: 'University' })).toHaveValue('')
  await expect(profile.getByRole('combobox', { name: 'Year of study' })).toHaveValue('')
  await profile.getByRole('textbox', { name: 'Preferred name (optional)' }).fill('Lulu')
  await profile.getByRole('button', { name: 'Save changes' }).click()
  await expect(page.getByText('Saved your profile.')).toBeVisible()
  await expect(page.getByRole('button', { name: 'Account menu for Lulu Tester' })).toBeVisible()

  await profile.getByRole('textbox', { name: 'Major' }).fill('Data Science')
  await profile.getByRole('button', { name: 'Save changes' }).click()
  await expect(page.getByText('Saved your profile.').first()).toBeVisible()

  const study = section(page, 'Study preferences')
  await study.getByRole('spinbutton', { name: 'Daily study target (hours)' }).fill('3')
  await study.getByRole('button', { name: 'Save changes' }).click()

  const notifications = section(page, 'Notifications & reminders')
  const switchSaved = rowSaved(page, 'preferences')
  await notifications.getByRole('switch', { name: 'Study tips' }).click()
  await expect(notifications.getByRole('switch', { name: 'Study tips' })).toHaveAttribute('aria-checked', 'false')
  await switchSaved

  await page.reload()
  await expect(section(page, 'Profile').getByRole('textbox', { name: 'Major' })).toHaveValue('Data Science')
  await expect(section(page, 'Profile').getByRole('textbox', { name: 'Preferred name (optional)' })).toHaveValue('Lulu')
  await expect(section(page, 'Study preferences').getByRole('spinbutton', { name: 'Daily study target (hours)' })).toHaveValue('3')
  await expect(section(page, 'Notifications & reminders').getByRole('switch', { name: 'Study tips' })).toHaveAttribute(
    'aria-checked',
    'false',
  )

  // A new email waits for both confirmation links; the old one stays until then
  const newEmail = uniqueEmail('lama-new')
  await section(page, 'Profile').getByRole('textbox', { name: 'Email' }).fill(newEmail)
  await section(page, 'Profile').getByRole('button', { name: 'Save changes' }).click()
  await expect(page.getByText('Your email changes once you open the links we sent to both addresses.')).toBeVisible()
  await expect(section(page, 'Profile').getByRole('textbox', { name: 'Email' })).toHaveValue(account.email)
  await expect(section(page, 'Profile').getByText(`Changing to ${newEmail}`)).toBeVisible()
  await emailsTo(newEmail)
})

test('the sign-in pages wait for the session check (no flash of the wrong page)', async ({ page }) => {
  const account = await createAccount('Hala')
  await signIn(page, account.email, account.password)
  await expect(page).toHaveURL((url) => url.pathname === '/')
  // Signed in: the sign-in page opens the Overview; a reload keeps the session
  await page.goto('/login')
  await expect(page).toHaveURL((url) => url.pathname === '/')
  await page.goto('/reset-password')
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('You’re signed in')
})
