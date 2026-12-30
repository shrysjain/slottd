import { expect, test, type Page } from '@playwright/test'
import { readFile } from 'node:fs/promises'

// Remote artwork is replaced so these checks do not depend on image hosts.
const pixel = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==', 'base64')
test.beforeEach(async ({ page }) => {
  await page.route(/metahub\.space|coverartarchive\.org/, route => route.fulfill({ contentType: 'image/png', body: pixel }))
})

const csv = 'Date,Name,Year,Letterboxd URI\n2025-01-01,Parasite,2019,https://boxd.it/a\n' +
  '2025-01-01,Home Alone,1990,https://boxd.it/b\n2025-01-01,Backyard Premiere,2020,https://boxd.it/c\n'

async function importFilms(page: Page) {
  await page.getByRole('button', { name: 'Import Letterboxd' }).click()
  await page.getByLabel('Letterboxd file').setInputFiles({ name: 'watched.csv', mimeType: 'text/csv', buffer: Buffer.from(csv) })
  await page.getByRole('button', { name: /^Import \d/ }).click()
}
async function rankTrio(page: Page) {
  for (let i = 0; i < 3; i++) await page.locator('.tile[aria-pressed="false"]').first().click()
  await page.getByRole('button', { name: /^Compare/ }).click()
  await page.getByRole('button', { name: 'Rank equally' }).click()
  await page.getByRole('button', { name: 'Rank equally' }).click()
  await expect(page.locator('.rank-row')).toHaveCount(3)
}

test('each tab keeps loading a large popular catalog', async ({ page }) => {
  for (const tab of ['movies', 'shows', 'music']) {
    await page.goto('/#' + tab)
    await expect(page.locator('nav [aria-current]')).toHaveAttribute('href', '#' + tab)
    await expect(page.locator('.tile')).toHaveCount(24)
    const total = Number((await page.locator('.total').innerText()).replace(/\D/g, ''))
    expect(total).toBeGreaterThan(900)
    for (const minimum of [48, 72, 96]) {
      await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight))
      await expect.poll(() => page.locator('.tile').count()).toBeGreaterThanOrEqual(minimum)
    }
    await page.evaluate(() => window.scrollTo(0, 0))
  }
})

test('genre and decade narrow the grid, and bookmarks collect in Saved', async ({ page }) => {
  await page.goto('/#music')
  await page.getByLabel('Genre').selectOption('Jazz')
  await page.getByLabel('Decade').selectOption('1950')
  await expect(page.locator('.total')).toHaveText(/^\d albums?$/)
  await page.locator('.tile-wrap').first().hover()
  const title = await page.locator('.tile .title').first().innerText()
  await page.getByRole('button', { name: 'Save ' + title, exact: true }).click()
  await page.getByLabel('Collection').selectOption('saved')
  await expect(page.locator('.tile .title')).toHaveText([title])
})

test('imported films wait unranked, then rank one after another', async ({ page }) => {
  await page.goto('/')
  await rankTrio(page)
  await importFilms(page)
  await expect(page.locator('.imported')).toContainText('2 films added')
  await expect(page.locator('.tile')).toHaveCount(3)
  await page.getByRole('button', { name: 'Start ranking' }).click()
  await page.getByRole('button', { name: 'Rank equally' }).click()
  await expect(page.locator('.rank-row')).toHaveCount(4)
  await expect(page.locator('.queue')).toContainText('1 to rank')
  await page.getByRole('button', { name: 'Rank next' }).click()
  await page.getByRole('button', { name: 'Skip' }).click()
  await expect(page.locator('.rank-row')).toHaveCount(4)
  await expect(page.locator('.later')).toHaveCount(1)
})

test('an import can be undone', async ({ page }) => {
  await page.goto('/')
  await importFilms(page)
  await expect(page.locator('.imported')).toContainText('3 films added')
  await page.getByRole('button', { name: 'Undo import' }).click()
  await page.getByRole('button', { name: 'My rankings' }).click()
  await expect(page.locator('.later')).toHaveCount(0)
})

test('arrow keys pick the title on that side', async ({ page }) => {
  await page.goto('/')
  for (let i = 0; i < 2; i++) await page.locator('.tile[aria-pressed="false"]').first().click()
  for (const [key, side] of [['ArrowLeft', 0], ['ArrowRight', 1]] as const) {
    await page.getByRole('button', { name: /^Compare/ }).click()
    const titles = await page.locator('.choice .title').allTextContents()
    await page.keyboard.press(key)
    await expect(page.locator('.rank-row .title').first()).toHaveText(titles[side])
    await page.getByRole('button', { name: 'Undo' }).click()
    await page.getByRole('button', { name: 'Edit picks' }).click()
  }
})

test('a backup restores every tab after a reset', async ({ page }) => {
  await page.goto('/')
  await rankTrio(page)
  const order = await page.locator('.rank-row .title').allTextContents()
  await page.getByRole('button', { name: 'Back up', exact: true }).click()
  const [download] = await Promise.all([
    page.waitForEvent('download'), page.getByRole('button', { name: 'Download backup' }).click(),
  ])
  const buffer = await readFile(await download.path())
  await page.evaluate(() => localStorage.clear())
  await page.reload()
  await page.getByRole('button', { name: 'How it works' }).click()
  await page.getByRole('button', { name: 'Back up or restore' }).click()
  const input = page.getByLabel('Slottd backup')
  await input.setInputFiles({ name: 'bad.json', mimeType: 'application/json', buffer: Buffer.from('{}') })
  await expect(page.getByRole('alert')).toContainText('Nothing was changed')
  await input.setInputFiles({ name: 'slottd.json', mimeType: 'application/json', buffer })
  await expect(page.getByText(/^Saved .+ 3 movies · 0 shows · 0 albums\.$/)).toBeVisible()
  await page.getByRole('button', { name: 'Replace my lists' }).click()
  await expect(page.locator('.rank-row .title')).toHaveText(order)
})
