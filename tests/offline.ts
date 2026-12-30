import { test as base, type BrowserContext } from '@playwright/test'
import type { SearchPage } from '../src/types.ts'

export { expect, type Page } from '@playwright/test'

// Browser tests never contact image hosts or live search. Individual tests can
// replace the empty search answer.
const pixel = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==', 'base64')
export async function goOffline(context: BrowserContext) {
  await context.route(/image\.tmdb\.org|coverartarchive\.org/, route => route.fulfill({ contentType: 'image/png', body: pixel }))
  await context.route('**/api/search?*', route => route.fulfill({ json: { results: [], more: false } satisfies SearchPage }))
}
export const test = base.extend({
  context: async ({ context }, use) => {
    await goOffline(context)
    await use(context)
  },
})
