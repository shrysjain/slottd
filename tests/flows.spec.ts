import { expect, test, type Page } from './offline'

const selected = '.tile[aria-pressed="true"]'

async function startComparison(page: Page) {
  await page.goto('/')
  for (let count = 1; count <= 3; count++) {
    await page.locator('.tile[aria-pressed="false"]').first().click()
    await expect(page.locator(selected)).toHaveCount(count)
  }
  await page.getByRole('button', { name: /^Compare/i }).click()
  await expect(page.locator('.choice')).toHaveCount(2)
}

test('rank a trio in two or three decisions and keep the order after reload', async ({ page }) => {
  await startComparison(page)
  const choices = page.locator('.choice')
  const rows = page.locator('.rank-row')
  await choices.first().click()
  await choices.last().click()
  await expect(choices.or(rows).first()).toBeVisible()
  if (await choices.first().isVisible()) await choices.first().click()
  await expect(rows).toHaveCount(3)
  const order = await rows.allTextContents()
  await page.reload()
  await expect(rows).toHaveText(order)

  for (const name of ['Shows', 'Music']) {
    await page.getByRole('link', { name, exact: true }).click()
    await expect(page.locator('.tile').first()).toBeVisible()
    await expect(page.locator(selected)).toHaveCount(0)
    await expect(rows).toHaveCount(0)
  }
  await page.getByRole('link', { name: 'Movies', exact: true }).click()
  await expect(rows).toHaveText(order)
})

test('undo restores the pair, then equal ranks place all three works', async ({ page }) => {
  await startComparison(page)
  const choices = page.locator('.choice')
  const pair = await choices.allTextContents()
  await choices.first().click()
  await page.getByRole('button', { name: 'Undo' }).click()
  await expect(choices).toHaveText(pair)
  const tie = page.getByRole('button', { name: 'Rank equally' })
  await tie.click()
  await tie.click()
  await expect(page.locator('.rank-row')).toHaveCount(3)
})

test('a long list does not open every placement with the same title', async ({ page }) => {
  await page.goto('/')
  const ids = await page.evaluate(async () => {
    const { movies } = await import('/src/screen.ts' as string)
    const ids = movies.slice(0, 40).map((w: { id: string }) => w.id)
    localStorage.setItem('slottd.v1.movies', JSON.stringify({ groups: ids.slice(0, 30).map((id: string) => [id]),
      unranked: ids.slice(30), decisions: [], picks: [], mode: 'list', custom: [] }))
    return ids
  })
  await page.reload()
  const openers = new Set<string>()
  for (let n = 0; n < 6; n++) {
    const added = await page.locator('.queue .title').innerText()
    await page.getByRole('button', { name: 'Rank next' }).click()
    const titles = await page.locator('.choice .title').allTextContents()
    openers.add(titles.find(title => title !== added)!)
    const limit = Number((await page.getByText(/Up to \d+ comparisons left/).innerText()).match(/\d+/)![0])
    let asked = 0
    while (await page.locator('.choice').count()) {
      await page.locator('.choice').first().click()
      asked++
    }
    expect(asked).toBeLessThanOrEqual(limit)
  }
  expect(ids).toHaveLength(40)
  expect(openers.size).toBeGreaterThanOrEqual(3)
})

test('skipping leaves an unfinished placement', async ({ page }) => {
  await startComparison(page)
  await page.locator('.choice').first().click()
  await page.getByRole('button', { name: /^Skip/i }).click()
  await expect(page.getByText('Skipped. Try this pair instead.')).toBeVisible()
  await page.getByRole('button', { name: 'Skip' }).click()
  await expect(page.getByText(/unranked|finish ranking/i).first()).toBeVisible()
  await expect(page.locator('.rank-row')).toHaveCount(2)
})

