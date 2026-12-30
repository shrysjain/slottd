import { empty, resolved, type Shelf } from './library.ts'
import type { Decision } from './ranking.ts'
import type { Work } from './types.ts'
import { isLive, sourceOf, trustedImage } from './identity.ts'

export const tabs = ['movies', 'shows', 'music'] as const
export type Tab = typeof tabs[number]
export type Shelves = Record<Tab, Shelf>
export const shelfKey = (tab: Tab) => 'slottd.v1.' + tab
export const BACKUP_LIMIT = 8 * 1024 * 1024

// A half-finished comparison is not a preference, so it is left out. Its titles
// stay in the picks or list they came from.
export function packBackup(shelves: Shelves, date = new Date()) {
  const lists = Object.fromEntries(tabs.map(tab => {
    const { session: _, ...shelf } = resolved(shelves[tab])
    return [tab, { ...shelf, mode: 'list' }]
  }))
  return JSON.stringify({ app: 'slottd', version: 1, date: date.toISOString(), lists })
}

const bad = () => new Error('This isn’t a complete Slottd backup. Nothing was changed.')
const isObject = (x: unknown): x is Record<string, unknown> => !!x && typeof x === 'object' && !Array.isArray(x)

function array<T>(value: unknown, read: (item: unknown) => T): T[] {
  if (!Array.isArray(value)) throw bad()
  return value.map(read)
}
function text(value: unknown) {
  if (typeof value !== 'string' || value.length > 512) throw bad()
  return value
}
function id(value: unknown) {
  if (!text(value)) throw bad()
  return value as string
}

// Rebuild each record field by field. Files come from outside the app, so
// nothing unknown is kept. Image and link addresses are rebuilt or checked.
export function cleanShelf(value: unknown): Shelf {
  if (!isObject(value)) throw bad()
  const custom = array(value.custom, (w): Work => {
    if (!isObject(w) || !Number.isInteger(w.year)) throw bad()
    const key = id(w.id)
    return {
      id: key, title: id(w.title), creator: text(w.creator), year: w.year as number,
      image: trustedImage(key, w.image), source: sourceOf(key),
      ...(isLive(key) && Array.isArray(w.genres) && { genres: array(w.genres, text).slice(0, 12) }),
    }
  })
  const groups = array(value.groups, g => array(g, id)).filter(g => g.length)
  const unranked = array(value.unranked, id)
  const placed = [...groups.flat(), ...unranked]
  if (new Set(placed).size !== placed.length) throw bad()
  const decisions = array(value.decisions, (d): Decision => {
    if (!isObject(d) || !['above', 'below', 'tie'].includes(d.vote as string)) throw bad()
    return { id: id(d.id), against: array(d.against, id), vote: d.vote as Decision['vote'] }
  })
  const imports = value.imports === undefined ? undefined : array(value.imports, item => {
    if (!isObject(item)) throw bad()
    return { id: id(item.id), uri: text(item.uri) }
  })
  const picks = [...new Set(array(value.picks, id))].slice(0, 3)
  return { ...empty, groups, unranked, decisions, custom, picks, mode: 'list', ...(imports && { imports }) }
}

export function readBackup(json: string): { shelves: Shelves; date: string } {
  let data: unknown
  try { data = JSON.parse(json) } catch { throw bad() }
  if (!isObject(data) || data.app !== 'slottd' || !isObject(data.lists)) throw bad()
  if (data.version !== 1) throw new Error('This backup comes from a newer version of Slottd.')
  const { lists } = data
  const shelves = Object.fromEntries(tabs.map(tab => [tab, cleanShelf(lists[tab])])) as Shelves
  const date = new Date(String(data.date))
  return { shelves, date: Number.isNaN(date.getTime()) ? '' : date.toLocaleDateString() }
}
