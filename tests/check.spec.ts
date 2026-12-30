import { expect, test, type Page } from './offline'
import { readFile } from 'node:fs/promises'

async function seed(page: Page, count: number, waiting = 0) {
  await page.goto('/')
  const titles: string[] = await page.evaluate(async ({ count, waiting }) => {
    const { movies } = await import('/src/screen.ts' as string)
    const used = movies.slice(0, count + waiting)
    const ids = used.map((w: { id: string }) => w.id)
    localStorage.setItem('slottd.v1.movies', JSON.stringify({ groups: ids.slice(0, count).map((id: string) => [id]),
      unranked: ids.slice(count), decisions: [], picks: [], mode: 'list', custom: [] }))
    return used.map((w: { title: string }) => w.title)
  }, { count, waiting })
  await page.reload()
  await expect(page.locator('.rank-row')).toHaveCount(count)
  return titles
}
const order = (page: Page) => page.locator('.rank-row .title').allTextContents()
const stored = (page: Page) => page.evaluate(() => JSON.parse(localStorage.getItem('slottd.v1.movies')!))

test('agreeing with the list ten times leaves it alone', async ({ page }) => {
  const titles = await seed(page, 14)
  await page.getByRole('button', { name: 'Double-check' }).click()
  for (let i = 1; i <= 10; i++) {
    await expect(page.getByText('Double-check ' + i + ' of 10')).toBeVisible()
    const shown = await page.locator('.choice .title').allTextContents()
    const left = titles.indexOf(shown[0]) < titles.indexOf(shown[1])
    await page.keyboard.press(left ? 'ArrowLeft' : 'ArrowRight')
  }
  await expect(page.getByText('Your order holds up')).toBeVisible()
  expect((await stored(page)).decisions).toHaveLength(10)
  await page.getByRole('button', { name: 'Undo' }).click()
  await expect(page.getByText('Double-check 10 of 10')).toBeVisible()
  expect((await stored(page)).decisions).toHaveLength(9)
  await page.getByRole('button', { name: 'Stop', exact: true }).click()
  expect(await order(page)).toEqual(titles)
})

test('disagreeing moves the title you choose, with a way back', async ({ page }) => {
  const titles = await seed(page, 14)
  await page.getByRole('button', { name: 'Double-check' }).click()
  const choice = page.locator('.choice')
  const shown = await choice.locator('.title').allTextContents()
  const lower = titles.indexOf(shown[0]) > titles.indexOf(shown[1]) ? shown[0] : shown[1]
  const upper = shown.find(t => t !== lower)!
  const named = (title: string) => choice.filter({ has: page.locator('.title', { hasText: new RegExp('^' + title.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '$') }) })

  await named(lower).click()
  await expect(page.getByRole('heading', { name: 'Which one is out of place?' })).toBeVisible()
  await page.getByRole('button', { name: 'Undo' }).click()
  await expect(page.getByRole('heading', { name: 'Which do you prefer?' })).toBeVisible()
  await named(lower).click()
  await named(lower).click()
  // Keep choosing the moved title until it reaches the top.
  const top = page.getByText(lower + ' is now #1.')
  await expect(async () => {
    if (!await top.isVisible()) await named(lower).click({ timeout: 1000 })
    await expect(top).toBeVisible({ timeout: 300 })
  }).toPass()
  expect((await stored(page)).session.steps.at(-1).placed).toBeTruthy()
  await page.getByRole('button', { name: 'Undo' }).click()
  await expect(named(lower)).toBeVisible()
  await page.getByRole('button', { name: 'Cancel' }).click()
  await expect(page.getByRole('heading', { name: 'Which one is out of place?' })).toBeVisible()
  await expect(named(upper)).toContainText('Move down')
  await page.getByRole('button', { name: 'Leave both' }).click()
  await expect(page.getByText('Double-check 2 of 10')).toBeVisible()
  await page.getByRole('button', { name: 'Stop', exact: true }).click()
  expect(await order(page)).toEqual(titles)
})

test('search and filters narrow my rankings but keep real positions', async ({ page }) => {
  const titles = await seed(page, 30, 5)
  await page.getByLabel('Search my rankings').fill(titles[20])
  await expect(page.locator('.rank-row .title').first()).toBeVisible()
  const row = page.locator('.rank-row').filter({ hasText: titles[20] }).first()
  await expect(row.locator('.number')).toHaveText('21')
  await page.getByLabel('Search my rankings').fill('zz-nothing')
  await expect(page.getByText('Nothing in your list matches.')).toBeVisible()
  await page.getByRole('button', { name: 'Clear' }).click()
  await page.getByLabel('Decade').selectOption('1990')
  await expect(page.getByText(/^\d+ of 30 ranked$/)).toBeVisible()
  await page.getByRole('button', { name: 'Share' }).click()
  await expect(page.getByRole('img', { name: /^My top \d+ 1990s movies/ })).toBeVisible()
})

test('sharing saves an image and a Letterboxd file in order', async ({ page }) => {
  const titles = await seed(page, 12)
  await page.getByRole('button', { name: 'Share' }).click()
  const [image] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: 'Save image' }).click()])
  expect(image.suggestedFilename()).toBe('slottd-my-top-10-movies.png')
  expect((await readFile(await image.path())).subarray(1, 4).toString()).toBe('PNG')
  const [csv] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: 'Save for Letterboxd' }).click()])
  const rows = (await readFile(await csv.path(), 'utf8')).trim().split('\n')
  expect(rows).toHaveLength(13)
  expect(rows[1]).toContain(titles[0])
  expect(rows[1]).toMatch(/^\d*,tt\d+,/)
})
