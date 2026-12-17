/** Settings: profile, appearance, study preferences, notifications, Moodle (demo), unsaved changes, keyboard. */
import { asksBeforeClosing, navigateInApp, openPage, pageHeading, toast } from './support/app'
import { expect, test, type Page } from './support/fixtures'

const section = (page: Page, name: string) => page.getByRole('region', { name })

test.describe('profile', () => {
  test('validates, cancels and saves @smoke', async ({ page }) => {
    await openPage(page, '/settings')
    const profile = section(page, 'Profile')
    const save = profile.getByRole('button', { name: 'Save changes' })
    const firstName = profile.getByRole('textbox', { name: 'First name' })
    await expect(save).toBeDisabled()

    await firstName.fill('')
    await profile.getByRole('textbox', { name: 'Email' }).fill('lina@')
    await expect(save).toBeEnabled()
    await expect(firstName).not.toHaveAttribute('aria-invalid', 'true') // no error before the first submit
    await save.click()
    await expect(firstName).toHaveAttribute('aria-invalid', 'true')
    await expect(firstName).toBeFocused()
    await expect(profile.getByText('Enter your first name.')).toBeVisible()
    await expect(profile.getByText('Enter a valid email address, e.g. name@university.edu.')).toBeVisible()
    await firstName.fill('Lina')
    await expect(profile.getByText('Enter your first name.')).toBeHidden() // live after the first submit

    await profile.getByRole('button', { name: 'Cancel' }).click()
    await expect(profile.getByRole('textbox', { name: 'Email' })).toHaveValue('lina.haddad@student.example.edu')
    await expect(save).toBeDisabled()

    await profile.getByRole('textbox', { name: 'Preferred name (optional)' }).fill('Lin')
    await profile.getByRole('textbox', { name: 'Preferred name (optional)' }).press('Enter')
    await expect(toast(page, 'Saved your profile.')).toBeVisible()
    await expect(save).toBeDisabled()

    // The preferred name is used in greetings
    await navigateInApp(page, '/')
    await expect(pageHeading(page)).toHaveText(/, Lin$/)
    await navigateInApp(page, '/assistant')
    await expect(page.getByRole('heading', { name: /^Hi Lin,/ })).toBeVisible()
  })

  test('leaving with unsaved changes asks first', async ({ page }) => {
    await openPage(page, '/settings')
    await section(page, 'Profile').getByRole('textbox', { name: 'Major' }).fill('Data Science')
    await page.getByRole('navigation', { name: 'Main' }).getByRole('link', { name: 'Assignments' }).click()
    const dialog = page.getByRole('dialog', { name: 'Leave without saving?' })
    await expect(dialog).toContainText('Profile')
    await expect(dialog.getByRole('button', { name: 'Stay on this page' })).toBeFocused()
    await page.keyboard.press('Escape')
    await expect(page).toHaveURL(/\/settings/)
    await expect(section(page, 'Profile').getByRole('textbox', { name: 'Major' })).toHaveValue('Data Science')

    await page.getByRole('navigation', { name: 'Main' }).getByRole('link', { name: 'Assignments' }).click()
    await dialog.getByRole('button', { name: 'Leave without saving' }).click()
    await expect(page).toHaveURL(/\/assignments$/)
    await navigateInApp(page, '/settings')
    await expect(section(page, 'Profile').getByRole('textbox', { name: 'Major' })).toHaveValue('Computer Science')
    // A clean form leaves without asking
    await page.getByRole('navigation', { name: 'Main' }).getByRole('link', { name: 'Assignments' }).click()
    await expect(page).toHaveURL(/\/assignments$/)
  })

  test('closing the tab with unsaved changes asks first', async ({ page }) => {
    await openPage(page, '/settings')
    expect(await asksBeforeClosing(page)).toBe(false)
    await section(page, 'Profile').getByRole('textbox', { name: 'Major' }).fill('Data Science')
    expect(await asksBeforeClosing(page)).toBe(true)
  })
})

test.describe('study preferences', () => {
  test('validates and saves', async ({ page }) => {
    await openPage(page, '/settings')
    const study = section(page, 'Study preferences')
    const hours = study.getByRole('spinbutton', { name: 'Daily study target (hours)' })
    await hours.fill('9')
    await study.getByRole('button', { name: 'Save changes' }).click()
    await expect(study.getByText('Choose between 0.5 and 8 hours.')).toBeVisible()
    await expect(hours).toBeFocused()
    await hours.fill('2.3')
    await expect(study.getByText('Use whole or half hours, e.g. 2 or 2.5.')).toBeVisible()

    await hours.fill('2.5')
    for (const day of ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday']) {
      await study.getByRole('button', { name: day }).click()
    }
    await expect(study.getByText('Choose at least one day.')).toBeVisible()
    await study.getByRole('button', { name: 'Saturday' }).click()
    await study.getByRole('button', { name: 'Save changes' }).click()
    await expect(toast(page, 'Saved your study preferences.')).toBeVisible()
    await expect(study.getByRole('button', { name: 'Saturday' })).toHaveAttribute('aria-pressed', 'true')
    await expect(study.getByRole('button', { name: 'Monday' })).toHaveAttribute('aria-pressed', 'false')

    await navigateInApp(page, '/planner')
    await navigateInApp(page, '/settings')
    await expect(section(page, 'Study preferences').getByRole('spinbutton')).toHaveValue('2.5')
  })
})

