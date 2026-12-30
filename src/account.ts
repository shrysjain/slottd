import { useSyncExternalStore } from 'react'
import type { SupabaseClient } from '@supabase/supabase-js'
import { tabs, type Tab } from './backup'
import { dropShelf, onShelfChange, storedShelf, writeShelf } from './store'
import { parseRow, syncAll, type Choice, type Conflict, type Local, type Remote, type Row, type Rows } from './sync'
import { blank, lists, listsOf, same } from './merge'

const url = import.meta.env.VITE_SUPABASE_URL as string | undefined
const key = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY as string | undefined
export const accountsEnabled = !!(url && key)

export interface Account {
  status: 'loading' | 'out' | 'in'
  email: string
  sync: 'idle' | 'syncing' | 'offline' | 'failed'
  synced?: Date
  conflicts: Partial<Record<Tab, Conflict>>
  notice: string
  // An emailed one-time token, waiting for the person to confirm.
  link?: string
}
let state: Account = { status: accountsEnabled ? 'loading' : 'out', email: '', sync: 'idle', conflicts: {}, notice: '' }
const views = new Set<() => void>()
function set(next: Partial<Account>) {
  state = { ...state, ...next }
  views.forEach(update => update())
}
export function useAccount() {
  return useSyncExternalStore(update => {
    views.add(update)
    return () => { views.delete(update) }
  }, () => state)
}

// Which account this browser's lists belong to, and what was last agreed.
type Meta = { owner: string; bases: Partial<Record<Tab, Row>> }
const META = 'slottd.sync.v1'
const asideKey = (owner: string) => 'slottd.aside.' + owner
function readMeta(): Meta | undefined {
  try {
    const meta = JSON.parse(localStorage.getItem(META) ?? 'null')
    return meta?.owner ? meta : undefined
  } catch { return undefined }
}

// A session can expire with changes still unsent. If someone else then signs in
// here, put the first person's lists aside instead of mixing the two.
function claim(owner: string) {
  const meta = readMeta()
  if (meta?.owner === owner) return
  if (meta) {
    localStorage.setItem(asideKey(meta.owner), JSON.stringify({
      meta, shelves: Object.fromEntries(tabs.map(tab => [tab, storedShelf(tab)])),
    }))
    clearLists()
  }
  const aside = localStorage.getItem(asideKey(owner))
  if (aside && !tabs.some(storedShelf)) {
    const { meta: old, shelves } = JSON.parse(aside)
    localStorage.setItem(META, JSON.stringify(old))
    for (const tab of tabs) if (shelves[tab]) writeShelf(tab, shelves[tab], 'sync')
    localStorage.removeItem(asideKey(owner))
  } else localStorage.setItem(META, JSON.stringify({ owner, bases: {} }))
}

function clearLists() {
  localStorage.removeItem(META)
  tabs.forEach(dropShelf)
}

function baseOf(tab: Tab): Row | undefined {
  const row = readMeta()?.bases[tab]
  return row && { revision: row.revision, data: lists(row.data) }
}

// A slow request can outlast a sign-out, here or in another window. Everything
// it touches is checked against the account that started it.
function localFor(owner: string): Local {
  function check() {
    const meta = readMeta()
    if (user !== owner || meta?.owner !== owner) throw new Error('Signed out')
    return meta
  }
  return {
    read(tab) { check(); return storedShelf(tab) },
    write(tab, shelf) { check(); writeShelf(tab, shelf, 'sync') },
    base: baseOf,
    agree(tab, row) {
      const meta = check()
      localStorage.setItem(META, JSON.stringify({ ...meta, bases: { ...meta.bases, [tab]: row } }))
    },
  }
}

let client: SupabaseClient | undefined
let user: string | undefined

function remoteFor(db: SupabaseClient): Remote {
  return {
    async load() {
      const { data, error } = await db.from('shelves').select('medium,revision,data')
      if (error) throw error
      const rows: Rows = {}
      for (const row of data) if (tabs.includes(row.medium)) rows[row.medium as Tab] = parseRow(row.revision, row.data)
      return rows
    },
    async save(tab, revision, lists) {
      const { data, error } = await db.rpc('save_shelf', { p_medium: tab, p_revision: revision, p_data: lists })
      if (error) throw error
      const reply = data?.[0]
      if (!reply) throw new Error('This list is no longer in the account')
      return { saved: reply.saved, row: parseRow(reply.revision, reply.saved ? lists : reply.data) }
    },
  }
}

let running: Promise<void> | undefined
let again = false
let timer: ReturnType<typeof setTimeout> | undefined