test('phone search preserves selections and allows deselection', async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 812 })
  await page.goto('/')
  await page.locator('.tile').first().click()
  const search = page.locator('input[type="search"]')
  await search.fill('zz-no-such-title-zz')
  await expect(page.locator('.tile')).toHaveCount(0)
  await search.clear()
  await expect(page.locator(selected)).toHaveCount(1)
  await page.locator(selected).click()
  await expect(page.locator(selected)).toHaveCount(0)
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(375)
})

test('resume after reload, add a fourth work, and place it again', async ({page}) => {
  await startComparison(page)
  const choices = page.locator('.choice')
  await choices.first().click()
  const pair = await choices.allTextContents()
  await page.getByRole('button',{name:'Finish later'}).click()
  await page.reload()
  await page.getByRole('button',{name:'Resume'}).click()
  await expect(choices).toHaveText(pair)
  await page.getByRole('button',{name:'Rank equally'}).click()
  const rows = page.locator('.rank-row')
  const titles = rows.locator('.title')
  const previous = await titles.allTextContents()
  await page.getByRole('button',{name:'Add movies'}).click()
  const added = await page.locator('.tile .title').first().innerText()
  await page.locator('.tile').first().click()
  await page.getByRole('button',{name:/Compare picks/}).click()
  for (let i=0;i<2 && await choices.count();i++) await choices.filter({hasText:added}).click()
  await expect(titles).toHaveText([added,...previous])
  await rows.first().click()
  await page.getByRole('button',{name:'Place again'}).click()
  for (let i=0;i<2 && await choices.count();i++) await choices.filter({hasNotText:added}).click()
  await expect(titles).toHaveText([...previous,added])
})

test('a manual album can be saved for later and reset independently', async ({page}) => {
  await page.goto('/#music')
  await page.getByRole('searchbox').fill('Morning Loops')
  await page.getByText('Add manually').click()
  await page.getByLabel('Artist',{exact:true}).fill('Example')
  await page.getByRole('button',{name:'Add album'}).click()
  await page.getByRole('button',{name:'Save unranked'}).click()
  await page.reload()
  await expect(page.locator('.later')).toContainText('Morning Loops')
  await page.getByRole('button',{name:'How it works'}).click()
  await page.getByRole('button',{name:'Reset this tab'}).click()
  await page.getByRole('button',{name:'Reset this tab'}).click()
  await expect(page.locator('.tile')).toHaveCount(24)
})

test('all fixture images load without horizontal overflow at 320px', async ({page}) => {
  await page.setViewportSize({width:320,height:680})
  for (const tab of ['movies','shows','music']) {
    await page.goto('/#' + tab)
    await expect(page.locator('nav [aria-current]')).toHaveAttribute('href','#'+tab)
    await expect(page.locator('.tile img')).toHaveCount(24)
    for (const image of (await page.locator('.tile img').all()).slice(0, 24)) {
      await image.scrollIntoViewIfNeeded()
      await expect.poll(() => image.evaluate(i => (i as HTMLImageElement).naturalWidth)).toBeGreaterThan(0)
    }
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(320)
  }
})

test('returning to a saved title keeps it unranked until a decision is made', async ({ page }) => {
  await page.goto('/#shows')
  await page.locator('.tile').first().click()
  await page.getByRole('button', { name: 'Save unranked' }).click()
  await page.locator('.later').click()
  await page.getByRole('button', { name: 'Pick more to compare' }).click()
  await expect(page.locator(selected)).toHaveCount(1)
  await page.getByRole('button', { name: 'My rankings' }).click()
  await expect(page.locator('.later')).toHaveCount(1)
  await page.getByRole('button', { name: 'Add shows' }).click()
  await page.locator('.tile[aria-pressed="false"]').first().click()
  await page.getByRole('button', { name: /Compare picks/ }).click()
  await page.locator('.choice').first().click()
  await expect(page.locator('.rank-row')).toHaveCount(2)
  await expect(page.locator('.later')).toHaveCount(0)
})
