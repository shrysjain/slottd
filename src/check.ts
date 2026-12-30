import { choose, type Shelf } from './library.ts'
import { start, without, type Decision } from './ranking.ts'

// Double-checking asks about two ranked titles that sit a few places apart and
// were never compared directly. Placing a title already compares it with both of
// its neighbors, so asking about neighbors would mostly repeat old questions.
export type Pair = { upper: string; lower: string; reversed: boolean }

const key = (a: string, b: string) => a < b ? a + '|' + b : b + '|' + a

// One wrong answer strands a title right beside the opponent it was wrong about,
// with every later answer pointing back the other way. So a title held in place
// by few answers on one side is the most likely to be misplaced. Ask about those.
export function nextPair(groups: string[][], decisions: Decision[], shown: Pair[]): Pair | undefined {
  const asked = new Set(shown.map(p => key(p.upper, p.lower)))
  const place = new Map(groups.flatMap((g, i) => g.map(id => [id, i] as const)))
  const heldBelow = new Map<string, number>(), heldAbove = new Map<string, number>()
  const add = (side: Map<string, number>, id: string) => side.set(id, (side.get(id) ?? 0) + 1)
  for (const { id, against } of decisions) for (const other of against) {
    asked.add(key(id, other))
    const a = place.get(id), b = place.get(other)
    if (a === undefined || b === undefined || a === b) continue
    add(heldBelow, a > b ? id : other)
    add(heldAbove, a > b ? other : id)
  }
  const recent = new Set(shown.slice(-4).flatMap(p => [p.upper, p.lower]))
  // Close calls prove little, and distant pairs are obvious.
  const near = Math.max(2, Math.ceil(groups.length / 12)), far = Math.max(4, Math.ceil(groups.length / 5))
  const options: { upper: string; lower: string; cost: number }[] = []
  for (let i = 0; i < groups.length; i++) {
    for (let j = i + near; j < groups.length && j - i <= far; j++) {
      const [upper, lower] = [groups[i], groups[j]].map(g => g[Math.floor(Math.random() * g.length)])
      if (asked.has(key(upper, lower))) continue
      const cost = Math.min(heldBelow.get(lower) ?? 0, heldAbove.get(upper) ?? 0) +
        (recent.has(upper) || recent.has(lower) ? 1000 : 0) + Math.random()
      options.push({ upper, lower, cost })
    }
  }
  if (!options.length) return undefined
  const { upper, lower } = options.reduce((best, x) => x.cost < best.cost ? x : best)
  return { upper, lower, reversed: Math.random() < 0.5 }
}

// Both titles are still ranked, in the order the question assumes.
export function stands(groups: string[][], pair?: Pair) {
  if (!pair) return false
  const upper = groups.findIndex(g => g.includes(pair.upper))
  return upper >= 0 && groups.findIndex(g => g.includes(pair.lower)) > upper
}

const answerOf = (pair: Pair): Decision => ({ id: pair.upper, against: [pair.lower], vote: 'above' })

// The list was right. Remember the answer so the pair is not asked again.
export const confirm = (s: Shelf, pair: Pair): Shelf => ({ ...s, decisions: [...s.decisions, answerOf(pair)] })

export function unconfirm(s: Shelf, pair: Pair): Shelf {
  const answer = JSON.stringify(answerOf(pair))
  const i = s.decisions.findLastIndex(d => JSON.stringify(d) === answer)
  return i < 0 ? s : { ...s, decisions: s.decisions.toSpliced(i, 1) }
}

// The list was wrong. Place one of the two again, with this answer already
// given, so only positions on the right side of the other title remain.
export function repair(s: Shelf, pair: Pair, id: string): Shelf {
  const other = id === pair.lower ? pair.upper : pair.lower
  const groups = without(s.groups, id)
  const opponent = groups.findIndex(g => g.includes(other))
  if (opponent < 0) return s
  const first = { ...start(groups, [id]), opponent }
  return choose({ ...s, mode: 'compare', session: { ids: [id], steps: [first], origin: 'list' } },
    id === pair.lower ? 'above' : 'below')
}
