import { test } from 'node:test'
import assert from 'node:assert/strict'
import { applyImport, matchFilms } from '../src/importPlan.ts'
import { begin, choose, empty, postpone, resolved, type Shelf } from '../src/library.ts'
import { packBackup, readBackup, type Shelves } from '../src/backup.ts'
import { defaultBrowse, filterCatalog } from '../src/browse.ts'
import type { Work } from '../src/types.ts'

const work = (id: string, title: string, year: number, extra: Partial<Work> = {}): Work =>
  ({ id, title, year, creator: '', image: '/x.webp', source: '', ...extra })
const film = (title: string, year: number, uri = '') => ({ title, year, uri })

test('matching accepts punctuation and one unambiguous year, never remakes', () => {
  const works = [
    work('orange', 'A Clockwork Orange', 1972), work('wall', 'WALL-E', 2008),
    work('dune84', 'Dune', 1984), work('dune21', 'Dune', 2021),
    work('twin1', 'Twin', 1999), work('twin2', 'Twin', 2001),
  ]
  const result = matchFilms(empty, works, [
    film('A Clockwork Orange', 1971), film('WALL·E', 2008), film('Dune', 2021), film('Dune', 2000),
    film('Twin', 2000), film('Dune', 0),
  ])
  assert.deepEqual(result.map(m => m.status), ['catalog', 'catalog', 'catalog', 'manual', 'manual', 'manual'])
  assert.deepEqual(result.slice(0, 3).map(m => m.work.id), ['orange', 'wall', 'dune21'])
  assert.deepEqual(result.map(m => !!m.close), [true, false, false, false, false, false])
})

test('an exact match keeps its film even when a near year comes first', () => {
  const result = matchFilms(empty, [work('a', 'Heat', 1995)], [film('Heat', 1996), film('Heat', 1995)])
  assert.deepEqual(result.map(m => m.status), ['manual', 'catalog'])
})

test('importing twice adds nothing and leaves rankings alone', () => {
  const works = [work('a', 'Arrival', 2016), work('b', 'Heat', 1995)]
  const shelf: Shelf = { ...empty, groups: [['b']] }
  const films = [film('Heat', 1995, 'h'), film('Arrival', 2016, 'a'), film('Home Video', 2020, 'v')]
  const once = applyImport(shelf, matchFilms(shelf, works, films))
  assert.deepEqual(once.groups, [['b']])
  assert.equal(once.unranked.length, 2)
  const again = matchFilms(once, [...works, ...once.custom], films)
  assert.ok(again.every(m => m.status === 'existing'))
  assert.deepEqual(applyImport(once, again), once)
})

test('a fully skipped title goes to the back of the queue', () => {
  let s: Shelf = { ...empty, mode: 'list', groups: [['a']], unranked: ['x', 'y', 'z'] }
  s = resolved(choose(begin(s, ['x']), 'skip'))
  assert.deepEqual(s.groups, [['a']])
  assert.deepEqual(s.unranked, ['y', 'z', 'x'])
  assert.deepEqual(postpone(s, 'y').unranked, ['z', 'x', 'y'])
})

test('backup round-trips lists and drops unfinished comparisons', () => {
  const custom = work('custom-1', 'Mine', 2020, { image: '' })
  const movies = begin({ ...empty, groups: [['a'], ['b', 'c']], unranked: ['custom-1'], custom: [custom],
    decisions: [{ id: 'a', against: ['b'], vote: 'above' }], imports: [{ id: 'a', uri: 'u' }] }, ['custom-1'])
  const { shelves } = readBackup(packBackup({ movies, shows: empty, music: empty }))
  const { session: _, ...expected } = movies
  assert.deepEqual(shelves.movies, { ...expected, mode: 'list' })
  assert.deepEqual(shelves.music, { ...empty, mode: 'list' })
})

test('restore rejects damaged files and strips addresses from custom titles', () => {
  const shelves: Shelves = { movies: { ...empty, custom: [work('c', 'C', 2000, { image: 'https://example.com/x', source: 'javascript:1' })] }, shows: empty, music: empty }
  const packed = packBackup(shelves)
  const [custom] = readBackup(packed).shelves.movies.custom
  assert.equal(custom.image + custom.source, '')
  const broken = (change: (d: any) => void) => {
    const data = JSON.parse(packed); change(data); return () => readBackup(JSON.stringify(data))
  }
  assert.throws(() => readBackup('nope'), /complete/)
  assert.throws(() => readBackup('null'), /complete/)
  assert.throws(broken(d => { delete d.lists.music }), /complete/)
  assert.throws(broken(d => { d.lists.movies.groups = [['a'], ['a']] }), /complete/)
  assert.throws(broken(d => { d.lists.movies.decisions = [{ id: 'a', against: [], vote: 'skip' }] }), /complete/)
  assert.throws(broken(d => { d.version = 2 }), /newer/)
})

test('browse hides ranked titles until searched, and filters combine', () => {
  const all = [
    work('a', 'Amélie', 2001, { genres: ['Comedy'] }), work('b', 'Alien', 1979, { genres: ['Horror'] }),
    work('c', 'Aliens', 1986, { genres: ['Horror'] }),
  ]
  const find = (filters: Partial<typeof defaultBrowse>) =>
    filterCatalog(all, { ...defaultBrowse, ...filters }, new Set(['c']), new Set(), new Map([['a', 1]])).map(w => w.id)
  assert.deepEqual(find({}), ['b', 'c'])
  assert.deepEqual(find({ query: 'amelie' }), ['a'])
  assert.deepEqual(find({ genre: 'Horror', decade: '1980' }), ['c'])
  assert.deepEqual(find({ scope: 'saved' }), ['c'])
  assert.deepEqual(find({ shuffle: 7 }), find({ shuffle: 7 }))
})