export function syncNow(choices?: Partial<Record<Tab, Choice>>): Promise<void> {
  if (!client || !user || readMeta()?.owner !== user) return Promise.resolve()
  if (running) {
    if (choices) return running.then(() => syncNow(choices))
    again = true
    return running
  }
  clearTimeout(timer)
  if (!navigator.onLine) {
    set({ sync: 'offline' })
    return Promise.resolve()
  }
  const owner = user, db = client
  set({ sync: 'syncing' })
  running = (async () => {
    try {
      const { conflicts, waiting } = await syncAll(localFor(owner), remoteFor(db), choices)
      if (user === owner) set({ sync: 'idle', conflicts, synced: waiting.length ? state.synced : new Date() })
    } catch (error) {
      console.error('Sync failed', (error as { code?: string }).code ?? (error as Error).name)
      if (user !== owner) return
      set({ sync: navigator.onLine ? 'failed' : 'offline' })
      timer = setTimeout(() => void syncNow(), 60_000)
    }
  })().finally(() => {
    running = undefined
    if (again) { again = false; void syncNow() }
  })
  return running
}

// Tabs with changes that have not reached the account.
export function unsaved(): Tab[] {
  return tabs.filter(tab => {
    const shelf = storedShelf(tab)
    if (!shelf) return false
    try {
      return !!shelf.session?.steps.at(-1)?.pending.length ||
        !same(listsOf(shelf), baseOf(tab)?.data ?? blank)
    } catch { return true }
  })
}

export async function sendLink(email: string) {
  const { error } = await client!.auth.signInWithOtp({
    email, options: { emailRedirectTo: location.origin + location.pathname },
  })
  if (!error) return
  throw new Error(error.status === 429 ? 'Too many sign-in emails. Wait a few minutes and try again.' :
    navigator.onLine ? 'Couldn’t send the email. Check the address and try again.' : 'You’re offline. Reconnect and try again.')
}

export async function finishSignIn(token: string) {
  const { error } = await client!.auth.verifyOtp({ token_hash: token, type: 'email' })
  if (error && !error.status) throw new Error('Couldn’t reach the account service. Try again.')
  set({ link: undefined, ...(error && { notice: expired }) })
}

export async function signOut() {
  user = undefined
  clearTimeout(timer)
  clearLists()
  await client!.auth.signOut({ scope: 'local' })
  set({ status: 'out', email: '', conflicts: {}, sync: 'idle', synced: undefined })
}

export async function deleteAccount() {
  const { error } = await client!.rpc('delete_account')
  if (error) throw new Error('Couldn’t delete the account. Nothing was removed.')
  user = undefined
  clearTimeout(timer)
  await client!.auth.signOut({ scope: 'local' })
  // The lists stay here as a guest's. Only the link to the account goes.
  localStorage.removeItem(META)
  set({ status: 'out', email: '', conflicts: {}, sync: 'idle', synced: undefined })
}

const expired = 'That sign-in link has expired or was opened in a different browser. Request a new one here.'

async function connect() {
  const returning = /[?&](code|error)=/.test(location.search)
  const { createClient } = await import('@supabase/supabase-js')
  // PKCE keeps tokens out of the address, whose hash already names the tab.
  client = createClient(url!, key!, { auth: { flowType: 'pkce' } })
  client.auth.onAuthStateChange((_event, session) => {
    // Supabase holds a lock during this callback, so do the work after it.
    setTimeout(() => {
      const next = session?.user
      if (!next) {
        user = undefined
        set({ status: 'out', email: '', conflicts: {}, sync: 'idle' })
      } else if (next.id !== user) {
        user = next.id
        claim(user)
        set({ status: 'in', email: next.email ?? '', notice: '' })
        void syncNow()
      }
    })
  })
  await client.auth.initialize()
  if (returning) {
    const { data } = await client.auth.getSession()
    if (!data.session) set({ notice: expired })
    history.replaceState(null, '', location.pathname + location.hash)
  }
}

if (accountsEnabled) {
  const token = new URLSearchParams(location.search).get('token_hash')
  if (token) {
    state = { ...state, link: token }
    history.replaceState(null, '', location.pathname + location.hash)
  }
  connect().catch(() => set({ status: 'out', notice: 'Accounts are unavailable right now. Your lists still work here.' }))
  onShelfChange((_tab, origin) => {
    if (origin !== 'app' || !user) return
    clearTimeout(timer)
    timer = setTimeout(() => void syncNow(), 1500)
  })
  addEventListener('online', () => void syncNow())
  document.addEventListener('visibilitychange', () => void syncNow())
}
