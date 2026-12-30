import { shelfKey, tabs, type Tab } from './backup.ts'
import { empty, type Shelf } from './library.ts'

// Every shelf read and write goes through here, so other windows and account
// sync can tell the screen when its list changed.
export type Origin = 'app' | 'sync' | 'window'
type Listener = (tab: Tab, origin: Origin) => void
const listeners = new Set<Listener>()

export function storedShelf(tab: Tab): Shelf | undefined {
  try { return JSON.parse(localStorage.getItem(shelfKey(tab)) ?? 'null') ?? undefined }
  catch { return undefined }
}
export const readShelf = (tab: Tab) => storedShelf(tab) ?? empty

export function writeShelf(tab: Tab, shelf: Shelf, origin: Origin = 'app') {
  localStorage.setItem(shelfKey(tab), JSON.stringify(shelf))
  listeners.forEach(tell => tell(tab, origin))
}

// Forget a list without storing an empty one, which would sync as a reset.
export function dropShelf(tab: Tab) {
  localStorage.removeItem(shelfKey(tab))
  listeners.forEach(tell => tell(tab, 'sync'))
}

export function onShelfChange(listener: Listener) {
  listeners.add(listener)
  return () => { listeners.delete(listener) }
}

if (typeof window !== 'undefined') window.addEventListener('storage', event => {
  for (const tab of tabs) if (event.key === shelfKey(tab) || event.key === null) {
    listeners.forEach(tell => tell(tab, 'window'))
  }
})
