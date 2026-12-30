import { test } from 'node:test'
import assert from 'node:assert/strict'
import { albumQuery, createCatalog } from '../server/catalog.ts'
import { trustedImage } from '../src/identity.ts'
import { movies, shows } from '../src/screen.ts'
import { albums } from '../src/albums.ts'
import { albumExtras } from '../src/albumExtras.ts'
import { matchFilms, upgrade } from '../src/importPlan.ts'
import { empty } from '../src/library.ts'
import { lists } from '../src/merge.ts'

const now = () => Date.parse('2026-12-30T12:00:00Z')
type Answer = { status?: number; body?: unknown }
function setup(answer: (url: URL, init: RequestInit) => Answer, token = 'secret') {
  const calls: URL[] = []
  const waits: number[] = []
  const handle = createCatalog({ TMDB_READ_TOKEN: token }, {
    now, sleep: async ms => { waits.push(ms) },
    fetch: async (input, init) => {
      const url = new URL(String(input))
      calls.push(url)
      const { status = 200, body = {} } = answer(url, init!)
      return new Response(JSON.stringify(body), { status })
    },
  })
  const search = async (query: string, init?: RequestInit) => {
    const response = await handle(new Request('http://localhost/api/search?' + query, init))
    return { status: response.status, body: await response.json() }
  }
  return { search, calls, waits }
}
const film = (id: number, title: string, release_date: string, extra = {}) =>
  ({ id, title, original_title: title, release_date, poster_path: '/p.jpg', genre_ids: [878, 1], vote_count: 9, ...extra })
const album = (id: string, title: string, type?: string) => ({ id, title, 'first-release-date': '1997-05-21',
  'artist-credit': [{ name: 'A', joinphrase: ' & ' }, { name: 'B' }], ...(type && { 'secondary-types': [type] }) })

test('film search shapes results, hides unreleased titles and keeps the token server-side', async () => {
  const { search, calls } = setup((_url, init) => {
    assert.equal(new Headers(init.headers).get('authorization'), 'Bearer secret')
    return { body: { total_pages: 9, results: [
      film(1, 'Heat', '1995-12-15', { original_title: 'Fuego' }), film(2, 'Later', '2027-01-01'), film(3, 'Undated', ''),
      film(4, 'Empty', '1990-01-01', { poster_path: null, vote_count: 0 }),
    ] } }
  })
  const { status, body } = await search('medium=movies&q=%20heat%20&year=1995')
  assert.equal(status, 200)
  assert.deepEqual(body, { more: true, results: [{
    id: 'tm-1', title: 'Heat', year: 1995, creator: '', genres: ['Science Fiction'], original: 'Fuego',
    image: 'https://image.tmdb.org/t/p/w342/p.jpg', source: 'https://www.themoviedb.org/movie/1',
  }] })
  assert.equal(calls[0].searchParams.get('primary_release_year'), '1995')
  await search('medium=movies&q=HEAT&year=1995')
  assert.equal(calls.length, 1, 'answers are remembered')
  assert.ok(!JSON.stringify(body).includes('secret'))
})

test('invalid and foreign requests never reach a provider', async () => {
  const { search, calls } = setup(() => ({}))
  for (const query of ['medium=books&q=x', 'medium=movies&q=%20', 'medium=movies&q=x&page=0', 'medium=movies&q=x&page=6',
    'medium=movies&q=x&year=19', 'medium=movies&q=' + 'x'.repeat(201)]) assert.equal((await search(query)).status, 400, query)
  assert.equal((await search('medium=movies&q=x', { method: 'POST' })).status, 405)
  assert.equal((await search('medium=movies&q=x', { headers: { 'sec-fetch-site': 'cross-site' } })).status, 403)
  assert.equal(calls.length, 0)
})

test('an outage is reported, not cached or mistaken for no results', async () => {
  let down = true
  const { search } = setup(() => down ? { status: 503 } : { body: { total_pages: 1, results: [] } })
  assert.equal((await search('medium=shows&q=bear')).status, 503)
  down = false
  assert.deepEqual((await search('medium=shows&q=bear')).body, { results: [], more: false })
  assert.equal((await setup(() => ({}), '').search('medium=movies&q=x')).status, 503)
})

test('albums put well-known studio records first and tolerate a busy service', async () => {
  let busy = 2
  const ids = Array.from({ length: 12 }, (_, i) => `00000000-0000-4000-8000-0000000000${10 + i}`)
  const { search, calls, waits } = setup(url => {
    if (url.hostname === 'api.listenbrainz.org') return { body: [{ release_group_mbid: ids[7], total_user_count: 900 }, { release_group_mbid: ids[3], total_user_count: 5 }] }
    if (busy-- > 0) return { status: 503 }
    return { body: { count: 12, 'release-groups': ids.map((id, i) => album(id, 'Record ' + i)) } }
  })
  const { body } = await search('medium=music&q=record')
  assert.deepEqual(body.results.slice(0, 3).map((r: { title: string }) => r.title), ['Record 7', 'Record 3', 'Record 0'])
  assert.equal(body.results[0].creator, 'A & B')
  assert.equal(body.results[0].image, `https://coverartarchive.org/release-group/${ids[7]}/front-250`)
  assert.equal(body.more, true, 'live albums and compilations are on later pages')
  assert.equal(calls.filter(u => u.hostname === 'musicbrainz.org').length, 3)
  assert.ok(waits.every(ms => ms >= 1000), 'at most one request a second')
})

