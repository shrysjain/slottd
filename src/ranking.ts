// Tied works share a group. Bounds refer to gaps, so n groups have n+1 positions.
export type Vote = 'above' | 'below' | 'tie' | 'skip'
export type Decision = { id: string; against: string[]; vote: Exclude<Vote, 'skip'> }
export type Round = {
  groups: string[][]
  pending: string[]
  deferred: string[]
  decisions: Decision[]
  low: number
  high: number
  omitted: number[]
  reversed: boolean
  opponent?: number
  placed?: string
}

export function start(groups: string[][], ids: string[], history: Decision[] = []): Round {
  const pending = [...ids]
  for (let i = pending.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1))
    ;[pending[i], pending[j]] = [pending[j], pending[i]]
  }
  const initial = groups.length || !pending.length ? groups : [[pending.shift()!]]
  return meet({
    groups: initial, pending, deferred: [], decisions: [], low: 0,
    high: initial.length, omitted: [], reversed: Math.random() < 0.5,
  }, history)
}

const questions = (gaps: number) => Math.ceil(Math.log2(gaps))

// The index of the group to compare against, or -1 when all were skipped.
// Rounds saved by older versions have no opponent, so they use the middle.
export function pivot({ low, high, omitted, opponent }: Round) {
  if (opponent !== undefined) return opponent
  const middle = Math.floor((low + high - 1) / 2)
  for (let d = 0; d < high - low; d++) {
    for (const i of [middle - d, middle + d]) {
      if (i >= low && i < high && !omitted.includes(i)) return i
    }
  }
  return -1
}

// Always asking about the exact middle would open every placement with the same
// few titles. Any opponent in the middle third narrows the list almost as well,
// so choose one there that has not come up lately. Only a title's first question
// may cost an extra comparison. Later ones never do.
function meet(round: Round, history: Decision[]): Round {
  const { low, high, omitted, groups } = round
  const gaps = high - low + 1
  const first = low === 0 && high === groups.length
  const most = first ? gaps : 2 ** (questions(gaps) - 1)
  const options: number[] = []
  for (let i = low; i < high; i++) {
    const smaller = Math.min(i - low + 1, high - i)
    if (smaller * 3 >= gaps && gaps - smaller <= most && !omitted.includes(i)) options.push(i)
  }
  if (!options.length) return { ...round, opponent: undefined }
  const seen = new Map<string, number>()
  ;[...history, ...round.decisions].forEach((d, i) => [d.id, ...d.against].forEach(id => seen.set(id, i)))
  const ordered = options
    .map(i => ({ i, last: Math.max(...groups[i].map(id => seen.get(id) ?? -1)), order: Math.random() }))
    .sort((a, b) => a.last - b.last || a.order - b.order)
  // Skips are not in the history. Keeping some chance here stops a skipped title
  // from being the first choice every time.
  return { ...round, opponent: ordered[Math.floor(Math.random() * (Math.floor(options.length / 2) + 1))].i }
}

// The most comparisons still needed, assuming no more skips.
export function remaining(round: Round) {
  const i = pivot(round)
  if (!round.pending.length || i < 0) return 0
  const current = 1 + questions(Math.max(i - round.low + 1, round.high - i))
  return round.pending.slice(1).reduce((sum, _, j) =>
    sum + 1 + questions(Math.floor((round.groups.length + j + 2) * 2 / 3)), current)
}

export function answer(round: Round, vote: Vote, history: Decision[] = []): Round {
  const i = pivot(round)
  if (!round.pending.length || i < 0) return round
  const [id, ...rest] = round.pending
  const next: Round = { ...round, reversed: Math.random() < 0.5, opponent: undefined }
  const against = round.groups[i]

  if (vote === 'skip') {
    next.omitted = [...round.omitted, i]
  } else {
    next.decisions = [...round.decisions, { id, against, vote }]
    if (vote === 'above') next.high = i
    if (vote === 'below') next.low = i + 1
  }
  if (vote === 'tie') {
    next.groups = round.groups.map((group, j) => j === i ? [...group, id] : group)
  } else if (next.low === next.high) {
    next.groups = round.groups.toSpliced(next.low, 0, [id])
  } else if (pivot(next) !== -1) {
    return meet(next, history)
  } else {
    // Every remaining question was skipped. Never force an arbitrary placement.
    next.deferred = [...round.deferred, id]
  }
  return meet({
    ...next, placed: next.deferred.includes(id) ? undefined : id,
    pending: rest, low: 0, high: next.groups.length, omitted: [],
  }, history)
}

export function without(groups: string[][], id: string) {
  return groups.map(g => g.filter(x => x !== id)).filter(g => g.length)
}
