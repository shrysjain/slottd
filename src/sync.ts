import { tabs, type Tab } from './backup.ts'
import { empty, type Shelf } from './library.ts'
import { blank, keepOrder, lists, listsOf, merge, place, same, type Lists } from './merge.ts'

export type Row = { revision: number; data: Lists }
export type Rows = Partial<Record<Tab, Row>>
export interface Remote {
  load(): Promise<Rows>
  // Saves only when the revision is current. Otherwise returns what is there now.
  save(tab: Tab, revision: number, data: Lists): Promise<{ saved: boolean; row: Row }>
}
export interface Local {
  read(tab: Tab): Shelf | undefined
  write(tab: Tab, shelf: Shelf): void
  // What this device and the account last agreed on.
  base(tab: Tab): Row | undefined
  agree(tab: Tab, row: Row): void
}
export type Conflict = { mine: Lists; theirs: Lists }
export type Choice = 'mine' | 'theirs'
export type Outcome = { conflicts: Partial<Record<Tab, Conflict>>; waiting: Tab[] }

const none: Row = { revision: 0, data: blank }
const unfinished = (shelf?: Shelf) => !!shelf?.session?.steps.at(-1)?.pending.length

export async function syncAll(local: Local, remote: Remote, choices: Partial<Record<Tab, Choice>> = {}): Promise<Outcome> {
  const result: Outcome = { conflicts: {}, waiting: [] }
  let rows = await remote.load()
  for (const tab of tabs) {
    let row = rows[tab] ?? none
    let choice = choices[tab]
    for (let attempt = 0; ; attempt++) {
      if (attempt === 6) throw new Error('Sync did not settle')
      const shelf = local.read(tab)
      // A comparison refers to the order it started from. Let it finish first.
      if (unfinished(shelf)) { result.waiting.push(tab); break }
      const base = local.base(tab) ?? none
      if (row.revision < base.revision) {
        // Another window synced while this one was loading.
        rows = await remote.load()
        row = rows[tab] ?? none
        continue
      }
      // Missing storage means the browser lost it. Never read that as a deletion.
      const mine = shelf ? listsOf(shelf) : base.data
      const next = merge(base.data, mine, row.data) ??
        (choice === 'mine' ? keepOrder(base.data, mine, row.data) :
          choice === 'theirs' ? keepOrder(base.data, row.data, mine) : undefined)
      if (!next) {
        result.conflicts[tab] = { mine, theirs: row.data }
        break
      }
      choice = undefined
      if (!same(next, mine) || (!shelf && !same(next, blank))) local.write(tab, place(shelf ?? empty, next))
      if (row.revision !== base.revision || !same(row.data, base.data)) local.agree(tab, row)
      if (same(next, row.data)) break
      const reply = await remote.save(tab, row.revision, next)
      row = reply.row
      if (reply.saved) local.agree(tab, row)
      // Loop once more to catch edits made during the request, or to merge what
      // another device saved first.
    }
  }
  return result
}

export const parseRow = (revision: unknown, data: unknown): Row => {
  if (!Number.isInteger(revision)) throw new Error('Unexpected account data')
  return { revision: revision as number, data: lists(data) }
}
