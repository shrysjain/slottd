import { useEffect, useRef, useState } from 'react'
import type { Tab } from './backup'
import { plainTitle } from './identity'
import type { Film } from './letterboxd'
import type { Found, SearchPage, Work } from './types'

// Every title found online this visit, so picking one can save its details.
export const found = new Map<string, Work>()
const answers = new Map<string, SearchPage>()

async function search(tab: Tab, query: string, options: { page?: number; year?: number; signal?: AbortSignal; patient?: boolean } = {}): Promise<SearchPage> {
  const params = new URLSearchParams({ medium: tab, q: query, page: String(options.page ?? 1) })
  if (options.year) params.set('year', String(options.year))
  const key = params.toString()
  const known = answers.get(key)
  if (known) return known
  const response = await fetch('/api/search?' + key, { signal: options.signal })
  // An import can use up its allowance. Wait for more instead of giving up.
  if (response.status === 429 && options.patient) {
    await new Promise(done => setTimeout(done, 1000 * Math.min(30, Number(response.headers.get('retry-after')) || 2)))
    options.signal?.throwIfAborted()
    return search(tab, query, options)
  }
  if (!response.ok) throw new Error('Search is unavailable')
  const page = await response.json() as SearchPage
  answers.set(key, page)
  return page
}

// Prefer the built-in entry for a title that is already in the catalog.
function settle(results: Found[], index: Map<string, Work>) {
  return results.map(({ original: _, ...work }) => {
    const known = index.get(work.id)
    if (known) return known
    found.set(work.id, work)
    return work
  })
}

export interface Live {
  works: Work[]
  status: 'idle' | 'loading' | 'ready' | 'failed'
  more: boolean
  next: () => void
  retry: () => void
}

export function useLiveSearch(tab: Tab, query: string, index: Map<string, Work>): Live {
  const text = query.trim().replace(/\s+/g, ' ')
  const active = text.length >= 2
  const [state, setState] = useState<Pick<Live, 'works' | 'status' | 'more'> & { text: string; page: number }>(
    { text: '', works: [], status: 'idle', more: false, page: 0 })
  const latest = useRef(index)
  latest.current = index
  const request = useRef<AbortController>(undefined)

  function load(page: number, before: Work[]) {
    request.current?.abort()
    const control = request.current = new AbortController()
    setState({ text, works: before, status: 'loading', more: false, page })
    search(tab, text, { page, signal: control.signal }).then(answer => {
      if (control.signal.aborted) return
      const works = [...new Map([...before, ...settle(answer.results, latest.current)].map(w => [w.id, w])).values()]
      setState({ text, works, status: 'ready', more: answer.more, page })
    }).catch(() => {
      if (!control.signal.aborted) setState({ text, works: before, status: 'failed', more: false, page })
    })
  }

  useEffect(() => {
    if (!active) return
    // MusicBrainz allows one search a second, so wait for a longer pause.
    const timer = setTimeout(() => load(1, []), tab === 'music' ? 600 : 300)
    return () => { clearTimeout(timer); request.current?.abort() }
  }, [tab, text])

  if (!active) return { works: [], status: 'idle', more: false, next() {}, retry() {} }
  // Results for the previous words are never shown under the new ones.
  if (state.text !== text) return { works: [], status: 'loading', more: false, next() {}, retry() {} }
  return {
    works: state.works, status: state.status, more: state.more,
    next: () => { if (state.status === 'ready' && state.more) load(state.page + 1, state.works) },
    retry: () => load(state.page || 1, state.works),
  }
}

// One film from an import. Letterboxd uses TMDB, so titles and years usually
// agree exactly. Anything ambiguous stays a text entry.
export async function findFilm(film: Film, index: Map<string, Work>, signal: AbortSignal) {
  const title = plainTitle(film.title)
  const matching = (page: SearchPage) => page.results.filter(r =>
    plainTitle(r.title) === title || (r.original && plainTitle(r.original) === title))
  if (!film.year) return undefined
  const exact = matching(await search('movies', film.title, { year: film.year, signal, patient: true }))
    .filter(r => r.year === film.year)
  let results = exact
  if (!exact.length) {
    // Letterboxd dates a film by its premiere, TMDB often by its release. Allow
    // two years only when no other film shares the title.
    const all = matching(await search('movies', film.title, { signal, patient: true }))
    results = all.filter(r => Math.abs(r.year - film.year) <= (all.length === 1 ? 2 : 1))
  }
  if (results.length !== 1) return undefined
  return { work: settle(results, index)[0], close: !exact.length }
}
