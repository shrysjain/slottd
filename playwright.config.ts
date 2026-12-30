import { defineConfig } from '@playwright/test'
import { existsSync } from 'node:fs'

// Account tests use a production build that points at a made-up project. The
// tests answer its requests themselves, so nothing leaves this machine.
const out = 'node_modules/.slottd-accounts'

export default defineConfig({
  testDir: 'tests', testMatch: '**/*.spec.ts',
  use: { channel: existsSync('/Applications/Google Chrome.app') ? 'chrome' : undefined },
  projects: [
    { name: 'guest', testIgnore: '**/account.spec.ts', use: { baseURL: 'http://127.0.0.1:5173' } },
    { name: 'account', testMatch: '**/account.spec.ts', use: { baseURL: 'http://127.0.0.1:5174' } },
  ],
  webServer: [{
    reuseExistingServer: true,
    command: 'npm run dev -- --host 127.0.0.1 --port 5173 --strictPort',
    url: 'http://127.0.0.1:5173',
  }, {
    reuseExistingServer: false,
    command: `npx vite build --outDir ${out} && npx vite preview --outDir ${out} --host 127.0.0.1 --port 5174 --strictPort`,
    url: 'http://127.0.0.1:5174',
    env: { VITE_SUPABASE_URL: 'https://accounts.test', VITE_SUPABASE_PUBLISHABLE_KEY: 'sb_publishable_test' },
  }],
})
