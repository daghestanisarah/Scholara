/** Mock authentication (D-031): the guard, safe redirects, sign in/up/out and unsaved changes. */
import { currentPath, openPage, pageHeading, toast, waitForPage } from './support/app'
import { expect, test } from './support/fixtures'

const DEMO_EMAIL = 'lina.haddad@student.example.edu'
// A made-up demo password: the mock accepts any 8+ characters for the demo account
const DEMO_PASSWORD = 'demo-pass-1'

test.describe('signed out', () => {
  test.use({ signedIn: false })

  test('every app route opens sign-in with the exact URL to return to @smoke', async ({ page }) => {
    for (const path of ['/planner', '/assignments?item=asg-cs315-2', '/settings#settings-profile', '/courses/course-cs301']) {
      await page.goto(path)
      await expect(page).toHaveURL((url) => url.pathname === '/login')
      expect(new URL(page.url()).searchParams.get('redirect')).toBe(path)
      await expect(pageHeading(page)).toHaveText('Welcome back')
      await expect(page).toHaveTitle('Sign in · Scholara')
      await expect(page.getByRole('navigation')).toHaveCount(0)
    }
    await page.goto('/')
    await expect(page).toHaveURL(/\/login$/)
  })

  test('the 404 page works signed out', async ({ page }) => {
    await page.goto('/no-such-page')
    await expect(pageHeading(page)).toHaveText('Page not found')
  })

  test('sign-in validates, stays generic on failure and returns to the exact URL', async ({ page }) => {
    await page.goto('/login?redirect=%2Fassignments%3Fitem%3Dasg-cs315-2')
    await expect(page.getByText(`sign in with ${DEMO_EMAIL}`)).toBeVisible()
    const email = page.getByLabel('Email')
    const password = page.getByLabel('Password', { exact: true })
    const submit = page.getByRole('button', { name: 'Sign in' })

    await submit.click()
    await expect(email).toHaveAttribute('aria-invalid', 'true')
    await expect(password).toHaveAttribute('aria-invalid', 'true')
    await expect(email).toBeFocused()

    await email.fill('someone@else.edu')
    await password.fill(DEMO_PASSWORD)
    await password.press('Enter')
    const error = page.getByRole('alert').filter({ hasText: 'Email or password is incorrect.' })
    await expect(error).toBeFocused()
    await expect(email).toHaveValue('someone@else.edu')
    await expect(password).toHaveValue('')

    await email.fill(DEMO_EMAIL)
    await password.fill('short1')
    await submit.click()
    // A second failure in a row is focused too (the alert of the first is gone by then)
    await expect(error).toBeFocused()
    await expect(page).toHaveURL(/\/login/)

    // Show / hide password
    const showToggle = page.getByRole('button', { name: 'Show password' })
    await expect(showToggle).toHaveAttribute('aria-pressed', 'false')
    await showToggle.click()
    await expect(page.getByRole('button', { name: 'Hide password' })).toHaveAttribute('aria-pressed', 'true')
    await expect(password).toHaveAttribute('type', 'text')

    await email.fill(`  ${DEMO_EMAIL.toUpperCase()} `)
    await password.fill(DEMO_PASSWORD)
    await submit.click()
    await expect(page).toHaveURL((url) => `${url.pathname}${url.search}` === '/assignments?item=asg-cs315-2')
    await expect(page.getByRole('dialog')).toBeVisible()

    // Only the session flag is stored: never the email or password
    const storage = await page.evaluate(() => JSON.stringify({ ...localStorage, ...sessionStorage }))
    expect(storage).not.toContain(DEMO_PASSWORD)
    expect(storage).not.toContain('lina.haddad')
    expect(await page.evaluate(() => localStorage.getItem('scholara-session'))).toBe('1')
  })

  test('unsafe redirects fall back to the Overview', async ({ page }) => {
    for (const redirect of ['//evil.example', 'https://evil.example/', '/\\evil.example', '/login']) {
      await page.goto(`/login?redirect=${encodeURIComponent(redirect)}`)
      await page.getByLabel('Email').fill(DEMO_EMAIL)
      await page.getByLabel('Password', { exact: true }).fill(DEMO_PASSWORD)
      await page.getByRole('button', { name: 'Sign in' }).click()
      await expect(page).toHaveURL((url) => url.origin === new URL(page.url()).origin && url.pathname === '/')
      await waitForPage(page)
      await page.evaluate(() => localStorage.removeItem('scholara-session'))
    }
  })

  test('forgot password gives the same answer for any email', async ({ page }) => {
    await page.goto('/forgot-password')
    await expect(page).toHaveTitle('Reset password · Scholara')
    await page.getByRole('button', { name: 'Send reset link' }).click()
    await expect(page.getByLabel('Email')).toHaveAttribute('aria-invalid', 'true')
    await expect(page.getByLabel('Email')).toBeFocused()
    await page.getByLabel('Email').fill('nobody@nowhere.edu')
    await page.getByRole('button', { name: 'Send reset link' }).click()
    await expect(page.getByText('If an account exists for that email, we’ve sent a reset link.')).toBeVisible()
    await expect(page.getByLabel('Email')).toHaveCount(0)
    await page.getByRole('link', { name: 'Back to sign in' }).click()
    await expect(page).toHaveURL(/\/login$/)
  })

  test('sign-up validates, then welcomes the new student', async ({ page }) => {
    await page.goto('/signup')
    await expect(page).toHaveTitle('Create account · Scholara')
    await expect(page.getByText('At least 8 characters, with a letter and a number.')).toBeVisible()
    await page.getByRole('button', { name: 'Create account' }).click()
    for (const label of ['First name', 'Last name', 'Email', 'Password', 'Confirm password']) {
      await expect(page.getByLabel(label, { exact: true })).toHaveAttribute('aria-invalid', 'true')
    }
    await expect(page.getByLabel('First name')).toBeFocused()

    await page.getByLabel('First name').fill('Maya')
    await page.getByLabel('Last name').fill('Test')
    await page.getByLabel('Email').fill('maya@uni.example.edu')
    await page.getByLabel('Password', { exact: true }).fill('lettersonly')
    await page.getByLabel('Confirm password').fill('different1')
    await page.getByRole('button', { name: 'Create account' }).click()
    await expect(page.getByText('Your password needs a number.')).toBeVisible()
    await expect(page.getByText('The passwords don’t match.')).toBeVisible()

    await page.getByLabel('Password', { exact: true }).fill(DEMO_PASSWORD)
    await page.getByLabel('Confirm password').fill(DEMO_PASSWORD)
    await page.getByRole('button', { name: 'Create account' }).click()
    await expect(page.getByRole('checkbox')).toBeFocused()
    await page.getByRole('checkbox').check()
    await page.getByRole('button', { name: 'Create account' }).click()

    await expect(pageHeading(page)).toHaveText(/, Maya$/)
    await expect(toast(page, 'Welcome to Scholara, Maya!')).toBeVisible()
    await expect(page.getByRole('button', { name: 'Account menu for Maya Test' })).toBeVisible()
    await page.getByRole('button', { name: 'Complete your profile' }).click()
    await expect(page).toHaveURL(/\/settings#settings-profile$/)
    await expect(page.getByLabel('First name')).toHaveValue('Maya')
    await expect(page.getByRole('textbox', { name: 'Email' })).toHaveValue('maya@uni.example.edu')
  })
})

test.describe('signed in', () => {
  test('sign-in pages send you to the Overview', async ({ page }) => {
    for (const path of ['/login', '/signup']) {
      await page.goto(path)
      await expect(page).toHaveURL((url) => url.pathname === '/')
      await waitForPage(page)
    }
  })

  test('sign out from the profile menu @smoke', async ({ page }) => {
    await openPage(page, '/planner')
    await page.getByRole('button', { name: /^Account menu for/ }).click()
    await page.getByRole('button', { name: 'Sign out' }).click()
    await expect(page).toHaveURL((url) => currentPath(page) === '/login' && url.pathname === '/login')
    await expect(toast(page, 'You’ve signed out.')).toBeVisible()
    expect(await page.evaluate(() => localStorage.getItem('scholara-session'))).toBeNull()

    await page.reload()
    await expect(page).toHaveURL(/\/login$/)
    await page.goBack()
    await expect(page).toHaveURL(/\/login/)
  })

  test('sign out with unsaved Settings changes asks first', async ({ page }) => {
    await openPage(page, '/settings')
    await page.getByLabel('Major').fill('Data Science')
    const menu = page.getByRole('button', { name: /^Account menu for/ })

    await menu.click()
    await page.getByRole('button', { name: 'Sign out' }).click()
    const dialog = page.getByRole('dialog', { name: 'Leave without saving?' })
    await expect(dialog).toBeVisible()
    await dialog.getByRole('button', { name: 'Stay on this page' }).click()
    await expect(dialog).toBeHidden()
    await expect(page).toHaveURL(/\/settings/)
    await expect(page.getByLabel('Major')).toHaveValue('Data Science')
    expect(await page.evaluate(() => localStorage.getItem('scholara-session'))).toBe('1')

    await menu.click()
    await page.getByRole('button', { name: 'Sign out' }).click()
    await dialog.getByRole('button', { name: 'Leave without saving' }).click()
    await expect(page).toHaveURL(/\/login$/)
    await expect(toast(page, 'You’ve signed out.')).toBeVisible()
    expect(await page.evaluate(() => localStorage.getItem('scholara-session'))).toBeNull()
  })
})
