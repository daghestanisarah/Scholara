/** AI Assistant (demo replies, D-034, D-035): send, conversations in the URL, rename, delete, context. */
import { openPage } from './support/app'
import { expect, test } from './support/fixtures'

test('send a message and get the demo reply @smoke', async ({ page }) => {
  await openPage(page, '/assistant')
  await expect(page.getByRole('heading', { name: 'Hi Lina, welcome to Scholara’s AI Assistant' })).toBeVisible()
  const message = page.getByRole('textbox', { name: 'Message to the AI Assistant' })
  await expect(page.getByRole('button', { name: 'Send message' })).toBeDisabled()
  await message.fill('What is a heap?')
  await message.press('Enter')
  await expect(page.getByRole('main').getByRole('heading', { level: 2 })).toHaveText('What is a heap?')
  await expect(page.getByRole('main')).toContainText('Demo response: no AI provider is connected yet')
  await expect(page).toHaveURL(/\?conversation=.+/)
  await expect(page.getByRole('complementary', { name: 'Context and conversations' })).toContainText('2 conversations')
  await expect(message).toHaveValue('')
})

test('Shift+Enter adds a line instead of sending', async ({ page }) => {
  await openPage(page, '/assistant')
  const message = page.getByRole('textbox', { name: 'Message to the AI Assistant' })
  await message.fill('line one')
  await message.press('Shift+Enter')
  await message.pressSequentially('line two')
  await expect(message).toHaveValue('line one\nline two')
})

test('switch, start new and delete conversations', async ({ page }) => {
  await openPage(page, '/assistant')
  const panel = page.getByRole('complementary', { name: 'Context and conversations' })
  await panel.getByRole('button', { name: /^Heaps: sift-up vs sift-down/ }).click()
  await expect(page).toHaveURL(/\?conversation=conv-1$/)
  await expect(page.getByRole('main').getByRole('heading', { level: 2 })).toHaveText('Heaps: sift-up vs sift-down')

  await page.getByRole('button', { name: 'New conversation' }).click()
  await expect(page.getByRole('main').getByRole('heading', { level: 2 })).toHaveText('New conversation')
  await expect(page).not.toHaveURL(/conversation=/)

  await panel.getByRole('button', { name: 'Delete “Heaps: sift-up vs sift-down”' }).click()
  await page.getByRole('dialog').getByRole('button', { name: /^Delete/ }).click()
  await expect(panel).toContainText(/No conversations|0 conversations/)
})

test('context: a course enables its materials and the study tools', async ({ page }) => {
  await openPage(page, '/assistant')
  const panel = page.getByRole('complementary', { name: 'Context and conversations' })
  await expect(page.getByRole('button', { name: 'Summarize', exact: true })).toBeDisabled()
  await panel.getByRole('combobox', { name: 'Course' }).selectOption({ label: 'CS301 · Data Structures and Algorithms' })
  const material = panel.getByRole('combobox', { name: 'Study material' })
  await expect(material).toBeEnabled()
  await material.selectOption({ index: 1 })
  await expect(page.getByRole('button', { name: 'Summarize', exact: true })).toBeEnabled()
  await page.getByRole('group', { name: 'Response style' }).getByRole('button', { name: 'Exam-focused' }).click()
  await expect(page.getByRole('button', { name: 'Exam-focused' })).toHaveAttribute('aria-pressed', 'true')
})
