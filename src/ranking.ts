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
  placed?: string
}

export function start(groups: string[][], ids: string[]): Round {
  const pending = [...ids]
  for (let i = pending.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1))
    ;[pending[i], pending[j]] = [pending[j], pending[i]]
  }
  const initial = groups.length || !pending.length ? groups : [[pending.shift()!]]
  return {
    groups: initial, pending, deferred: [], decisions: [], low: 0,
    high: initial.length, omitted: [], reversed: Math.random() < 0.5,
  }
}

export function pivot({low, high, omitted}: Round) {
  // Use the lower-ranked opponent for the third pick. A loss completes the trio.
  const middle = low === 0 && high === 2 ? 1 : Math.floor((low + high - 1) / 2)
  for (let d = 0; d < high - low; d++) {
    for (const i of [middle - d, middle + d]) {
      if (i >= low && i < high && !omitted.includes(i)) return i
    }
  }
  return -1
}

export function answer(round: Round, vote: Vote): Round {
  const i = pivot(round)
  if (!round.pending.length || i < 0) return round
  const [id, ...rest] = round.pending
  const next: Round = { ...round, reversed: Math.random() < 0.5 }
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
    return next
  } else {
    // Every remaining question was skipped. Never force an arbitrary placement.
    next.deferred = [...round.deferred, id]
  }
  return {
    ...next, placed: next.deferred.includes(id) ? undefined : id,
    pending: rest, low: 0, high: next.groups.length, omitted: [],
  }
}

export function without(groups: string[][], id: string) {
  return groups.map(g => g.filter(x => x !== id)).filter(g => g.length)
}
