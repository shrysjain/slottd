import { plainTitle } from './identity.ts'
import type { Shelf } from './library.ts'
import type { Work } from './types.ts'
import type { Film } from './letterboxd.ts'

export type Match = {
  film: Film
  work: Work
  status: 'existing' | 'catalog' | 'manual'
  // Same title, one year apart. Shown in the review so a wrong film can be left out.
  close?: boolean
}

const filmKey = (title: string, year: number) => year + '/' + plainTitle(title)

// Keep uncertain matches as independent local records. Never use a fuzzy
// hit or a star rating as preference evidence.
export function matchFilms(shelf: Shelf, works: Work[], films: Film[]): Match[] {
  const byId = new Map(works.map(w => [w.id, w]))
  const byName = new Map<string, Work[]>()
  for (const w of works) {
    const key = filmKey(w.title, w.year)
    const group = byName.get(key) ?? []
    group.push(w)
    byName.set(key, group)
  }
  const imported = new Map(shelf.imports?.map(entry => [entry.uri, entry.id]))
  const existing = new Set([...shelf.groups.flat(), ...shelf.unranked])
  const taken = new Set<string>()
  const exact = films.map(film => {
    const known = film.uri ? byId.get(imported.get(film.uri) ?? '') : undefined
    const candidates = byName.get(filmKey(film.title, film.year)) ?? []
    return known ?? (candidates.length === 1 && (film.year || candidates[0].id.startsWith('lb-'))
      ? candidates[0] : undefined)
  })
  const claimed = new Set(exact.map(work => work?.id))
  // Catalogs disagree on festival and local release years. Accept one year of
  // difference only when a single unclaimed catalog film has that title.
  function nearby({ title, year }: Film) {
    if (!year || byName.has(filmKey(title, year))) return undefined
    const near = [year - 1, year + 1].flatMap(y => byName.get(filmKey(title, y)) ?? [])
    return near.length === 1 && near[0].image && !claimed.has(near[0].id) ? near[0] : undefined
  }
  return films.map((film, i) => {
    const found = exact[i] ?? nearby(film)
    const work = found && !taken.has(found.id) ? found : {
      id: 'lb-' + crypto.getRandomValues(new Uint32Array(4)).join('-'),
      title: film.title, year: film.year, image: '', source: '', creator: '',
    }
    taken.add(work.id)
    return {film, work, close: work === found && !exact[i], status: existing.has(work.id) ? 'existing' :
      byId.has(work.id) ? 'catalog' : 'manual'}
  })
}

// Replace a text entry with a film found online, unless another row has it.
export function upgrade(shelf: Shelf, matches: Match[], film: Film, work: Work, close: boolean): Match[] {
  if (matches.some(m => m.work.id === work.id)) return matches
  const existing = [...shelf.groups.flat(), ...shelf.unranked].includes(work.id)
  return matches.map(m => m.film === film && m.status === 'manual' ?
    { film, work, close, status: existing ? 'existing' : 'catalog' } : m)
}

export function applyImport(shelf: Shelf, matches: Match[]): Shelf {
  const imports = new Map(shelf.imports?.map(entry => [entry.id, entry]))
  const custom = [...shelf.custom]
  const unranked = new Set(shelf.unranked)
  for (const {film, work, status} of matches) {
    if (status === 'manual') custom.push(work)
    if (status !== 'existing') unranked.add(work.id)
    if (!imports.has(work.id)) imports.set(work.id, {id:work.id, uri:film.uri})
  }
  return { ...shelf, mode: 'pick', imports: [...imports.values()], custom, unranked: [...unranked] }
}
