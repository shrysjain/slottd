import { expect, test, type BrowserContext, type Page } from '@playwright/test'

type Saved = { revision: number; data: any }
// The parts of Supabase the app calls. The real access rules are covered by
// `npm run test:db`.
export class FakeSupabase {
  rows = new Map<string, Saved>()
  users = new Map<string, string>()
  offline = false
  lastEmail = ''

  async attach(context: BrowserContext) {
    const b64 = (x: unknown) => Buffer.from(JSON.stringify(x)).toString('base64url')
    const owner = (auth?: string) => auth?.split('.')[1] ? JSON.parse(Buffer.from(auth.split('.')[1], 'base64url').toString()).sub : ''
    await context.route(/metahub\.space|coverartarchive\.org/, route => route.abort())
    await context.route('https://accounts.test/**', async route => {
      const request = route.request(), url = new URL(request.url())
      const headers = { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*', 'access-control-allow-methods': '*' }
      const send = (json: unknown, status = 200) => route.fulfill({ status, headers, json })
      if (this.offline) return route.abort('internetdisconnected')
      if (request.method() === 'OPTIONS') return route.fulfill({ status: 204, headers })
      const me = owner(request.headers().authorization)
      const body = request.postDataJSON?.() ?? {}
      if (url.pathname === '/auth/v1/otp') {
        expect(body.code_challenge).toBeTruthy()
        this.lastEmail = body.email
        return send({})
      }
      if (url.pathname === '/auth/v1/token' || url.pathname === '/auth/v1/verify') {
        if (!(body.auth_code ?? body.token_hash)?.startsWith('good')) return send({ code: 'flow_state_not_found', message: 'invalid' }, 404)
        const email = this.lastEmail
        if (!this.users.has(email)) this.users.set(email, '00000000-0000-4000-8000-00000000000' + (this.users.size + 1))
        const id = this.users.get(email)!, exp = Math.floor(Date.now() / 1000) + 3600
        return send({
          access_token: `${b64({ alg: 'HS256', typ: 'JWT' })}.${b64({ sub: id, exp, role: 'authenticated' })}.c2ln`,
          token_type: 'bearer', expires_in: 3600, expires_at: exp, refresh_token: 'r',
          user: { id, email, aud: 'authenticated', app_metadata: {}, user_metadata: {}, created_at: new Date().toISOString() },
        })
      }
      if (url.pathname === '/auth/v1/logout') return route.fulfill({ status: 204, headers })
      if (url.pathname === '/rest/v1/shelves') return send([...this.rows].filter(([key]) => key.startsWith(me + '/'))
        .map(([key, row]) => ({ medium: key.split('/')[1], ...row })))
      if (url.pathname === '/rest/v1/rpc/save_shelf') {
        const key = me + '/' + body.p_medium, now = this.rows.get(key)
        if ((now?.revision ?? 0) !== body.p_revision) return send([{ saved: false, ...now }])
        this.rows.set(key, { revision: body.p_revision + 1, data: body.p_data })
        return send([{ saved: true, revision: body.p_revision + 1, data: null }])
      }
      if (url.pathname === '/rest/v1/rpc/delete_account') {
        for (const key of this.rows.keys()) if (key.startsWith(me + '/')) this.rows.delete(key)
        return route.fulfill({ status: 204, headers })
      }
      return send({ message: 'unexpected ' + url.pathname }, 500)
    })
  }
  groups(email: string, medium = 'movies') { return this.rows.get(this.users.get(email) + '/' + medium)?.data.groups }
}

const me = 'me@example.com'
export async function signIn(page: Page, email = me) {
  await page.getByRole('button', { name: /^Account/ }).click()
  await expect(page.getByRole('heading', { name: 'Sync your lists' })).toBeFocused()
  await page.getByLabel('Email').fill(email)
  await page.getByRole('button', { name: 'Email me a link' }).click()
  await expect(page.getByText('We sent a sign-in link')).toContainText(email)
  await page.goto('/?code=good-' + Date.now())
  await expect(page.locator('.account.active')).toBeVisible()
  expect(page.url()).not.toContain('code')
}
export async function rank(page: Page, wins: 'first' | 'last' = 'first') {
  for (let i = 0; i < 2; i++) await page.locator('.tile[aria-pressed="false"]').first().click()
  const names = await page.locator('.tile[aria-pressed="true"] .title').allTextContents()
  await page.getByRole('button', { name: /^Compare/ }).click()
  await page.locator('.choice').filter({ hasText: wins === 'first' ? names[0] : names[1] }).click()
  await expect(page.locator('.rank-row')).toHaveCount(2)
  return page.locator('.rank-row .title').allTextContents()
}
const titles = (page: Page) => page.locator('.rank-row .title')
const lists = (page: Page) => page.getByRole('button', { name: 'My rankings' }).click()
const syncNow = async (page: Page) => {
  await page.getByRole('button', { name: /^Account/ }).click()
  await page.getByRole('button', { name: 'Sync now' }).click()
  await expect(page.getByText(/^Synced to your account at/)).toBeVisible()
  await page.keyboard.press('Escape')
}

test('a guest list follows its owner to a second browser, then both stay current', async ({ browser }) => {
  const server = new FakeSupabase()
  const one = await browser.newContext(), two = await browser.newContext()
  await server.attach(one); await server.attach(two)
  const phone = await one.newPage(), laptop = await two.newPage()
  await phone.goto('/')
  const order = await rank(phone)
  await signIn(phone)
  await expect(phone.getByText('Synced to your account')).toBeVisible()
  await laptop.goto('/')
  await signIn(laptop)
  await lists(laptop)
  await expect(titles(laptop)).toHaveText(order)

  // An edit saves by itself and arrives next time the other browser checks.
  await laptop.locator('.rank-row').first().click()
  await laptop.getByRole('button', { name: 'Remove from list' }).click()
  await expect.poll(() => server.groups(me)?.length).toBe(1)
  await syncNow(phone)
  await expect(titles(phone)).toHaveText([order[1]])
  await one.close(); await two.close()
})

test('two different orders ask first, and the other titles stay unranked', async ({ browser }) => {
  const server = new FakeSupabase()
  const one = await browser.newContext(), two = await browser.newContext()
  await server.attach(one); await server.attach(two)
  const phone = await one.newPage(), laptop = await two.newPage()
  await phone.goto('/'); await laptop.goto('/')
  await rank(phone, 'first')
  const kept = await rank(laptop, 'last')
  await signIn(phone)
  await expect.poll(() => server.groups(me)?.length).toBe(2)
  const before = structuredClone(server.groups(me))
  await signIn(laptop)
  await expect(laptop.locator('.clash')).toContainText('different movie order')
  expect(server.groups(me)).toEqual(before)
  await laptop.getByRole('button', { name: 'Choose one' }).click()
  await expect(laptop.locator('.side li')).toHaveCount(4)
  await laptop.getByRole('button', { name: /This device/ }).click()
  await expect(laptop.locator('.clash')).toHaveCount(0)
  await lists(laptop)
  await expect(titles(laptop)).toHaveText(kept)
  await expect.poll(() => server.groups(me)).not.toEqual(before)
  await one.close(); await two.close()
})

test('offline changes wait, then sign-out clears the browser and warns when needed', async ({ context, page }) => {
  const server = new FakeSupabase()
  await server.attach(context)
  await page.goto('/')
  await signIn(page)
  server.offline = true
  const order = await rank(page)
  await expect(page.getByText('Couldn’t sync')).toBeVisible({ timeout: 15_000 })
  await page.getByRole('button', { name: /^Account/ }).click()
  await page.getByRole('button', { name: 'Sign out' }).click()
  await expect(page.getByText(/Signing out (now )?deletes them/)).toBeVisible()
  await page.getByRole('button', { name: 'Cancel' }).click()
  server.offline = false
  await page.getByRole('button', { name: 'Sync now' }).click()
  await expect.poll(() => server.groups(me)?.length).toBe(2)
  await page.getByRole('button', { name: 'Sign out' }).click()
  await expect(page.getByText('Your lists stay in your account')).toBeVisible()
  await page.getByRole('button', { name: 'Sign out', exact: true }).click()
  await expect(page.getByLabel('Email')).toBeVisible()
  await page.keyboard.press('Escape')
  await lists(page)
  await expect(titles(page)).toHaveCount(0)
  expect(await page.evaluate(() => Object.keys(localStorage).filter(k => /slottd\.sync|auth-token$/.test(k)))).toEqual([])

  // Someone else using this browser starts clean, and the account is unharmed.
  await signIn(page, 'other@example.com')
  await lists(page)
  await expect(titles(page)).toHaveCount(0)
  expect(server.groups(me)).toHaveLength(2)
  expect(order).toHaveLength(2)
})

test('a used link explains itself, and deleting the account keeps the local list', async ({ context, page }) => {
  const server = new FakeSupabase()
  await server.attach(context)
  await page.goto('/?code=expired')
  await page.getByRole('button', { name: 'Account, needs attention' }).click()
  await expect(page.getByRole('alert')).toContainText('expired')
  await page.keyboard.press('Escape')
  await signIn(page)
  const order = await rank(page)
  await expect.poll(() => server.rows.size).toBe(1)
  await page.getByRole('button', { name: /^Account/ }).click()
  await page.getByRole('button', { name: 'Delete account' }).click()
  await page.getByRole('button', { name: 'Delete account' }).click()
  await expect(page.getByLabel('Email')).toBeVisible()
  expect(server.rows.size).toBe(0)
  await page.keyboard.press('Escape')
  await expect(titles(page)).toHaveText(order)
})

test('unsent changes survive an expired session and another person signing in', async ({ context, page }) => {
  const server = new FakeSupabase()
  await server.attach(context)
  await page.goto('/')
  await signIn(page)
  server.offline = true
  const order = await rank(page)
  // The session is gone, but nobody chose to sign out.
  await page.evaluate(() => Object.keys(localStorage).filter(k => /auth-token$/.test(k)).forEach(k => localStorage.removeItem(k)))
  server.offline = false
  await page.goto('/')
  await expect(titles(page)).toHaveText(order)
  await signIn(page, 'other@example.com')
  await expect(titles(page)).toHaveCount(0)
  await syncNow(page)
  expect(server.groups('other@example.com')).toBeUndefined()
  await page.getByRole('button', { name: /^Account/ }).click()
  await page.getByRole('button', { name: 'Sign out' }).click()
  await page.getByRole('button', { name: 'Sign out', exact: true }).click()
  await page.getByLabel('Email').waitFor()
  await page.keyboard.press('Escape')
  await signIn(page)
  await lists(page)
  await expect(titles(page)).toHaveText(order)
  await expect.poll(() => server.groups(me)?.length).toBe(2)
})

test('an emailed token works in any browser, only after a confirmation', async ({ context, page }) => {
  const server = new FakeSupabase()
  await server.attach(context)
  server.lastEmail = me
  await page.goto('/?token_hash=used&type=email')
  await page.getByRole('button', { name: 'Finish signing in' }).click()
  await expect(page.getByRole('alert')).toContainText('expired')
  await page.goto('/?token_hash=good&type=email')
  expect(page.url()).not.toContain('token_hash')
  await expect(page.getByRole('button', { name: 'Finish signing in' })).toBeVisible()
  expect(server.users.size).toBe(0)
  await page.getByRole('button', { name: 'Finish signing in' }).click()
  await expect(page.getByRole('heading', { name: 'Your account' })).toBeVisible()
  await expect(page.getByText(me)).toBeVisible()
})