test('one visitor cannot use up the searches, and others are unaffected', async () => {
  let time = 0
  const handle = createCatalog({ TMDB_READ_TOKEN: 'x' }, {
    now: () => time, sleep: async () => {},
    fetch: async () => new Response(JSON.stringify({ total_pages: 1, results: [] })),
  })
  const ask = (ip: string) => handle(new Request('http://localhost/api/search?medium=movies&q=x', { headers: { 'x-vercel-forwarded-for': ip } }))
  for (let i = 0; i < 400; i++) assert.equal((await ask('a')).status, 200)
  const refused = await ask('a')
  assert.equal(refused.status, 429)
  assert.equal(refused.headers.get('retry-after'), '1')
  assert.equal(refused.headers.get('cache-control'), 'no-store')
  assert.equal((await ask('b')).status, 200)
  time += 1000
  assert.equal((await ask('a')).status, 200)
})

test('few studio matches bring in live albums, ordered together', async () => {
  const live = '00000000-0000-4000-8000-000000000002'
  const { search } = setup(url => {
    if (url.hostname === 'api.listenbrainz.org') return { body: [{ release_group_mbid: live, total_user_count: 100 }] }
    const studio = url.searchParams.get('query')!.includes('NOT secondarytype')
    return { body: { count: 1, 'release-groups': [studio ? album('00000000-0000-4000-8000-000000000001', 'Tribute') : album(live, 'Unplugged', 'Live')] } }
  })
  const { body } = await search('medium=music&q=unplugged')
  assert.deepEqual(body.results.map((r: { title: string }) => r.title), ['Unplugged', 'Tribute'])
  assert.equal(body.more, false)
})

test('album queries escape input and complete the last word', () => {
  assert.equal(albumQuery('kid "a" & amne'), '(releasegroup:"kid" OR artist:"kid") AND (releasegroup:"\\"a\\"" OR artist:"\\"a\\"") AND ' +
    '(releasegroup:"amne" OR artist:"amne" OR releasegroup:amne* OR artist:amne*) AND primarytype:(album OR ep)')
})

test('built-in catalog has unique titles and a poster for every starter', () => {
  for (const works of [movies, shows, [...albums, ...albumExtras]]) {
    const ids = works.flatMap(w => w.ref ? [w.id, w.ref] : [w.id])
    assert.equal(new Set(ids).size, ids.length)
    assert.ok(works.length > 900)
    assert.ok(works.slice(0, 24).every(w => w?.image && w.year && w.genres?.length))
  }
})

test('saved titles keep only artwork addresses this app would make', () => {
  assert.equal(trustedImage('tm-1', 'https://image.tmdb.org/t/p/w342/a.jpg'), 'https://image.tmdb.org/t/p/w342/a.jpg')
  for (const bad of ['https://evil.test/a.jpg', 'https://image.tmdb.org/t/p/w342/../../x.jpg', 'https://image.tmdb.org/t/p/w342/a.jpg?x', 7]) {
    assert.equal(trustedImage('tm-1', bad), '')
  }
  assert.equal(trustedImage('custom-1', 'https://image.tmdb.org/t/p/w342/a.jpg'), '')
  const [saved] = lists({ ...empty, custom: [{ id: 'tm-1', title: 'T', year: 2000, creator: '', genres: ['Drama'], image: 'https://evil.test/', source: 'javascript:1' }] }).custom
  assert.deepEqual(saved, { id: 'tm-1', title: 'T', creator: '', year: 2000, image: '', source: 'https://www.themoviedb.org/movie/1', genres: ['Drama'] })
})

test('an import upgrade never gives two films the same entry', () => {
  const films = [{ title: 'One', year: 2000, uri: '' }, { title: 'Uno', year: 2000, uri: '' }]
  const work = { id: 'tm-5', title: 'One', year: 2000, creator: '', image: '', source: '' }
  let matches = matchFilms(empty, [], films)
  matches = upgrade(empty, matches, films[0], work, false)
  assert.deepEqual(matches.map(m => m.status), ['catalog', 'manual'])
  assert.equal(upgrade(empty, matches, films[1], work, false), matches)
  assert.equal(upgrade({ ...empty, groups: [['tm-5']] }, matchFilms(empty, [], films), films[0], work, false)[0].status, 'existing')
})