test.describe('notifications', () => {
  test('switches save straight away; locked ones stay on', async ({ page }) => {
    await openPage(page, '/settings#settings-notifications')
    const notifications = section(page, 'Notifications & reminders')
    await expect(notifications.getByRole('switch', { name: 'Overdue alerts' })).toBeDisabled()
    await expect(notifications.getByRole('switch', { name: 'In-app' })).toBeDisabled()
    const email = notifications.getByRole('switch', { name: 'Email' })
    await expect(email).toHaveAttribute('aria-checked', 'false')

    await email.focus()
    await page.keyboard.press('Space')
    await expect(email).toHaveAttribute('aria-checked', 'true')
    await expect(toast(page, 'Saved.')).toBeVisible()

    const low = notifications.getByRole('combobox', { name: 'Low complexity' })
    await low.selectOption({ index: 0 })
    await expect(notifications.getByText(/^Due .*: reminders start /).first()).toBeVisible()

    await navigateInApp(page, '/planner')
    await navigateInApp(page, '/settings')
    await expect(section(page, 'Notifications & reminders').getByRole('switch', { name: 'Email' })).toHaveAttribute('aria-checked', 'true')
  })

  test('turning off a type hides it from the bell', async ({ page }) => {
    await openPage(page, '/settings')
    await expect(page.getByRole('button', { name: 'Notifications, 5 unread' })).toBeVisible()
    await section(page, 'Notifications & reminders').getByRole('switch', { name: 'Deadline reminders' }).click()
    await expect(page.getByRole('button', { name: /^Notifications, [0-4] unread$|^Notifications$/ })).toBeVisible()
  })
})

test.describe('appearance', () => {
  test('Dark applies at once, is stored, and the profile menu follows', async ({ page }) => {
    await openPage(page, '/settings#settings-appearance')
    const theme = section(page, 'Appearance').getByRole('group', { name: 'Theme' })
    await theme.getByRole('button', { name: 'Dark' }).click()
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark')
    await expect(toast(page, 'Saved. Theme: Dark.')).toBeVisible()
    expect(await page.evaluate(() => localStorage.getItem('scholara-theme'))).toBe('dark')

    await page.reload()
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark')
    await page.getByRole('button', { name: /^Account menu for/ }).click()
    await page.getByRole('button', { name: 'Light' }).last().click()
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'light')
    await expect(section(page, 'Appearance').getByRole('button', { name: 'Light' })).toHaveAttribute('aria-pressed', 'true')
  })
})

test.describe('Moodle (demo)', () => {
  test('sync, disconnect and connect again, never asking for a password', async ({ page }) => {
    await openPage(page, '/settings#settings-moodle')
    const moodle = section(page, 'Moodle connection')
    await moodle.getByRole('button', { name: 'Sync now' }).click()
    await expect(toast(page, 'Sync finished. Demo: no data was downloaded.')).toBeVisible()
    await expect(moodle.getByRole('definition').filter({ hasText: /^Just now|^\d+ min ago|^Now/ })).toBeVisible()

    await moodle.getByRole('button', { name: 'Disconnect' }).click()
    await page.getByRole('dialog', { name: 'Disconnect Moodle?' }).getByRole('button', { name: 'Disconnect' }).click()
    await expect(toast(page, 'Moodle disconnected.')).toBeVisible()

    await moodle.getByRole('button', { name: /^Connect/ }).click()
    const connect = page.getByRole('dialog', { name: 'Connect Moodle' })
    await expect(connect).toContainText('Demo mode.')
    await expect(connect.getByRole('textbox', { name: 'Moodle site address' })).toHaveValue(/moodle\.example\.edu/)
    await expect(page.locator('input[type=password]')).toHaveCount(0)

    await connect.getByRole('textbox', { name: 'Moodle site address' }).fill('moodle')
    await connect.getByRole('button', { name: 'Connect' }).click()
    await expect(connect.getByText('Enter a web address, e.g. moodle.university.edu.')).toBeVisible()
    await expect(connect.getByText('Enter your Moodle username.')).toBeVisible()
    await connect.getByRole('textbox', { name: 'Moodle site address' }).fill('https://lms.uni.example.edu/')
    await connect.getByRole('textbox', { name: 'Moodle username' }).fill('lina.h')
    await connect.getByRole('button', { name: 'Connect' }).click()
    await expect(toast(page, 'Moodle connected (demo).')).toBeVisible()
    await expect(moodle).toContainText('lms.uni.example.edu')
    await expect(moodle).toContainText('lina.h')
  })
})

test.describe('navigation and keyboard', () => {
  test('the section nav jumps to a section', async ({ page }) => {
    await openPage(page, '/settings')
    const nav = page.getByRole('navigation', { name: 'Settings sections' })
    await nav.getByRole('link', { name: 'Moodle' }).click()
    await expect(section(page, 'Moodle connection').getByRole('heading', { level: 2 })).toBeInViewport()
    await expect(nav.getByRole('link', { name: 'Moodle' })).toHaveAttribute('aria-current', /.+/)
  })

  test('every control is reachable by Tab with a visible focus ring', async ({ page }) => {
    await openPage(page, '/settings')
    await section(page, 'Profile').getByRole('textbox', { name: 'First name' }).focus()
    const seen = new Set<string>()
    for (let i = 0; i < 120; i++) {
      const info = await page.evaluate(() => {
        const el = document.activeElement as HTMLElement | null
        if (!el) return null
        const style = getComputedStyle(el)
        const ring = style.outlineStyle !== 'none' || style.boxShadow !== 'none'
        const name = el.getAttribute('aria-label') || el.id || el.textContent?.trim().slice(0, 30) || el.tagName
        return { name: `${el.tagName} ${name}`, ring }
      })
      if (!info || info.name.startsWith('BODY')) break // past the last control
      expect(info.ring, `focus ring on ${info.name}`).toBe(true)
      seen.add(info.name)
      await page.keyboard.press('Tab')
    }
    expect(seen.size).toBeGreaterThan(30)
  })
})
