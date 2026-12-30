import type { Work } from './types.ts'

export function fold(value: string) {
  return value.normalize('NFKD').replace(/\p{M}/gu, '').toLowerCase().trim()
}

export function notes(w: Work) {
  return [w.creator, w.year].filter(Boolean).join(' · ')
}

export type Scope = 'popular' | 'saved' | 'imported'
export const defaultBrowse = {
  query: '', scope: 'popular' as Scope, genre: '', decade: '', limit: 24, shuffle: 0,
}
export type BrowseState = typeof defaultBrowse

// Stable per shuffle so loading another page never moves earlier picks.
function randomKey(id: string, seed: number) {
  let key = seed
  for (const char of id) key = Math.imul(key ^ char.charCodeAt(0), 16777619)
  return Math.imul(key ^ (key >>> 16), 2246822507)
}

export function filterCatalog(
  all: Work[], params: BrowseState, saved: Set<string>, imported: Set<string>, ranks: Map<string, number>
) {
  const { query, genre, scope, decade, shuffle } = params
  const terms = fold(query).split(/\s+/).filter(Boolean)
  const matches = all.filter(w => {
    if (scope === 'saved' && !saved.has(w.id)) return false
    if (scope === 'imported' && !imported.has(w.id)) return false
    if (scope === 'popular' && !terms.length && ranks.has(w.id)) return false
    if (genre && !w.genres?.includes(genre)) return false
    if (decade && Math.floor(w.year / 10) * 10 !== Number(decade)) return false
    if (!terms.length) return true
    const text = fold(w.title + ' ' + notes(w))
    return terms.every(term => text.includes(term))
  })
  if (shuffle) matches.sort((a,b) => randomKey(a.id,shuffle) - randomKey(b.id,shuffle))
  else if (terms.length) {
    const phrase = fold(query)
    const priority = (w: Work) => fold(w.title) === phrase ? 0 : fold(w.title).startsWith(phrase) ? 1 : 2
    matches.sort((a,b) => priority(a) - priority(b))
  }
  return matches
}
