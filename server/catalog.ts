import { coverUrl, plainTitle, posterUrl, sourceOf } from '../src/identity.ts'
import type { Found, SearchPage } from '../src/types.ts'

// Live search, written as a plain Request-to-Response function so the same code
// runs in Vite locally and on Vercel. The TMDB token never leaves here.
export interface CatalogEnv {
  TMDB_READ_TOKEN?: string
  // Where MusicBrainz can reach whoever runs this copy. Its rules ask for one.
  CONTACT_URL?: string
}
export interface CatalogTools {
  fetch?: typeof fetch
  sleep?: (ms: number) => Promise<void>
  now?: () => number
}

const DAY = 24 * 60 * 60 * 1000
const PAGE = 24
const MAX_PAGES = 5
// Searches one visitor can make at once, and how many come back each second.
// A big Letterboxd import looks up hundreds of films, so those get more room.
// Each server copy counts alone, so this limits abuse without being exact.
const allowance = { screen: { most: 400, perSecond: 5 }, music: { most: 20, perSecond: 0.5 } }

const movieGenres: Record<number, string> = { 28: 'Action', 12: 'Adventure', 16: 'Animation', 35: 'Comedy', 80: 'Crime',
  99: 'Documentary', 18: 'Drama', 10751: 'Family', 14: 'Fantasy', 36: 'History', 27: 'Horror', 10402: 'Music', 9648: 'Mystery',
  10749: 'Romance', 878: 'Science Fiction', 10770: 'TV Movie', 53: 'Thriller', 10752: 'War', 37: 'Western' }
const showGenres: Record<number, string> = { 10759: 'Action & Adventure', 16: 'Animation', 35: 'Comedy', 80: 'Crime',
  99: 'Documentary', 18: 'Drama', 10751: 'Family', 10762: 'Kids', 9648: 'Mystery', 10763: 'News', 10764: 'Reality',
  10765: 'Sci-Fi & Fantasy', 10766: 'Soap', 10767: 'Talk', 10768: 'War & Politics', 37: 'Western' }

class Unavailable extends Error {}

interface ScreenRow {
  id: number; title?: string; name?: string; original_title?: string; original_name?: string
  release_date?: string; first_air_date?: string; poster_path?: string | null; genre_ids?: number[]; vote_count?: number
}
interface AlbumRow {
  id: string; title: string; score?: number; 'first-release-date'?: string; 'primary-type'?: string
  'secondary-types'?: string[]; 'artist-credit'?: { name: string; joinphrase?: string }[]
}

