import { expect, test, type Page } from './offline'
import type { Found } from '../src/types.ts'

const work = (n: number, title: string, year = 2001, genres = ['Drama']): Found => ({ id: 'tm-' + (900000000 + n), title, year, genres,
  creator: '', source: 'https://www.themoviedb.org/movie/' + (900000000 + n), image: `https://image.tmdb.org/t/p/w342/p${n}.jpg` })
type Answer = (params: URLSearchParams) => { results: Found[]; more?: boolean } | undefined
async function answer(page: Page, reply: Answer) {
  await page.route('**/api/search?*', route => {
    const json = reply(new URL(route.request().url()).searchParams)
    return json ? route.fulfill({ json: { more: false, ...json } }) : route.fulfill({ status: 503, json: { error: 'x' } })
  })
}
const titles = (page: Page) => page.locator('.tile .title')

test('a title found online can be ranked, survives a reload and opens its source', async ({ page }) => {
  await answer(page, p => ({ results: p.get('q') === 'quokka' ? [work(1, 'Quokka Summer')] : [] }))
  await page.goto('/')
  await page.locator('.tile').first().click()
  await page.getByRole('searchbox').fill('quokka')
  await page.locator('.tile', { hasText: 'Quokka Summer' }).click()
  await page.getByRole('searchbox').clear()
  await expect(page.locator('.slots button')).toHaveCount(2)
  await page.reload()
  await expect(page.locator('.slots button')).toHaveCount(2)
  await page.getByRole('button', { name: /^Compare/ }).click()
  await page.locator('.choice', { hasText: 'Quokka Summer' }).click()
  await expect(page.locator('.rank-row').first()).toContainText('Quokka Summer')
  await expect(page.locator('.rank-row img').first()).toHaveAttribute('src', /w342\/p1\.jpg$/)
  await page.reload()
  await page.locator('.rank-row').first().click()
  await expect(page.getByRole('link', { name: 'View on TMDB' })).toHaveAttribute('href', work(1, '').source)
})

test('online results follow built-in ones without repeating them', async ({ page }) => {
  await answer(page, p => p.get('q') === 'interstellar' ? { results: [
    { ...work(0, 'Interstellar', 2014), id: 'tm-157336' }, work(2, 'Interstellar Nights')] } : { results: [] })
  await page.goto('/')
  await page.getByRole('searchbox').fill('interstellar')
  await expect(titles(page).filter({ hasText: 'Interstellar Nights' })).toBeVisible()
  await expect(titles(page).filter({ hasText: /^Interstellar$/ })).toHaveCount(1)
  // Known under another name: the built-in entry appears, not a second copy.
  await answer(page, () => ({ results: [{ ...work(0, 'Harry Potter and the Philosopher’s Stone'), id: 'tm-671' }] }))
  await page.getByRole('searchbox').fill('sorcerer stone')
  await expect(titles(page)).toHaveText([/Harry Potter and the Philosopher's Stone/])
})

test('more pages load on demand, and old results never show under new words', async ({ page }) => {
  await answer(page, p => {
    const start = (Number(p.get('page')) - 1) * 24
    return p.get('q')?.startsWith('zebra') ? { more: start < 24, results: Array.from({ length: 24 }, (_, i) => work(100 + start + i, 'Zebra ' + (start + i))) } : { results: [] }
  })
  await page.goto('/')
  await page.getByRole('searchbox').fill('zebra')
  await expect(titles(page).first()).toHaveText('Zebra 0')
  await expect(page.locator('.total')).toContainText('+')
  for (let i = 0; i < 3; i++) await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight))
  await expect(titles(page)).toHaveCount(48)
  await expect(page.locator('.total')).toHaveText('48 movies')
  await page.getByRole('searchbox').fill('qqxx')
  await expect(titles(page)).toHaveCount(0)
  await expect(page.getByText('No matches with these filters.')).toBeVisible()
})

test('an outage keeps built-in results and offers a retry', async ({ page }) => {
  let down = true
  await answer(page, () => down ? undefined : { results: [work(3, 'Heatwave Found')] })
  await page.goto('/')
  await page.getByRole('searchbox').fill('heat')
  await expect(page.getByText('Online search didn’t respond.')).toBeVisible()
  await expect(titles(page).filter({ hasText: /^Heat$/ })).toBeVisible()
  down = false
  await page.getByRole('button', { name: 'Try again' }).click()
  await expect(titles(page).filter({ hasText: 'Heatwave Found' })).toBeVisible()
  await expect(page.getByText('didn’t respond')).toHaveCount(0)
})

test('an import finds posters online and leaves the rest as text', async ({ page }) => {
  await answer(page, p => ({ results: p.get('q') === 'Quiet Harbor' ? [work(4, 'Quiet Harbor', 1988), work(5, 'Quiet Harbor II', 1988)] :
    p.get('q') === 'Slow Release' ? p.get('year') ? [] : [work(8, 'Slow Release', 2024)] :
    p.get('q') === 'Two Alike' ? [work(6, 'Two Alike', 1990), work(7, 'Two Alike', 1990)] : [] }))
  await page.goto('/')
  await page.getByRole('button', { name: 'Import Letterboxd' }).click()
  await page.getByLabel('Letterboxd file').setInputFiles({ name: 'watched.csv', mimeType: 'text/csv',
    buffer: Buffer.from('Name,Year\nQuiet Harbor,1988\nTwo Alike,1990\nSlow Release,2022\nHeat,1995\n') })
  const row = (name: string) => page.locator('.review label', { hasText: name })
  await expect(row('Quiet Harbor')).toContainText('Matched')
  await expect(row('Two Alike')).toContainText('Text only')
  await expect(row('Slow Release')).toContainText('Close match')
  await page.getByRole('button', { name: 'Import 4' }).click()
  await expect(page.locator('.tile', { hasText: 'Quiet Harbor' }).locator('img')).toHaveAttribute('src', /p4\.jpg$/)
  await page.reload()
  await page.getByRole('button', { name: 'My rankings' }).click()
  await expect(page.locator('.later')).toHaveCount(4)
})
