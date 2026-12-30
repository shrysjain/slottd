import { test } from 'node:test'
import assert from 'node:assert/strict'
import { confirm, nextPair, repair, stands, unconfirm, type Pair } from '../src/check.ts'
import { begin, cancel, choose, empty, resolved, undo, type Shelf } from '../src/library.ts'
import { pivot } from '../src/ranking.ts'
import { asLetterboxd, asText, numbered } from '../src/share.ts'
import type { Work } from '../src/types.ts'

const list = (n: number): Shelf => ({ ...empty, mode: 'list', groups: Array.from({ length: n }, (_, i) => [String(i)]) })
const pair = (upper: string, lower: string): Pair => ({ upper, lower, reversed: false })
// Finish a placement the way someone with this exact taste would.
function finish(s: Shelf, order: string[]) {
  while (s.session!.steps.at(-1)!.pending.length) {
    const round = s.session!.steps.at(-1)!
    s = choose(s, order.indexOf(round.pending[0]) < order.indexOf(round.groups[pivot(round)][0]) ? 'above' : 'below')
  }
  return resolved(s)
}

test('pairs are apart, never compared before and never repeated', () => {
  let s = list(12)
  s = { ...s, decisions: [{ id: '0', against: ['2'], vote: 'above' }] }
  const shown: Pair[] = []
  for (let next = nextPair(s.groups, s.decisions, shown); next; next = nextPair(s.groups, s.decisions, shown)) {
    assert.ok(Number(next.lower) - Number(next.upper) >= 2)
    assert.notEqual(next.upper + next.lower, '02')
    shown.push(next)
  }
  assert.equal(new Set(shown.map(p => p.upper + '|' + p.lower)).size, shown.length)
  assert.ok(shown.length > 10)
  assert.equal(nextPair([['a'], ['b']], [], []), undefined)
})

test('a title stranded by one wrong answer is found within ten checks', () => {
  let found = 0
  for (let run = 0; run < 40; run++) {
    // The best title of 40 loses its first question by mistake.
    const order = ['best', ...list(39).groups.flat()]
    let s = list(39)
    for (const id of s.groups.flat()) s = { ...s, decisions: [...s.decisions, ...[1, 2, 3, 4].flatMap(d =>
      Number(id) + d < 39 ? [{ id, against: [String(Number(id) + d)], vote: 'above' as const }] : [])] }
    s = finish(choose(begin(s, ['best']), 'below'), order)
    assert.ok(s.groups.flat().indexOf('best') > 5)
    const shown: Pair[] = []
    for (let i = 0; i < 10; i++) {
      const next = nextPair(s.groups, s.decisions, shown)!
      shown.push(next)
      if (next.lower === 'best') {
        s = finish(repair(s, next, 'best'), order)
        assert.equal(s.groups[0][0], 'best')
        found++
        break
      }
    }
  }
  assert.ok(found >= 38, 'found ' + found)
})

test('repairs move either title, and cancel or undo puts it back', () => {
  const s = list(8)
  const up = repair(s, pair('0', '5'), '5')
  // Nothing sits above #1, so the answer settles it at once.
  assert.deepEqual(resolved(up).groups.flat(), ['5', '0', '1', '2', '3', '4', '6', '7'])
  assert.deepEqual(resolved(cancel(undo(up))).groups, s.groups)
  const down = finish(repair(s, pair('2', '5'), '2'), ['0', '1', '3', '4', '5', '6', '2', '7'])
  assert.deepEqual(down.groups.flat(), ['0', '1', '3', '4', '5', '6', '2', '7'])
  assert.deepEqual(down.decisions[0], { id: '2', against: ['5'], vote: 'below' })
})

test('agreeing is remembered and can be taken back', () => {
  const s = list(6), p = pair('1', '4')
  const agreed = confirm(s, p)
  assert.deepEqual(agreed.groups, s.groups)
  assert.equal(agreed.decisions.length, 1)
  assert.deepEqual(unconfirm(agreed, p), s)
  assert.ok(stands(s.groups, p))
  assert.ok(!stands(s.groups, pair('4', '1')))
  assert.ok(!stands(s.groups, pair('1', 'gone')))
})

test('shared lists number ties together and export IDs Letterboxd knows', () => {
  const works: Record<string, Work> = Object.fromEntries([
    ['tm-949', 'Heat', 1995], ['mtt0133093', 'The Matrix', 1999], ['lb-x', 'Me, Myself "X"', 2000], ['mtt1', 'Old', 1950],
  ].map(([id, title, year]) => [id, { id, title, year, creator: '', image: '', source: '' } as Work]))
  const groups = [['tm-949', 'mtt0133093'], ['mtt1'], ['lb-x']]
  const all = numbered(groups, id => works[id])
  assert.deepEqual(all.map(e => e.rank), [1, 1, 3, 4])
  assert.deepEqual(numbered(groups, id => works[id], w => w.year !== 1950).map(e => e.rank), [1, 1, 3])
  assert.equal(asText('Top', all.slice(0, 2), false), 'Top\n1. Heat (1995)\n1. The Matrix (1999)')
  assert.equal(asLetterboxd(all), 'tmdbID,imdbID,Title,Year\n949,,Heat,1995\n,tt0133093,The Matrix,1999\n' +
    ',tt1,Old,1950\n,,"Me, Myself ""X"\x22",2000\n')
})
