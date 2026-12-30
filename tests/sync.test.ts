import { test } from 'node:test'
import assert from 'node:assert/strict'
import { begin, choose, empty, type Shelf } from '../src/library.ts'
import { blank, keepOrder, merge, type Lists } from '../src/merge.ts'
import { parseRow, syncAll, type Choice, type Local, type Remote, type Row, type Rows } from '../src/sync.ts'
import { tabs, type Tab } from '../src/backup.ts'

const list = (groups: string[][], unranked: string[] = [], extra: Partial<Lists> = {}): Lists => ({ ...blank, groups, unranked, ...extra })

function account() {
  const rows: Rows = {}
  let saves = 0
  // Same path as the network: plain JSON in, validated rows out.
  const copy = (row: Row) => { const { revision, data } = JSON.parse(JSON.stringify(row)); return parseRow(revision, data) }
  const remote: Remote & { rows: Rows; saves: () => number; during?: () => void } = {
    rows, saves: () => saves,
    load: async () => Object.fromEntries(Object.entries(rows).map(([tab, row]) => [tab, copy(row)])),
    async save(tab, revision, data) {
      saves++
      remote.during?.()
      remote.during = undefined
      if ((rows[tab]?.revision ?? 0) !== revision) return { saved: false, row: copy(rows[tab]!) }
      rows[tab] = { revision: revision + 1, data }
      return { saved: true, row: copy(rows[tab]!) }
    },
  }
  return remote
}
function device(movies?: Partial<Shelf>) {
  const shelves = new Map<Tab, Shelf>(movies ? [['movies', { ...empty, mode: 'list', ...movies }]] : [])
  const bases = new Map<Tab, Row>()
  const local: Local = {
    read: tab => shelves.get(tab), write: (tab, shelf) => { shelves.set(tab, shelf) },
    base: tab => bases.get(tab), agree: (tab, row) => { bases.set(tab, row) },
  }
  return {
    local, shelves,
    get movies() { return shelves.get('movies') ?? empty },
    edit(change: Partial<Shelf>) { shelves.set('movies', { ...this.movies, ...change }) },
    sync: (remote: Remote, choice?: Choice) => syncAll(local, remote, choice && { movies: choice }),
  }
}

test('first sign-in uploads, and a new device receives the same list', async () => {
  const remote = account()
  const phone = device({ groups: [['a'], ['b', 'c']], unranked: ['d'], decisions: [{ vote: 'above', against: ['b'], id: 'a' }] })
  await phone.sync(remote)
  const laptop = device()
  await laptop.sync(remote)
  assert.deepEqual(laptop.movies.groups, [['a'], ['b', 'c']])
  assert.deepEqual(laptop.movies.decisions, [{ id: 'a', against: ['b'], vote: 'above' }])
  assert.deepEqual(Object.keys(remote.rows), ['movies'])
  const saves = remote.saves()
  await phone.sync(remote); await laptop.sync(remote)
  assert.equal(remote.saves(), saves, 'nothing changed, so nothing is sent')
})

test('a ranking on one device and a bookmark on another combine quietly', async () => {
  const remote = account()
  const phone = device({ groups: [['a'], ['b']], unranked: ['c', 'd'] }), laptop = device()
  await phone.sync(remote); await laptop.sync(remote)
  phone.edit({ groups: [['c'], ['a'], ['b']], unranked: ['d'] })
  laptop.edit({ unranked: ['c', 'e'] }) // removed d, added e
  await phone.sync(remote)
  const { conflicts } = await laptop.sync(remote)
  await phone.sync(remote)
  assert.deepEqual(conflicts, {})
  for (const d of [phone, laptop]) {
    assert.deepEqual(d.movies.groups, [['c'], ['a'], ['b']])
    assert.deepEqual(d.movies.unranked, ['e'])
  }
})

test('two different orders wait for a choice, and either choice loses no title', async () => {
  for (const choice of ['mine', 'theirs'] as const) {
    const remote = account()
    const phone = device({ groups: [['a'], ['b']] }), laptop = device()
    await phone.sync(remote); await laptop.sync(remote)
    phone.edit({ groups: [['p'], ['a'], ['b']] })
    laptop.edit({ groups: [['b'], ['a'], ['l']] })
    await phone.sync(remote)
    const before = structuredClone(remote.rows)
    const { conflicts } = await laptop.sync(remote)
    assert.deepEqual(conflicts.movies?.theirs.groups, [['p'], ['a'], ['b']])
    assert.deepEqual(remote.rows, before, 'the account is untouched until the choice')
    assert.deepEqual(laptop.movies.groups, [['b'], ['a'], ['l']], 'so is this device')
    assert.deepEqual((await laptop.sync(remote, choice)).conflicts, {})
    assert.deepEqual((await phone.sync(remote)).conflicts, {})
    for (const d of [phone, laptop]) {
      assert.deepEqual(d.movies.groups, choice === 'mine' ? [['b'], ['a'], ['l']] : [['p'], ['a'], ['b']])
      assert.deepEqual(d.movies.unranked, choice === 'mine' ? ['p'] : ['l'])
    }
  }
})

