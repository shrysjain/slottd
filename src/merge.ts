import { cleanShelf } from './backup.ts'
import { resolved, type Shelf } from './library.ts'

// The part of a shelf that belongs to the person. Picks, the current screen and
// comparisons in progress belong to one device.
export type Lists = Required<Pick<Shelf, 'groups' | 'unranked' | 'decisions' | 'custom' | 'imports'>>
export const blank: Lists = { groups: [], unranked: [], decisions: [], custom: [], imports: [] }

// Rebuilding both sides the same way makes them comparable as text, and rejects
// damaged data before it can spread to another device.
export function lists(value: unknown): Lists {
  if (!value || typeof value !== 'object') throw new Error('Unexpected account data')
  const { groups, unranked, decisions, custom, imports = [] } = cleanShelf({ ...value, picks: [] })
  return { groups, unranked, decisions, custom, imports }
}
export const listsOf = (shelf: Shelf) => lists(resolved(shelf))
export const same = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b)
const ids = (l: Lists) => new Set([...l.groups.flat(), ...l.unranked])

function union<T extends { id: string }>(a: T[], b: T[]) {
  const known = new Set(a.map(x => x.id))
  return [...a, ...b.filter(x => !known.has(x.id))]
}

// Keep one side's ranking exactly. Titles the other side added since the last
// sync wait in Unranked. Titles either side removed stay removed, unless the
// kept ranking still places them.
export function keepOrder(base: Lists, order: Lists, other: Lists): Lists {
  const before = ids(base), here = ids(order), there = ids(other)
  return {
    groups: order.groups,
    decisions: order.decisions,
    unranked: [
      ...order.unranked.filter(id => !before.has(id) || there.has(id)),
      ...[...there].filter(id => !here.has(id) && !before.has(id)),
    ],
    custom: union(order.custom, other.custom),
    imports: union(order.imports, other.imports),
  }
}

// Undefined means both sides changed the order, which only the person can settle.
export function merge(base: Lists, mine: Lists, theirs: Lists): Lists | undefined {
  if (same(mine, theirs) || same(theirs, base)) return mine
  if (same(mine, base)) return theirs
  const moved = !same(mine.groups, base.groups)
  if (moved && !same(theirs.groups, base.groups) && !same(mine.groups, theirs.groups)) return undefined
  return moved ? keepOrder(base, mine, theirs) : keepOrder(base, theirs, mine)
}

// Put merged lists on this device without disturbing what the person is doing.
export function place(shelf: Shelf, next: Lists): Shelf {
  const ranked = new Set(next.groups.flat())
  return {
    ...resolved(shelf), ...next, session: undefined,
    mode: shelf.mode === 'compare' ? 'list' : shelf.mode,
    picks: resolved(shelf).picks.filter(id => !ranked.has(id)),
  }
}
