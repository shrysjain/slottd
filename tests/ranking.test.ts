import {test} from 'node:test'
import assert from 'node:assert/strict'
import { answer, pivot, remaining, start, type Decision } from '../src/ranking.ts'
import { begin, choose, empty, resolved, undo, cancel } from '../src/library.ts'

test('all 5,150 gaps for 1–100 ranked groups, with no churn', () => {
  for (let n = 1; n <= 100; n++) {
    const groups = Array.from({length:n}, (_, i) => [String(i)])
    for (let gap = 0; gap <= n; gap++) {
      let round = start(groups, ['new'])
      assert.ok(remaining(round) <= Math.ceil(Math.log2(n + 1)) + 1)
      while (round.pending.length) {
        const left = remaining(round)
        round = answer(round, gap <= pivot(round) ? 'above' : 'below')
        assert.ok(remaining(round) < left)
      }
      assert.deepEqual(round.groups, groups.toSpliced(gap, 0, ['new']))
    }
  }
})

test('ranking many titles in a row keeps changing the opponents', () => {
  const groups = Array.from({length:60}, (_, i) => [String(i)])
  const history: Decision[] = []
  const openers: string[] = []
  for (let n = 0; n < 40; n++) {
    let round = start(groups, ['new' + n], history)
    openers.push(groups[pivot(round)][0])
    while (round.pending.length) round = answer(round, Math.random() < 0.5 ? 'above' : 'below', history)
    history.push(...round.decisions)
  }
  assert.ok(new Set(openers).size >= 12)
  openers.forEach((id, i) => assert.notEqual(id, openers[i - 1]))
})

test('a round saved before opponents were stored still works', () => {
  const { opponent: _, ...old } = start([['a'],['b'],['c']], ['new'])
  assert.equal(pivot(old), 1)
  assert.deepEqual(answer(answer(old, 'above'), 'above').groups, [['new'],['a'],['b'],['c']])
})

test('three known works can be sorted in 2–3 decisions in each initial order', () => {
  for (const order of ['123', '132', '213', '231', '312', '321']) {
    let r = {...start([], []), groups:[[order[0]]], pending:[order[1], order[2]], high:1}
    while (r.pending.length && r.decisions.length < 3) {
      r = answer(r, r.pending[0] < r.groups[pivot(r)][0] ? 'above' : 'below')
    }
    assert.deepEqual(r.groups, [['1'], ['2'], ['3']])
    assert.ok([2,3].includes(r.decisions.length))
  }
})

test('all skips leave no ranked anchor or invented decisions', () => {
  const ids = ['a','b','c']
  const result = resolved(choose(choose(begin(empty,ids),'skip'),'skip'))
  assert.deepEqual(result.groups, [])
  assert.deepEqual(result.decisions, [])
  assert.deepEqual(result.unranked, ids)
})

test('tie, undo a finished placement and rerank without losing original order', () => {
  const list = {...empty, groups:[['a'],['b']]}
  const run = begin(list, ['c'])
  const tie = choose(run,'tie')
  const shared = pivot(run.session!.steps[0])
  assert.deepEqual(resolved(tie).groups, list.groups.map((g, i) => i === shared ? [...g, 'c'] : g))
  assert.deepEqual(undo(tie),run)
  const partner = list.groups[shared][0]
  const single = list.groups[1 - shared][0]
  const rerank = begin(resolved(tie), [single])
  assert.deepEqual(resolved(choose(rerank,'skip')).groups, resolved(tie).groups)
  assert.deepEqual(cancel(rerank).groups, resolved(tie).groups)
  assert.deepEqual(resolved(choose(rerank,'below')).groups,[[partner,'c'],[single]])
})

test('skipped opponent stays out of the decision history', () => {
  const run = start([['a'],['b']], ['c'])
  const skipped = answer(run,'skip')
  assert.notEqual(pivot(skipped),pivot(run))
  assert.deepEqual(skipped.decisions,[])
  // The remaining opponent settles it at one end or asks the skipped side again.
  const only = pivot(skipped)
  assert.deepEqual(answer(skipped, only === 0 ? 'above' : 'below').groups,
    only === 0 ? [['c'],['a'],['b']] : [['a'],['b'],['c']])
})