test('signing in with different lists on both sides asks before replacing', async () => {
  const remote = account()
  await device({ groups: [['a']] }).sync(remote)
  const guest = device({ groups: [['z']] })
  assert.ok((await guest.sync(remote)).conflicts.movies)
  await guest.sync(remote, 'theirs')
  assert.deepEqual(guest.movies.groups, [['a']])
  assert.deepEqual(guest.movies.unranked, ['z'])
})

test('a reset syncs, but lost browser storage restores from the account', async () => {
  const remote = account()
  const phone = device({ groups: [['a'], ['b']] }), laptop = device()
  await phone.sync(remote); await laptop.sync(remote)
  laptop.shelves.delete('movies')
  await laptop.sync(remote)
  assert.deepEqual(laptop.movies.groups, [['a'], ['b']])
  phone.shelves.set('movies', empty)
  await phone.sync(remote); await laptop.sync(remote)
  assert.deepEqual(laptop.movies.groups, [])
})

test('an unfinished comparison is left alone until it ends', async () => {
  const remote = account()
  const phone = device({ groups: [['a'], ['b']] }), laptop = device()
  await phone.sync(remote); await laptop.sync(remote)
  phone.edit({ unranked: ['x'] }); await phone.sync(remote)
  laptop.shelves.set('movies', begin({ ...laptop.movies, unranked: ['n'] }, ['n']))
  const during = laptop.movies
  assert.deepEqual((await laptop.sync(remote)).waiting, ['movies'])
  assert.equal(laptop.movies, during)
  while (laptop.movies.session?.steps.at(-1)?.pending.length) laptop.shelves.set('movies', choose(laptop.movies, 'above'))
  await laptop.sync(remote)
  assert.deepEqual(remote.rows.movies?.data.groups, [['n'], ['a'], ['b']])
  assert.deepEqual(remote.rows.movies?.data.unranked, ['x'])
})

test('edits made while saving, and saves that lose a race, both arrive', async () => {
  const remote = account()
  const phone = device({ groups: [['a']] }), laptop = device()
  await phone.sync(remote); await laptop.sync(remote)
  phone.edit({ unranked: ['x'] })
  remote.during = () => {
    phone.edit({ unranked: ['x', 'y'] })
    const row = remote.rows.movies!
    remote.rows.movies = { revision: row.revision + 1, data: { ...row.data, unranked: ['w'] } }
  }
  await phone.sync(remote)
  assert.deepEqual(new Set(phone.movies.unranked), new Set(['x', 'y', 'w']))
  assert.deepEqual(remote.rows.movies?.data.unranked, phone.movies.unranked)
})

test('random edits on three devices always converge without inventing or duplicating titles', async () => {
  let seed = 7
  const random = (n: number) => (seed = Math.imul(seed ^ (seed >>> 15), 48271) + 11 >>> 0) % n
  for (let run = 0; run < 150; run++) {
    const remote = account()
    const devices = [device({}), device({}), device({})]
    for (let step = 0; step < 25; step++) {
      const d = devices[random(3)]
      const { groups, unranked } = d.movies
      const all = [...groups.flat(), ...unranked]
      const id = 't' + random(12)
      const rest = groups.map(g => g.filter(x => x !== id)).filter(g => g.length)
      const action = random(4)
      if (action === 0 && !all.includes(id)) d.edit({ unranked: [...unranked, id] })
      if (action === 1) d.edit({ groups: rest.toSpliced(random(rest.length + 1), 0, [id]), unranked: unranked.filter(x => x !== id) })
      if (action === 2) d.edit({ groups: rest, unranked: unranked.filter(x => x !== id) })
      if (action === 3) await d.sync(remote, random(2) ? 'mine' : 'theirs')
    }
    for (let round = 0; round < 2; round++) for (const d of devices) await d.sync(remote, 'mine')
    const expected = remote.rows.movies?.data ?? blank
    for (const d of devices) {
      assert.deepEqual([d.movies.groups, d.movies.unranked], [expected.groups, expected.unranked])
      const all = [...expected.groups.flat(), ...expected.unranked]
      assert.equal(new Set(all).size, all.length)
    }
  }
})

test('merge basics', () => {
  const base = list([['a'], ['b']], ['c'])
  assert.equal(merge(base, base, list([["b"]]))?.groups.length, 1)
  assert.equal(merge(base, list([['b'], ['a']]), list([['a', 'b']])), undefined)
  assert.deepEqual(keepOrder(base, list([['b'], ['a']]), list([['a'], ['b']], ['c', 'n'])).unranked, ['n'])
  assert.equal(tabs.length, 3)
})