// Every word must match the title or artist. The last may still be half typed.
export function albumQuery(query: string) {
  const words = query.split(/\s+/).filter(word => /[\p{L}\p{N}]/u.test(word))
  const quote = (text: string) => '"' + text.replace(/["\\]/g, '\\$&') + '"'
  const parts = (words.length ? words : [query]).map((word, i) => {
    const exact = `releasegroup:${quote(word)} OR artist:${quote(word)}`
    const prefix = i === words.length - 1 && /^[\p{L}\p{N}]{3,}$/u.test(word) ? word.toLowerCase() : ''
    return `(${exact}${prefix && ` OR releasegroup:${prefix}* OR artist:${prefix}*`})`
  })
  return parts.join(' AND ') + ' AND primarytype:(album OR ep)'
}

export function createCatalog(env: CatalogEnv, tools: CatalogTools = {}) {
  const get = tools.fetch ?? fetch
  const sleep = tools.sleep ?? (ms => new Promise(done => setTimeout(done, ms)))
  const now = tools.now ?? Date.now
  const AGENT = `Slottd/0.1.0 (${env.CONTACT_URL || 'personal noncommercial project'})`
  const cache = new Map<string, { until: number; value: unknown }>()
  const pending = new Map<string, Promise<unknown>>()

  // Remember answers for a day, and let identical requests share one.
  function once<T>(key: string, load: () => Promise<T>): Promise<T> {
    const hit = cache.get(key)
    if (hit && hit.until > now()) return Promise.resolve(hit.value as T)
    const shared = pending.get(key) ?? load().then(value => {
      if (cache.size >= 1000) cache.delete(cache.keys().next().value!)
      cache.delete(key)
      cache.set(key, { until: now() + DAY, value })
      return value
    }).finally(() => pending.delete(key))
    pending.set(key, shared)
    return shared as Promise<T>
  }

  const visitors = new Map<string, { left: number; at: number }>()
  // Seconds to wait before another search, or 0 to go ahead.
  function delay(visitor: string, kind: keyof typeof allowance) {
    const { most, perSecond } = allowance[kind]
    const key = kind + '/' + visitor
    const seen = visitors.get(key)
    const left = seen ? Math.min(most, seen.left + (now() - seen.at) / 1000 * perSecond) : most
    if (left < 1) return Math.ceil((1 - left) / perSecond)
    visitors.delete(key)
    if (visitors.size >= 5000) visitors.delete(visitors.keys().next().value!)
    visitors.set(key, { left: left - 1, at: now() })
    return 0
  }

  async function request<T>(url: string, init: RequestInit, tries: number, wait: number): Promise<T> {
    for (let attempt = 1; ; attempt++) {
      try {
        const response = await get(url, { ...init, signal: AbortSignal.timeout(8000) })
        if (response.ok) return await response.json() as T
        if (response.status !== 429 && response.status < 500) throw new Unavailable('Status ' + response.status)
      } catch (error) {
        if (error instanceof Unavailable) throw error
      }
      if (attempt >= tries) throw new Unavailable('No answer')
      await sleep(wait)
    }
  }

  async function screen(kind: 'movie' | 'tv', query: string, year: string, page: number): Promise<SearchPage> {
    if (!env.TMDB_READ_TOKEN) throw new Unavailable('No TMDB token')
    const movie = kind === 'movie'
    const params = new URLSearchParams({ query, page: String(page), include_adult: 'false' })
    if (year) params.set(movie ? 'primary_release_year' : 'first_air_date_year', year)
    const data = await request<{ results: ScreenRow[]; total_pages: number }>(
      `https://api.themoviedb.org/3/search/${kind}?${params}`,
      { headers: { authorization: 'Bearer ' + env.TMDB_READ_TOKEN, accept: 'application/json' } }, 3, 700)
    const today = new Date(now()).toISOString().slice(0, 10)
    const results = data.results.flatMap((row): Found[] => {
      const date = (movie ? row.release_date : row.first_air_date) ?? ''
      const title = (movie ? row.title : row.name)?.trim()
      // Nobody can rank what is not out yet, and empty listings are mostly noise.
      if (!title || !date || date > today || (!row.poster_path && !row.vote_count)) return []
      const id = (movie ? 'tm-' : 'ts-') + row.id
      const original = movie ? row.original_title : row.original_name
      return [{
        id, title, year: Number(date.slice(0, 4)), creator: '', source: sourceOf(id),
        image: row.poster_path ? posterUrl(row.poster_path) : '',
        genres: (row.genre_ids ?? []).map(g => (movie ? movieGenres : showGenres)[g]).filter(Boolean),
        ...(original && original !== title && { original }),
      }]
    })
    return { results, more: page < Math.min(data.total_pages, MAX_PAGES) }
  }

  // MusicBrainz allows one request a second for the whole app.
  let lane = Promise.resolve()
  let waiting = 0
  function inLane<T>(task: () => Promise<T>): Promise<T> {
    if (waiting >= 6) return Promise.reject(new Unavailable('Busy'))
    waiting++
    const result = lane.then(task).finally(() => { waiting-- })
    lane = result.then(() => sleep(1100), () => sleep(1100))
    return result
  }

  // Studio albums come first, which one request usually covers. Live sets,
  // compilations and remixes follow when there are few, or on later pages.
  async function albums(query: string, page: number, wanted: () => boolean): Promise<SearchPage> {
    const studio = await albumSet(query, 'studio', wanted)
    let all = studio
    let rest = false
    const few = studio.length < 10
    if (few || page > 1) {
      const other = await albumSet(query, 'other', wanted).catch(error => {
        if (!studio.length || page > 1) throw error
        return []
      })
      all = [...studio, ...other]
      if (few) all.sort((a, b) => b.weight - a.weight)
    } else rest = true
    return { results: all.slice((page - 1) * PAGE, page * PAGE).map(({ work }) => work), more: page < MAX_PAGES && (rest || all.length > page * PAGE) }
  }

  function albumSet(query: string, set: 'studio' | 'other', wanted: () => boolean): Promise<{ work: Found; weight: number }[]> {
    return once(set + '/' + query.toLowerCase(), async () => {
      const params = new URLSearchParams({
        query: albumQuery(query) + (set === 'studio' ? ' AND NOT secondarytype:*' : ' AND secondarytype:*'), fmt: 'json', limit: '100',
      })
      const data = await inLane(() => {
        // Skip searches the person has already typed past.
        if (!wanted()) throw new Unavailable('No longer needed')
        return request<{ 'release-groups': AlbumRow[] }>('https://musicbrainz.org/ws/2/release-group?' + params,
          { headers: { 'user-agent': AGENT, accept: 'application/json' } }, 9, 1100)
      })
      const rows = data['release-groups']
      const listeners = await popularity(rows.map(row => row.id))
      const wantedTitle = plainTitle(query)
      const weight = (row: AlbumRow) => (1 + (listeners.get(row.id) ?? 0)) * (plainTitle(row.title) === wantedTitle ? 5 : 1)
      return rows
        .map((row, i) => ({ row, i, weight: weight(row) }))
        .sort((a, b) => b.weight - a.weight || a.i - b.i)
        .map(({ row, weight }) => {
          const id = 'ax-' + row.id
          const work: Found = {
            id, title: row.title, year: Number(row['first-release-date']?.slice(0, 4)) || 0,
            creator: (row['artist-credit'] ?? []).map(c => c.name + (c.joinphrase ?? '')).join(''),
            image: coverUrl(id), source: sourceOf(id),
          }
          return { work, weight }
        })
    })
  }

  // Listener counts only order the search results. They never touch rankings.
  async function popularity(ids: string[]) {
    if (!ids.length) return new Map<string, number>()
    try {
      const rows = await request<{ release_group_mbid: string; total_user_count: number | null }[]>(
        'https://api.listenbrainz.org/1/popularity/release-group', {
          method: 'POST', body: JSON.stringify({ release_group_mbids: ids }),
          headers: { 'user-agent': AGENT, 'content-type': 'application/json' },
        }, 2, 400)
      return new Map(rows.map(row => [row.release_group_mbid, row.total_user_count ?? 0]))
    } catch { return new Map<string, number>() }
  }

  return async function handle(request: Request): Promise<Response> {
    const reply = (body: unknown, status = 200, extra = {}) => new Response(JSON.stringify(body), {
      // Vercel keeps answers for a day and shares them between visitors.
      status, headers: { 'content-type': 'application/json',
        'cache-control': status === 200 ? 'public, max-age=3600, s-maxage=86400' : 'no-store', ...extra },
    })
    const url = new URL(request.url)
    if (url.pathname !== '/api/search') return reply({ error: 'Not found' }, 404)
    if (request.method !== 'GET') return reply({ error: 'Not allowed' }, 405)
    // Other websites should not spend this server's allowance.
    if (request.headers.get('sec-fetch-site') === 'cross-site') return reply({ error: 'Not allowed' }, 403)
    const medium = url.searchParams.get('medium')
    const query = (url.searchParams.get('q') ?? '').normalize('NFC').trim().replace(/\s+/g, ' ')
    const year = url.searchParams.get('year') ?? ''
    const page = Number(url.searchParams.get('page') ?? 1)
    if (!['movies', 'shows', 'music'].includes(medium!) || !query || query.length > 200 ||
        !/^(\d{4})?$/.test(year) || !Number.isInteger(page) || page < 1 || page > MAX_PAGES) {
      return reply({ error: 'Invalid search' }, 400)
    }
    // Vercel sets this itself, so a visitor cannot fake it. Absent locally.
    const visitor = request.headers.get('x-vercel-forwarded-for')
    const wait = visitor ? delay(visitor, medium === 'music' ? 'music' : 'screen') : 0
    if (wait) return reply({ error: 'Too many searches' }, 429, { 'retry-after': String(wait) })
    try {
      if (medium === 'music') return reply(await albums(query, page, () => !request.signal.aborted))
      const kind = medium === 'movies' ? 'movie' : 'tv'
      return reply(await once([kind, query.toLowerCase(), year, page].join('/'), () => screen(kind, query, year, page)))
    } catch (error) {
      if (!(error instanceof Unavailable)) console.error('Search failed', error)
      return reply({ error: 'Search is unavailable' }, 503)
    }
  }
}
