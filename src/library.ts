import { answer, start, without, type Decision, type Round, type Vote } from './ranking.ts'
import type { Work } from './types'

export interface Collection {
  groups: string[][]
  unranked: string[]
  decisions: Decision[]
}
export interface Session {
  steps: Round[]
  ids: string[]
  origin: 'pick' | 'list'
}
export interface Shelf extends Collection {
  picks: string[]
  mode: 'pick' | 'compare' | 'list'
  session?: Session
  custom: Work[]
  imports?: { id: string; uri: string }[]
}

export const empty: Shelf = {
  groups: [], unranked: [], decisions: [], picks: [], mode: 'pick', custom: [],
}

export function begin(s: Shelf, ids: string[]): Shelf {
  const groups = ids.reduce(without, s.groups)
  const initial = start(groups, ids, s.decisions)
  return {
    ...s, mode: initial.pending.length ? 'compare' : 'list',
    session: { ids, steps: [initial], origin: s.mode === 'pick' ? 'pick' : 'list' },
  }
}

export function choose(s: Shelf, vote: Vote): Shelf {
  if (!s.session) return s
  const { steps } = s.session
  const next = answer(steps.at(-1)!, vote, s.decisions)
  return {
    ...s, mode: next.pending.length ? 'compare' : 'list',
    session: { ...s.session, steps: [...steps, next] },
  }
}

// Keep the previous library intact during a run. Finished results remain undoable
// until the next library edit. Re-ranking can be abandoned without losing a place.
export function resolved(s: Shelf): Shelf {
  if (!s.session) return s
  const { steps, ids } = s.session
  const last = steps.at(-1)!
  if (last.pending.length) return s
  // The first item is a temporary anchor, not a winner by default.
  if (!s.groups.length && !last.decisions.length && ids.length > 1) {
    return {
      ...s, session: undefined, mode: 'list', picks: s.picks.filter(id => !ids.includes(id)),
      unranked: [...new Set([...s.unranked, ...ids])],
    }
  }
  const cancelled = last.deferred.some(id => s.groups.flat().includes(id))
  const placed = ids.filter(id => !last.deferred.includes(id))
  const old = s.decisions.filter(d => !placed.includes(d.id) && !d.against.some(x => placed.includes(x)))
  return {
    ...s, session: undefined, mode: 'list',
    picks: s.picks.filter(id => !ids.includes(id)),
    groups: cancelled ? s.groups : last.groups,
    decisions: cancelled ? s.decisions : [...old, ...last.decisions.filter(d => placed.includes(d.id))],
    unranked: [...new Set([...s.unranked.filter(id => !ids.includes(id)),
      ...last.deferred.filter(id => !s.groups.flat().includes(id))])],
  }
}

export function undo(s: Shelf): Shelf {
  if (!s.session || s.session.steps.length < 2) return s
  return { ...s, mode: 'compare', session: { ...s.session, steps: s.session.steps.slice(0, -1) } }
}

export function cancel(s: Shelf): Shelf {
  return { ...s, mode: s.session?.origin ?? 'list', session: undefined }
}

// Move a title to the back of the unranked queue.
export function postpone(s: Shelf, id: string): Shelf {
  return { ...s, unranked: [...s.unranked.filter(x => x !== id), id] }
}

export function remove(s: Shelf, id: string): Shelf {
  return {
    ...s, groups: without(s.groups, id),
    unranked: s.unranked.filter(x => x !== id),
    decisions: s.decisions.filter(d => d.id !== id && !d.against.includes(id)),
  }
}
