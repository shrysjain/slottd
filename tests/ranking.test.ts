import {test} from 'node:test'
import assert from 'node:assert/strict'
import { answer, pivot, start } from '../src/ranking.ts'
import { begin, choose, empty, resolved, undo, cancel } from '../src/library.ts'

test('all 5,150 gaps for 1–100 ranked groups, with no churn', () => {
  for (let n = 1; n <= 100; n++) {
    const groups = Array.from({length:n}, (_, i) => [String(i)])
    for (let gap = 0; gap <= n; gap++) {
      let round = start(groups, ['new'])
      for (let step = 0; step < Math.ceil(Math.log2(n + 1)) && round.pending.length; step++) {
        round = answer(round, gap <= pivot(round) ? 'above' : 'below')
      }
      assert.deepEqual(round.groups, groups.toSpliced(gap, 0, ['new']))
    }
  }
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
  assert.deepEqual(resolved(tie).groups,[['a'],['b','c']])
  assert.deepEqual(undo(tie),run)
  const rerank = begin(resolved(tie), ['a'])
  assert.deepEqual(resolved(choose(rerank,'skip')).groups, resolved(tie).groups)
  assert.deepEqual(cancel(rerank).groups, resolved(tie).groups)
  assert.deepEqual(resolved(choose(rerank,'below')).groups,[['b','c'],['a']])
})

test('skipped opponent stays out of the decision history', () => {
  const run = start([['a'],['b']], ['c'])
  const skipped = answer(run,'skip')
  assert.notEqual(pivot(skipped),pivot(run))
  assert.deepEqual(skipped.decisions,[])
  assert.deepEqual(answer(skipped,'above').groups,[['c'],['a'],['b']])
})
